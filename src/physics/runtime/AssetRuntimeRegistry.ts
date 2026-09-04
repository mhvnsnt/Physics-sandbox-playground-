import * as THREE from 'three';
import { BVHManager } from '../collision/bvh/BVHManager';
import { SimulationMeshGenerator } from '../simulation-mesh/SimulationMeshGenerator';
import { SimulationMeshCache } from '../simulation-mesh/SimulationMeshCache';
import { globalDeformableSolver } from '../deformable/DeformableSolver';
import { DeformableBody } from '../deformable/DeformableBody';
import { DeformationMapping } from '../simulation-mesh/DeformationMapping';
import { SimulationMeshProfile } from '../simulation-mesh/SimulationMeshProfile';
import { PhysicsResourceRegistry } from './PhysicsResourceRegistry';

export interface AssetRuntime {
  instanceId: string;
  modelId: string;
  renderRoot: THREE.Object3D | null;
  renderMeshes: THREE.Mesh[];
  bvhIds: string[];
  simulationBindingId: string | null;
  deformableBody: DeformableBody | null;
  deformationMapping: DeformationMapping | null;
  debugObjects: THREE.Object3D[];
  profile?: SimulationMeshProfile;
  createdAt: number;
}

/**
 * AssetRuntimeRegistry guarantees that each imported asset has strictly ONE:
 * - AssetRuntime
 * - CollisionRegistration (BVH entries)
 * - SimulationBinding (DeformableBody in solver)
 * - RenderRoot
 * 
 * Prevents duplicate attachments across React StrictMode cycles, reloads, or reprocess events.
 */
export class AssetRuntimeRegistry {
  private static instance: AssetRuntimeRegistry;
  private runtimes = new Map<string, AssetRuntime>();

  private constructor() {}

  static getInstance(): AssetRuntimeRegistry {
    if (!this.instance) {
      this.instance = new AssetRuntimeRegistry();
    }
    return this.instance;
  }

  has(instanceId: string): boolean {
    return this.runtimes.has(instanceId);
  }

  get(instanceId: string): AssetRuntime | undefined {
    return this.runtimes.get(instanceId);
  }

  getAll(): AssetRuntime[] {
    return Array.from(this.runtimes.values());
  }

  count(): number {
    return this.runtimes.size;
  }

  /**
   * Registers a new AssetRuntime. If an existing runtime is already present for instanceId,
   * it properly tears down the previous instance first to avoid duplicate bindings.
   */
  register(runtime: AssetRuntime): void {
    if (this.runtimes.has(runtime.instanceId)) {
      console.warn(`[AssetRuntimeRegistry] Replacing existing runtime for ${runtime.instanceId}`);
      this.unregister(runtime.instanceId);
    }
    this.runtimes.set(runtime.instanceId, runtime);

    // Register resources into PhysicsResourceRegistry for authoritative tracking
    const physReg = PhysicsResourceRegistry.getInstance();

    // 1. BVH handles
    if (runtime.bvhIds && runtime.bvhIds.length > 0) {
      runtime.bvhIds.forEach((bvhId) => {
        physReg.register({
          id: `${runtime.instanceId}::bvh::${bvhId}`,
          assetId: runtime.instanceId,
          subsystemId: 'bvh',
          resourceType: 'BVH',
          resourceHandle: bvhId,
          dispose: () => BVHManager.getInstance().disposeBVH(bvhId),
        });
      });
    }

    // 2. XPBD Body
    if (runtime.deformableBody) {
      const bodyId = runtime.deformableBody.id;
      physReg.register({
        id: `${runtime.instanceId}::xpbd::${bodyId}`,
        assetId: runtime.instanceId,
        subsystemId: 'simulation_mesh',
        resourceType: 'XPBD_BODY',
        resourceHandle: runtime.deformableBody,
        dispose: () => globalDeformableSolver.removeBody(bodyId),
      });
    }

    // 3. Debug objects
    if (runtime.debugObjects && runtime.debugObjects.length > 0) {
      runtime.debugObjects.forEach((dbgObj, idx) => {
        physReg.register({
          id: `${runtime.instanceId}::debug::${dbgObj.uuid || idx}`,
          assetId: runtime.instanceId,
          subsystemId: 'debug_helpers',
          resourceType: 'DEBUG_HELPER',
          resourceHandle: dbgObj,
          dispose: () => {
            if (dbgObj.parent) dbgObj.parent.remove(dbgObj);
          },
        });
      });
    }
  }

  /**
   * Disposes and unregisters all associated simulation, collision, and debug resources
   * for the specified asset instance.
   */
  unregister(instanceId: string): void {
    const runtime = this.runtimes.get(instanceId);
    if (!runtime) return;

    // 1. Cancel any in-flight worker job
    SimulationMeshGenerator.cancel(instanceId);

    // 2. Unregister and remove deformable body from global solver
    if (runtime.deformableBody) {
      globalDeformableSolver.removeBody(runtime.deformableBody.id);
      runtime.deformableBody = null;
    }

    // 3. Dispose deformation mapping (resets vertex positions to pristine base)
    if (runtime.deformationMapping) {
      runtime.deformationMapping.dispose();
      runtime.deformationMapping = null;
    }

    // 4. Dispose BVH collision structures
    if (runtime.bvhIds && runtime.bvhIds.length > 0) {
      runtime.bvhIds.forEach((id) => BVHManager.getInstance().disposeBVH(id));
      runtime.bvhIds = [];
    }

    // 5. Clean up debug objects
    if (runtime.debugObjects && runtime.debugObjects.length > 0) {
      runtime.debugObjects.forEach((obj) => {
        if (obj.parent) obj.parent.remove(obj);
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });
      runtime.debugObjects = [];
    }

    // 6. Clear cache status
    SimulationMeshCache.getInstance().remove(instanceId);

    // 7. Authoritative PhysicsResourceRegistry cleanup for this asset
    PhysicsResourceRegistry.getInstance().disposeAsset(instanceId);

    this.runtimes.delete(instanceId);
  }

  clear(): void {
    const ids = Array.from(this.runtimes.keys());
    ids.forEach((id) => this.unregister(id));
    this.runtimes.clear();
    PhysicsResourceRegistry.getInstance().disposeAll();
  }
}
