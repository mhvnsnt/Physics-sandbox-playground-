import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSandboxStore, SpawnedModel } from '../../store';
import { BVHManager } from '../collision/bvh/BVHManager';
import { MeshContactQuery, InteractionCollider } from '../collision/bvh/MeshContactQuery';
import { SimulationMeshGenerator } from './SimulationMeshGenerator';
import { SimulationMeshProfile } from './SimulationMeshProfile';
import { SimulationMeshCache } from './SimulationMeshCache';
import { globalDeformableSolver } from '../deformable/DeformableSolver';
import { DeformationMapping } from './DeformationMapping';
import { DeformableBody } from '../deformable/DeformableBody';
import { AssetRuntimeRegistry, AssetRuntime } from '../runtime/AssetRuntimeRegistry';
import { PhysicsResourceRegistry } from '../runtime/PhysicsResourceRegistry';

interface MeshSimulationBindingProps {
  model: SpawnedModel;
  scene: THREE.Object3D;
  scale?: number;
}

export function MeshSimulationBinding({ model, scene, scale = 1 }: MeshSimulationBindingProps) {
  const { deformationMode, showContactDebug } = useSandboxStore();
  const mappingRef = useRef<DeformationMapping | null>(null);
  const bodyRef = useRef<DeformableBody | null>(null);
  const primaryMeshRef = useRef<THREE.Mesh | null>(null);
  const bvhIdsRef = useRef<string[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [, setTick] = useState(0);

  // 1. Pipeline Execution: Discover Meshes -> Build BVH -> Profile Selection -> SimulationMesh Generation -> Deformation Binding
  useEffect(() => {
    let cancelled = false;
    const bvhIds: string[] = [];
    const meshes: THREE.Mesh[] = [];

    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && (child as THREE.Mesh).geometry) {
        meshes.push(child as THREE.Mesh);
      }
    });

    if (meshes.length === 0) return;

    // Pick primary mesh (e.g. highest vertex count)
    meshes.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count);
    const primaryMesh = meshes[0];
    primaryMeshRef.current = primaryMesh;

    // Build BVH for all meshes in asset
    meshes.forEach((mesh) => {
      const bvhId = `${model.instanceId}_${mesh.uuid}`;
      BVHManager.getInstance().buildBVH(mesh.geometry, bvhId);
      bvhIds.push(bvhId);
    });
    bvhIdsRef.current = bvhIds;

    const profile = model.simulationProfile || SimulationMeshProfile.AUTO;
    const hasRig = !!(model.availableBones && model.availableBones.length > 0);
    const boneCount = model.availableBones ? model.availableBones.length : 0;

    // Register initial AssetRuntime in registry to ensure strictly ONE binding
    const initialRuntime: AssetRuntime = {
      instanceId: model.instanceId,
      modelId: model.modelId,
      renderRoot: scene,
      renderMeshes: meshes,
      bvhIds: [...bvhIds],
      simulationBindingId: model.instanceId,
      deformableBody: null,
      deformationMapping: null,
      debugObjects: [],
      profile,
      createdAt: Date.now()
    };
    AssetRuntimeRegistry.getInstance().register(initialRuntime);

    // Register worker job in PhysicsResourceRegistry
    const workerJobId = `${model.instanceId}::worker::mesh_gen`;
    PhysicsResourceRegistry.getInstance().register({
      id: workerJobId,
      assetId: model.instanceId,
      subsystemId: 'simulation_mesh',
      resourceType: 'WORKER_JOB',
      resourceHandle: { instanceId: model.instanceId, profile },
      dispose: () => SimulationMeshGenerator.cancel(model.instanceId),
    });

    // Trigger simulation mesh generation
    SimulationMeshGenerator.generate(
      model.instanceId,
      primaryMesh.geometry,
      profile,
      hasRig,
      boneCount
    )
      .then((result) => {
        PhysicsResourceRegistry.getInstance().unregister(workerJobId);

        if (cancelled) {
          result.mapping.dispose();
          return;
        }

        bodyRef.current = result.body;
        mappingRef.current = result.mapping;
        globalDeformableSolver.addBody(result.body);

        // Register XPBD Body and Constraints
        const xpbdBodyId = `${model.instanceId}::xpbd::${result.body.id}`;
        PhysicsResourceRegistry.getInstance().register({
          id: xpbdBodyId,
          assetId: model.instanceId,
          subsystemId: 'simulation_mesh',
          resourceType: 'XPBD_BODY',
          resourceHandle: result.body,
          dispose: () => globalDeformableSolver.removeBody(result.body.id),
        });

        if (result.body.constraints && result.body.constraints.constraints.length > 0) {
          PhysicsResourceRegistry.getInstance().register({
            id: `${model.instanceId}::xpbd::constraints`,
            assetId: model.instanceId,
            subsystemId: 'simulation_mesh',
            resourceType: 'XPBD_CONSTRAINT',
            resourceHandle: result.body.constraints,
            metadata: { count: result.body.constraints.constraints.length },
          });
        }

        // Update runtime with active solver body and mapping
        const currentRuntime = AssetRuntimeRegistry.getInstance().get(model.instanceId);
        if (currentRuntime) {
          currentRuntime.deformableBody = result.body;
          currentRuntime.deformationMapping = result.mapping;
        }

        setIsReady(true);
        setTick((t) => t + 1);

        console.log(
          `[MeshSimulationBinding] Setup complete for ${model.instanceId}: Profile=${result.profile}, Particles=${result.body.mesh.particles.length}, Constraints=${result.body.constraints.constraints.length}`
        );
      })
      .catch((err) => {
        PhysicsResourceRegistry.getInstance().unregister(workerJobId);
        const isCancelled =
          cancelled ||
          err?.isCancellation ||
          err?.name === 'JobCancellationError' ||
          String(err?.message || '').toLowerCase().includes('cancelled');

        if (isCancelled) {
          // Expected lifecycle cancellation (unmount, asset replacement, profile switch, error boundary teardown)
          console.debug(`[MeshSimulationBinding] Generation cancelled for ${model.instanceId} (expected lifecycle event).`);
        } else {
          console.error('[MeshSimulationBinding] Generation error:', err);
        }
      });

    return () => {
      cancelled = true;
      // AssetRuntimeRegistry cleanly disposes solver body, mapping, BVHs, worker jobs, and cache
      AssetRuntimeRegistry.getInstance().unregister(model.instanceId);
      bodyRef.current = null;
      mappingRef.current = null;
      setIsReady(false);
    };
  }, [scene, model.instanceId, model.simulationProfile]);

  // 2. Per-frame contact & XPBD deformation update
  useFrame((state, delta) => {
    if (!isReady || !bodyRef.current || !primaryMeshRef.current) return;

    const body = bodyRef.current;
    const mesh = primaryMeshRef.current;
    const bvh = BVHManager.getInstance().getBVH(mesh.geometry);

    // Query BVH against in-flight projectiles
    const projectiles = useSandboxStore.getState().projectiles;
    if (bvh && projectiles.length > 0) {
      projectiles.forEach((p) => {
        const collider: InteractionCollider = {
          type: 'sphere',
          worldPosition: new THREE.Vector3(p.position[0], p.position[1], p.position[2]),
          radius: 0.35 * scale,
          id: p.id
        };

        const manifold = MeshContactQuery.generateContacts(collider, mesh, bvh, body.id, true);
        if (manifold.points.length > 0) {
          body.contacts.addManifold(manifold);
          (window as any).__deformationSignalActive = true;
        }
      });
    }

    // Apply deformation in XPBD mode
    if (deformationMode === 'xpbd' && mappingRef.current) {
      mappingRef.current.applyDeformation(body.mesh);
    }

    // Publish live debug info to window for UI panels
    const cachedStatus = SimulationMeshCache.getInstance().getStatus(model.instanceId);
    if (cachedStatus) {
      (window as any).__simulationMeshDebugInfo = {
        instanceId: model.instanceId,
        status: cachedStatus.status,
        profile: cachedStatus.profile,
        particles: cachedStatus.particles,
        constraints: cachedStatus.constraints,
        tetrahedra: cachedStatus.tetrahedra,
        memoryBytes: cachedStatus.memoryBytes,
        generationTimeMs: cachedStatus.generationTimeMs,
        fallbackReason: cachedStatus.fallbackReason
      };
    }
    (window as any).__bvhDebugInfo = BVHManager.getInstance().getStats();
  });

  // 3. Optional Debug Particle Visualization
  if (!showContactDebug || !bodyRef.current) {
    return null;
  }

  const particles = bodyRef.current.mesh.particles;
  return (
    <group position={[0, model.yOffset || 0, 0]} scale={scale} userData={{ isSimulationMesh: true }}>
      {particles.map((p, idx) => (
        <mesh key={`p-${idx}`} position={[p.position.x, p.position.y, p.position.z]} userData={{ isSimulationMesh: true }}>
          <sphereGeometry args={[0.02, 6, 6]} />
          <meshBasicMaterial color={p.invMass === 0 ? 0xff0055 : 0x00ffff} />
        </mesh>
      ))}
    </group>
  );
}
