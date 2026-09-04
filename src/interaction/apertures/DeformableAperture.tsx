import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RigidBody, CylinderCollider, RapierRigidBody } from '@react-three/rapier';
import { useSandboxStore } from '../../store';
import { ColliderValidator, ApertureConfig } from '../../physics/validation/ColliderValidator';
import { PhysicsResourceRegistry } from '../../physics/runtime/PhysicsResourceRegistry';

export interface DeformableApertureProps {
  id: string;
  assetId?: string;
  config?: ApertureConfig;
  boneUuid?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  restRadius?: number;
  maxRadius?: number;
  elasticity?: number;
}

/**
 * DeformableAperture: Secondary volumetric contact and deformation sensor.
 *
 * Implements strict runtime validation via ColliderValidator and respects
 * the global `enableDeformableApertures` feature gate. When disabled or
 * when inputs are non-finite/degenerate, physics resources are never instantiated.
 */
export function DeformableAperture(props: DeformableApertureProps) {
  const enableDeformableApertures = useSandboxStore(
    (state) => state.enableDeformableApertures
  );
  const showContactDebug = useSandboxStore((state) => state.showContactDebug);

  // If feature gate is disabled, render nothing and create zero physics resources
  if (!enableDeformableApertures) {
    return null;
  }

  return <DeformableApertureInternal {...props} showContactDebug={showContactDebug} />;
}

function DeformableApertureInternal({
  id,
  config,
  boneUuid,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  restRadius = 0.2,
  maxRadius = 0.6,
  elasticity = 50,
  showContactDebug = false,
}: DeformableApertureProps & { showContactDebug: boolean }) {
  // 1. Strict input validation
  const validationResult = useMemo(() => {
    const rawConfig: Partial<ApertureConfig> = config || {
      id,
      radius: restRadius,
      halfHeight: 0.1,
      position,
      rotation,
      boneUuid,
      restRadius,
      maxRadius,
      elasticity,
    };
    return ColliderValidator.validateApertureConfig(rawConfig);
  }, [id, config, boneUuid, position, rotation, restRadius, maxRadius, elasticity]);

  if (!validationResult.valid) {
    console.warn(
      `[DeformableAperture:${id}] Validation rejected invalid collider inputs. Skipping physics creation.\nReason: ${validationResult.reason}`
    );
    return null;
  }

  const validated = validationResult.config;

  // 2. Stable sensor collider dimensions [halfHeight, radius]
  // In Rapier: [halfHeight, radius]. Sized to maxRadius to avoid recreating WASM colliders per-frame.
  const colliderArgs = useMemo<[number, number]>(() => {
    return ColliderValidator.toCylinderColliderArgs({
      ...validated,
      radius: validated.maxRadius,
      halfHeight: validated.halfHeight,
    });
  }, [validated]);

  const sensorRef = useRef<RapierRigidBody>(null);
  const debugMeshRef = useRef<THREE.Mesh>(null);
  const currentRadiusRef = useRef<number>(validated.restRadius);
  const activeContacts = useRef<Set<string>>(new Set());

  // StrictMode, registry tracking, and unmount lifecycle cleanup
  useEffect(() => {
    const ownerAssetId = (config as any)?.assetId || validated.id;
    const resourceId = `aperture::${validated.id}::collider`;

    PhysicsResourceRegistry.getInstance().register({
      id: resourceId,
      assetId: ownerAssetId,
      subsystemId: 'deformable_aperture',
      resourceType: 'RAPIER_COLLIDER',
      resourceHandle: { id: validated.id, colliderArgs },
      metadata: { restRadius: validated.restRadius, maxRadius: validated.maxRadius },
    });

    return () => {
      PhysicsResourceRegistry.getInstance().unregister(resourceId);
      activeContacts.current.clear();
      if (typeof (window as any).__dispatchDeformationSignal === 'function') {
        (window as any).__dispatchDeformationSignal('test_region', null);
      }
    };
  }, [validated.id, colliderArgs]);

  // Per-frame deformation simulation without triggering React re-renders
  useFrame((_, delta) => {
    const isContacting = activeContacts.current.size > 0;
    const targetRadius = isContacting ? validated.maxRadius : validated.restRadius;

    // Smooth elasticity interpolation on ref (avoids state triggers that re-create colliders)
    const rate = Math.min(1.0, Math.max(0.01, delta * (validated.elasticity / 10)));
    currentRadiusRef.current = THREE.MathUtils.lerp(
      currentRadiusRef.current,
      targetRadius,
      rate
    );

    // Update visual debug proxy scale directly on Three.js transform
    if (debugMeshRef.current && validated.restRadius > 1e-4) {
      const scaleFactor = currentRadiusRef.current / validated.restRadius;
      if (Number.isFinite(scaleFactor)) {
        debugMeshRef.current.scale.set(scaleFactor, scaleFactor, 1);
      }
    }

    // Dispatch deformation signal to character runtime
    if (typeof (window as any).__dispatchDeformationSignal === 'function') {
      if (isContacting) {
        const span = validated.maxRadius - validated.restRadius;
        const intensity = span > 1e-4 ? Math.min(1.0, Math.max(0.0, (currentRadiusRef.current - validated.restRadius) / span)) : 0;
        const contactPoint = new THREE.Vector3();
        if (sensorRef.current) {
          try {
            const trans = sensorRef.current.translation();
            if (Number.isFinite(trans.x) && Number.isFinite(trans.y) && Number.isFinite(trans.z)) {
              contactPoint.set(trans.x, trans.y, trans.z);
            }
          } catch {
            // Sensor ref might be unmounting
          }
        }
        (window as any).__dispatchDeformationSignal('test_region', { contactPoint, intensity });
      } else {
        (window as any).__dispatchDeformationSignal('test_region', null);
      }
    }
  });

  return (
    <RigidBody
      key={`aperture-rb-${validated.id}`}
      ref={sensorRef}
      type="kinematicPosition"
      position={validated.position}
      rotation={validated.rotation}
      colliders={false}
      onIntersectionEnter={(e) => {
        try {
          const contactId = e.other.rigidBodyObject?.uuid || 'unknown';
          activeContacts.current.add(contactId);
        } catch {
          // Guard against unmounted collider references
        }
      }}
      onIntersectionExit={(e) => {
        try {
          const contactId = e.other.rigidBodyObject?.uuid || 'unknown';
          activeContacts.current.delete(contactId);
        } catch {
          // Guard against unmounted collider references
        }
      }}
    >
      <CylinderCollider args={colliderArgs} sensor />

      {/* Visual Debug Proxy - only rendered if contact debug is explicitly enabled */}
      {showContactDebug && (
        <mesh
          ref={debugMeshRef}
          rotation={[Math.PI / 2, 0, 0]}
          userData={{ isProxyMesh: true }}
        >
          <torusGeometry args={[validated.restRadius, 0.02, 16, 32]} />
          <meshBasicMaterial color="#00ffcc" wireframe />
        </mesh>
      )}
    </RigidBody>
  );
}
