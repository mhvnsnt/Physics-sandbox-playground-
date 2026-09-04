import * as THREE from 'three';
import { AssetRuntimeRegistry, AssetRuntime } from '../physics/runtime/AssetRuntimeRegistry';
import { PhysicsResourceRegistry } from '../physics/runtime/PhysicsResourceRegistry';
import { BVHManager } from '../physics/collision/bvh/BVHManager';
import { SimulationMeshGenerator } from '../physics/simulation-mesh/SimulationMeshGenerator';
import { SimulationMeshProfile } from '../physics/simulation-mesh/SimulationMeshProfile';
import { globalDeformableSolver } from '../physics/deformable/DeformableSolver';
import { ColliderValidator } from '../physics/validation/ColliderValidator';
import { TransactionalSubsystemMount } from '../physics/runtime/TransactionalSubsystemMount';

export interface StressTestResult {
  passed: boolean;
  totalCycles: number;
  orphanCountAfterClear: number;
  remainingResourcesAfterClear: number;
  duplicateBindingsMax: number;
  subsystemCrashSurvivals: number;
  errors: string[];
}

function createSyntheticMesh(name: string): THREE.Mesh {
  const geom = new THREE.CylinderGeometry(0.3, 0.3, 1.2, 8, 8);
  const mat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = name;
  return mesh;
}

/**
 * Controlled Automated Lifecycle Stress Test
 * Executes at least 25 full spawn-simulate-toggle-remove cycles,
 * testing both single-asset repeated lifecycles and interleaved multi-asset lifecycles,
 * plus subsystem crash isolation and transactional rollback.
 */
export async function runPhysicsLifecycleStressTest(cycles: number = 25): Promise<StressTestResult> {
  const errors: string[] = [];
  const bvhManager = BVHManager.getInstance();
  const assetReg = AssetRuntimeRegistry.getInstance();
  const physReg = PhysicsResourceRegistry.getInstance();

  let duplicateBindingsMax = 0;
  let subsystemCrashSurvivals = 0;

  // Ensure clean starting state
  assetReg.clear();
  physReg.disposeAll();

  console.log(`[StressTest] Starting ${cycles} automated lifecycle cycles...`);

  for (let cycle = 1; cycle <= cycles; cycle++) {
    const isInterleaved = cycle % 2 === 0;

    if (!isInterleaved) {
      // --- Part A: Single Asset Repeated Lifecycle ---
      const assetId = `stress_asset_cycle_${cycle}`;
      const mesh = createSyntheticMesh(`mesh_${assetId}`);
      const bvhId = `bvh_${assetId}`;

      // 1. BVH build
      bvhManager.buildBVH(mesh.geometry, bvhId, { indirect: true });

      // 2. Register initial runtime
      const runtime: AssetRuntime = {
        instanceId: assetId,
        modelId: `model_${cycle}`,
        renderRoot: mesh,
        renderMeshes: [mesh],
        bvhIds: [bvhId],
        simulationBindingId: assetId,
        deformableBody: null,
        deformationMapping: null,
        debugObjects: [],
        createdAt: Date.now(),
      };
      assetReg.register(runtime);

      // 3. Generate simulation mesh
      const genResult = await SimulationMeshGenerator.generate(
        assetId,
        mesh.geometry,
        SimulationMeshProfile.SURFACE,
        false,
        0
      );
      globalDeformableSolver.addBody(genResult.body);
      runtime.deformableBody = genResult.body;
      runtime.deformationMapping = genResult.mapping;

      // Register XPBD resource
      physReg.register({
        id: `${assetId}::xpbd::${genResult.body.id}`,
        assetId,
        subsystemId: 'simulation_mesh',
        resourceType: 'XPBD_BODY',
        resourceHandle: genResult.body,
        dispose: () => globalDeformableSolver.removeBody(genResult.body.id),
      });

      // 4. Simulate solver step
      globalDeformableSolver.step(0.016);

      // 5. Toggle optional subsystem (Deformable Aperture)
      const apertureValidation = ColliderValidator.validateApertureConfig({
        id: `aperture_${assetId}`,
        radius: 0.25,
        halfHeight: 0.05,
        position: [0, 0.5, 0],
      });

      if (apertureValidation.valid) {
        physReg.register({
          id: `${assetId}::aperture::collider`,
          assetId,
          subsystemId: 'deformable_aperture',
          resourceType: 'RAPIER_COLLIDER',
          resourceHandle: { args: ColliderValidator.toCylinderColliderArgs(apertureValidation.config) },
        });
      }

      // Verify zero orphans during active simulation
      const activeAudit = physReg.audit(new Set([assetId]));
      if (activeAudit.orphanResources > 0) {
        errors.push(`Cycle ${cycle}: Detected ${activeAudit.orphanResources} orphan resources while active.`);
      }

      // 6. Toggle optional subsystem off
      physReg.disposeSubsystem(assetId, 'deformable_aperture');

      // 7. Teardown asset
      assetReg.unregister(assetId);

      // Verify zero resources left for this asset
      const postAudit = physReg.audit(new Set());
      const remainingForAsset = physReg.getResourcesByAsset(assetId);
      if (remainingForAsset.length > 0) {
        errors.push(`Cycle ${cycle}: Leaked ${remainingForAsset.length} resources after unregistering ${assetId}`);
      }
      if (postAudit.orphanResources > 0) {
        errors.push(`Cycle ${cycle}: Detected ${postAudit.orphanResources} orphans after single asset teardown`);
      }

      mesh.geometry.dispose();
    } else {
      // --- Part B: Interleaved Multi-Asset Lifecycle ---
      const assetA = `interleaved_A_${cycle}`;
      const assetB = `interleaved_B_${cycle}`;

      const meshA = createSyntheticMesh(`mesh_${assetA}`);
      const meshB = createSyntheticMesh(`mesh_${assetB}`);

      const bvhA = `bvh_${assetA}`;
      const bvhB = `bvh_${assetB}`;

      bvhManager.buildBVH(meshA.geometry, bvhA, { indirect: true });
      bvhManager.buildBVH(meshB.geometry, bvhB, { indirect: true });

      assetReg.register({
        instanceId: assetA,
        modelId: 'model_A',
        renderRoot: meshA,
        renderMeshes: [meshA],
        bvhIds: [bvhA],
        simulationBindingId: assetA,
        deformableBody: null,
        deformationMapping: null,
        debugObjects: [],
        createdAt: Date.now(),
      });

      assetReg.register({
        instanceId: assetB,
        modelId: 'model_B',
        renderRoot: meshB,
        renderMeshes: [meshB],
        bvhIds: [bvhB],
        simulationBindingId: assetB,
        deformableBody: null,
        deformationMapping: null,
        debugObjects: [],
        createdAt: Date.now(),
      });

      // Register resources for both
      physReg.register({
        id: `${assetA}::body`,
        assetId: assetA,
        subsystemId: 'physics_core',
        resourceType: 'RAPIER_BODY',
        resourceHandle: { id: assetA },
      });
      physReg.register({
        id: `${assetB}::body`,
        assetId: assetB,
        subsystemId: 'physics_core',
        resourceType: 'RAPIER_BODY',
        resourceHandle: { id: assetB },
      });

      // Remove A only
      assetReg.unregister(assetA);

      // Verify B is untouched while A is completely cleared
      const remainingA = physReg.getResourcesByAsset(assetA);
      const remainingB = physReg.getResourcesByAsset(assetB);

      if (remainingA.length !== 0) {
        errors.push(`Cycle ${cycle}: Asset A was not fully cleaned up (${remainingA.length} remaining).`);
      }
      if (remainingB.length === 0) {
        errors.push(`Cycle ${cycle}: Asset B was accidentally corrupted or cleaned up when A was removed.`);
      }

      // Check orphans with active asset B
      const auditInterleaved = physReg.audit(new Set([assetB]));
      if (auditInterleaved.orphanResources > 0) {
        errors.push(`Cycle ${cycle}: Detected ${auditInterleaved.orphanResources} orphans during interleaved removal.`);
      }

      // Now remove B
      assetReg.unregister(assetB);

      meshA.geometry.dispose();
      meshB.geometry.dispose();
    }

    // Check duplicate bindings count
    const allRuntimes = assetReg.getAll();
    if (allRuntimes.length > duplicateBindingsMax) {
      duplicateBindingsMax = allRuntimes.length;
    }
  }

  // --- Phase 2 & 3 Validation: Transactional Mount Failure & Crash Isolation ---
  const testAsset = 'crash_isolation_test_asset';
  const mountResult = await TransactionalSubsystemMount.execute({
    assetId: testAsset,
    subsystemId: 'failing_subsystem',
    validate: () => ({ valid: true }),
    allocate: () => ({ tempHandle: { value: 42 } }),
    register: (allocated, helper) => {
      helper.record('DEBUG_HELPER', allocated.tempHandle);
    },
    activate: () => {
      throw new Error('Simulated WASM activation failure (e.g. out of memory or unhandled panic)');
    },
  });

  // Verify transactional rollback succeeded
  if (mountResult.success) {
    errors.push('Transactional mount should have failed on simulated error, but succeeded.');
  }
  const leftoverFailing = physReg.getResourcesBySubsystem(testAsset, 'failing_subsystem');
  if (leftoverFailing.length > 0) {
    errors.push(`Transactional rollback failed: ${leftoverFailing.length} resources left dangling after failed mount.`);
  } else {
    subsystemCrashSurvivals++;
  }

  // Final scene clear
  assetReg.clear();
  physReg.disposeAll();

  const finalAudit = physReg.audit(new Set());
  const finalOrphans = finalAudit.orphanResources;
  const finalResources = finalAudit.totalResources;

  if (finalOrphans > 0) {
    errors.push(`Final teardown failed: ${finalOrphans} orphan resources remain.`);
  }
  if (finalResources > 0) {
    errors.push(`Final teardown failed: ${finalResources} un-disposed resources remain.`);
  }

  const passed = errors.length === 0;
  console.log(`[StressTest] Completed with result: passed=${passed}, errors=${errors.length}`);

  return {
    passed,
    totalCycles: cycles,
    orphanCountAfterClear: finalOrphans,
    remainingResourcesAfterClear: finalResources,
    duplicateBindingsMax,
    subsystemCrashSurvivals,
    errors,
  };
}
