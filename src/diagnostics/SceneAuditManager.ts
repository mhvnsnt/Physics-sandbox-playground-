import * as THREE from 'three';
import { AssetRuntimeRegistry } from '../physics/runtime/AssetRuntimeRegistry';
import {
  PhysicsResourceRegistry,
  PhysicsResourceAuditReport,
} from '../physics/runtime/PhysicsResourceRegistry';

export type MeshClassification =
  | 'RenderMesh'
  | 'CollisionMesh'
  | 'SimulationMesh'
  | 'BVHDebugMesh'
  | 'ProxyMesh'
  | 'DeformationOutputMesh';

export interface SceneAuditEntry {
  objectUuid: string;
  objectName: string;
  geometryUuid: string;
  materialUuid: string;
  parentName: string;
  parentUuid: string;
  visible: boolean;
  worldVisible: boolean;
  renderOrder: number;
  depthTest: boolean;
  depthWrite: boolean;
  transparent: boolean;
  assetId: string;
  classification: MeshClassification;
  position: [number, number, number];
}

export interface SceneAuditReport {
  timestamp: number;
  totalObjects: number;
  totalMeshes: number;
  visibleRenderMeshes: number;
  visibleCollisionMeshes: number;
  visibleSimulationMeshes: number;
  visibleDebugMeshes: number;
  duplicateGeometryIds: string[];
  duplicateAssetBindings: string[];
  activeMeshSimulationBindings: number;

  // Phase 4: Physics Resource Ownership Metrics
  activeRapierBodies: number;
  activeRapierColliders: number;
  activeJoltBodies: number;
  activeJoltShapes: number;
  activeXPBDBodies: number;
  activeXPBDConstraints: number;
  activeWorkerJobs: number;
  activeBVHs: number;
  activeDebugHelpers: number;
  orphanResources: number;
  duplicatePhysicsResources: number;
  physicsResourceAudit: PhysicsResourceAuditReport;

  entries: SceneAuditEntry[];
  issues: string[];
  groupedByAsset: Record<string, SceneAuditEntry[]>;
}

export interface DebugFlags {
  showContactDebug: boolean;
  showBVHDebug: boolean;
  showBenchmarkScene: boolean;
  showDebugWeights: boolean;
}

export class SceneAuditManager {
  private static instance: SceneAuditManager;
  private lastReport: SceneAuditReport | null = null;

  static getInstance(): SceneAuditManager {
    if (!this.instance) {
      this.instance = new SceneAuditManager();
    }
    return this.instance;
  }

  getLastReport(): SceneAuditReport | null {
    return this.lastReport;
  }

  private isWorldVisible(obj: THREE.Object3D): boolean {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (!curr.visible) return false;
      curr = curr.parent;
    }
    return true;
  }

  private findAssetId(obj: THREE.Object3D): string {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (curr.userData && curr.userData.modelId) return curr.userData.modelId;
      if (curr.userData && curr.userData.instanceId) return curr.userData.instanceId;
      if (curr.name && (curr.name.includes('UserGLB') || curr.name.includes('Dummy') || curr.name.includes('Asset'))) {
        return curr.name;
      }
      curr = curr.parent;
    }
    return 'SceneGlobal';
  }

  private classifyMesh(mesh: THREE.Mesh | THREE.LineSegments | THREE.Points): MeshClassification {
    const isBVH =
      (mesh as any).isBVHHelper ||
      mesh.userData?.isBVHDebug ||
      (mesh.name && mesh.name.startsWith('BVHHelper'));
    if (isBVH) return 'BVHDebugMesh';

    const isSim =
      mesh.userData?.isSimulationMesh ||
      (mesh.parent && mesh.parent.userData?.isSimulationMesh);
    if (isSim) return 'SimulationMesh';

    const isProxy =
      mesh.userData?.isProxyMesh ||
      mesh.userData?.isDebugMesh ||
      (mesh.name && (mesh.name.includes('debug') || mesh.name.includes('aperture')));
    if (isProxy) return 'ProxyMesh';

    const isCol =
      mesh.userData?.isCollisionMesh ||
      mesh.userData?.isBenchmarkObject ||
      (mesh.name && mesh.name.includes('collider'));
    if (isCol) return 'CollisionMesh';

    if (mesh.userData?.isDeformationOutput) return 'DeformationOutputMesh';

    return 'RenderMesh';
  }

  auditScene(scene: THREE.Object3D, debugFlags: DebugFlags): SceneAuditReport {
    let totalObjects = 0;
    let totalMeshes = 0;
    const entries: SceneAuditEntry[] = [];
    const issues: string[] = [];

    // Geometry position tracker to detect duplicate overlapping coplanar meshes
    const geometryMap = new Map<string, SceneAuditEntry[]>();
    const assetMap: Record<string, SceneAuditEntry[]> = {};
    const detectedAssetIds = new Set<string>();

    scene.traverse((obj) => {
      totalObjects++;
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments || (obj as THREE.Points).isPoints) {
        totalMeshes++;
        const mesh = obj as THREE.Mesh;
        const geom = mesh.geometry;
        const mat = mesh.material;

        const geomUuid = geom ? geom.uuid : 'no-geometry';
        let matUuid = 'no-material';
        let depthTest = true;
        let depthWrite = true;
        let transparent = false;

        if (Array.isArray(mat)) {
          matUuid = mat.map((m) => m.uuid).join(',');
          if (mat.length > 0) {
            depthTest = mat[0].depthTest;
            depthWrite = mat[0].depthWrite;
            transparent = mat[0].transparent;
          }
        } else if (mat) {
          matUuid = mat.uuid;
          depthTest = mat.depthTest;
          depthWrite = mat.depthWrite;
          transparent = mat.transparent;
        }

        const worldVis = this.isWorldVisible(mesh);
        const classification = this.classifyMesh(mesh);
        const assetId = this.findAssetId(mesh);
        if (assetId !== 'SceneGlobal') {
          detectedAssetIds.add(assetId);
        }

        const worldPos = new THREE.Vector3();
        mesh.getWorldPosition(worldPos);

        const entry: SceneAuditEntry = {
          objectUuid: mesh.uuid,
          objectName: mesh.name || `${classification}_${mesh.id}`,
          geometryUuid: geomUuid,
          materialUuid: matUuid,
          parentName: mesh.parent?.name || mesh.parent?.type || 'Root',
          parentUuid: mesh.parent?.uuid || 'root',
          visible: mesh.visible,
          worldVisible: worldVis,
          renderOrder: mesh.renderOrder,
          depthTest,
          depthWrite,
          transparent,
          assetId,
          classification,
          position: [
            Math.round(worldPos.x * 100) / 100,
            Math.round(worldPos.y * 100) / 100,
            Math.round(worldPos.z * 100) / 100,
          ],
        };

        entries.push(entry);

        // Group by asset ID
        if (!assetMap[assetId]) {
          assetMap[assetId] = [];
        }
        assetMap[assetId].push(entry);

        // Track for duplicate geometry detection
        if (worldVis && geomUuid !== 'no-geometry') {
          if (!geometryMap.has(geomUuid)) {
            geometryMap.set(geomUuid, []);
          }
          geometryMap.get(geomUuid)!.push(entry);
        }
      }
    });

    // Counts
    let visibleRenderMeshes = 0;
    let visibleCollisionMeshes = 0;
    let visibleSimulationMeshes = 0;
    let visibleDebugMeshes = 0;

    entries.forEach((e) => {
      if (e.worldVisible) {
        if (e.classification === 'RenderMesh') visibleRenderMeshes++;
        else if (e.classification === 'CollisionMesh') visibleCollisionMeshes++;
        else if (e.classification === 'SimulationMesh') visibleSimulationMeshes++;
        else if (e.classification === 'BVHDebugMesh' || e.classification === 'ProxyMesh') {
          visibleDebugMeshes++;
        }
      }
    });

    // Detect duplicate geometry conflicts
    const duplicateGeometryIds: string[] = [];
    geometryMap.forEach((instances, geomId) => {
      if (instances.length > 1) {
        // Check if any two instances share identical world position
        for (let i = 0; i < instances.length; i++) {
          for (let j = i + 1; j < instances.length; j++) {
            const p1 = instances[i].position;
            const p2 = instances[j].position;
            if (p1[0] === p2[0] && p1[1] === p2[1] && p1[2] === p2[2]) {
              duplicateGeometryIds.push(geomId);
              issues.push(
                `Duplicate Geometry Conflict: ${instances[i].objectName} and ${instances[j].objectName} share geometry ${geomId.slice(0, 8)} at [${p1.join(', ')}]`
              );
              break;
            }
          }
        }
      }
    });

    // Check duplicate asset bindings from AssetRuntimeRegistry
    const runtimes = AssetRuntimeRegistry.getInstance().getAll();
    const assetIdCounts = new Map<string, number>();
    runtimes.forEach((r) => {
      assetIdCounts.set(r.instanceId, (assetIdCounts.get(r.instanceId) || 0) + 1);
      detectedAssetIds.add(r.instanceId);
    });

    const duplicateAssetBindings: string[] = [];
    assetIdCounts.forEach((count, id) => {
      if (count > 1) {
        duplicateAssetBindings.push(id);
        issues.push(`Duplicate Asset Binding: Asset ${id} is registered ${count} times in AssetRuntimeRegistry!`);
      }
    });

    // Phase 4: Authoritative Physics Resource Registry Audit
    const physicsAudit = PhysicsResourceRegistry.getInstance().audit(detectedAssetIds);

    if (physicsAudit.orphanResources > 0) {
      issues.push(
        `Violation: ${physicsAudit.orphanResources} Orphan Physics Resource(s) detected (${physicsAudit.orphanIds.join(', ')}).`
      );
    }
    if (physicsAudit.duplicatePhysicsResources > 0) {
      issues.push(
        `Violation: ${physicsAudit.duplicatePhysicsResources} Duplicate Physics Resource handle(s) detected across bindings.`
      );
    }

    // Enforce Canonical Defaults
    if (!debugFlags.showBenchmarkScene && visibleCollisionMeshes > 0) {
      issues.push(`Warning: ${visibleCollisionMeshes} CollisionMesh object(s) visible while benchmark scene is disabled.`);
    }

    if (!debugFlags.showContactDebug && visibleSimulationMeshes > 0) {
      issues.push(`Violation: ${visibleSimulationMeshes} SimulationMesh object(s) visible while contact debug is OFF.`);
    }

    if (!debugFlags.showBVHDebug && entries.some((e) => e.worldVisible && e.classification === 'BVHDebugMesh')) {
      issues.push('Violation: BVHDebugMesh visible while BVH debug is OFF.');
    }

    const report: SceneAuditReport = {
      timestamp: Date.now(),
      totalObjects,
      totalMeshes,
      visibleRenderMeshes,
      visibleCollisionMeshes,
      visibleSimulationMeshes,
      visibleDebugMeshes,
      duplicateGeometryIds,
      duplicateAssetBindings,
      activeMeshSimulationBindings: runtimes.length,

      // Physics Resource Ownership
      activeRapierBodies: physicsAudit.activeRapierBodies,
      activeRapierColliders: physicsAudit.activeRapierColliders,
      activeJoltBodies: physicsAudit.activeJoltBodies,
      activeJoltShapes: physicsAudit.activeJoltShapes,
      activeXPBDBodies: physicsAudit.activeXPBDBodies,
      activeXPBDConstraints: physicsAudit.activeXPBDConstraints,
      activeWorkerJobs: physicsAudit.activeWorkerJobs,
      activeBVHs: physicsAudit.activeBVHs,
      activeDebugHelpers: physicsAudit.activeDebugHelpers,
      orphanResources: physicsAudit.orphanResources,
      duplicatePhysicsResources: physicsAudit.duplicatePhysicsResources,
      physicsResourceAudit: physicsAudit,

      entries,
      issues,
      groupedByAsset: assetMap,
    };

    this.lastReport = report;
    return report;
  }

  logAuditToConsole(report: SceneAuditReport): void {
    console.group(`[SceneAudit] Comprehensive Report @ ${new Date(report.timestamp).toLocaleTimeString()}`);
    console.log(
      `Meshes: Render=${report.visibleRenderMeshes}, Collision=${report.visibleCollisionMeshes}, Simulation=${report.visibleSimulationMeshes}, Debug=${report.visibleDebugMeshes}`
    );
    console.log(
      `Physics: RapierBodies=${report.activeRapierBodies}, Colliders=${report.activeRapierColliders}, XPBDBodies=${report.activeXPBDBodies}, BVHs=${report.activeBVHs}, Jobs=${report.activeWorkerJobs}`
    );
    console.log(
      `Integrity: Orphans=${report.orphanResources} (Target: 0) | DuplicateBindings=${report.duplicateAssetBindings.length} (Target: 0) | DuplicateGeometries=${report.duplicateGeometryIds.length} (Target: 0)`
    );

    if (report.issues.length > 0) {
      console.warn('Audit Warnings / Violations:', report.issues);
    } else {
      console.log('✓ All canonical and physics resource ownership constraints satisfied (Zero leaks, zero orphans).');
    }

    // Console table grouped by asset and subsystem
    console.groupCollapsed('Physics Resource Inventory (Grouped by Asset & Subsystem)');
    const tableRows: Array<{
      Asset: string;
      Subsystem: string;
      Type: string;
      ResourceID: string;
    }> = [];

    Object.entries(report.physicsResourceAudit.resourcesByAsset).forEach(([assetId, subsystems]) => {
      Object.entries(subsystems).forEach(([subsystemId, recs]) => {
        recs.forEach((r) => {
          tableRows.push({
            Asset: assetId,
            Subsystem: subsystemId,
            Type: r.resourceType,
            ResourceID: r.id,
          });
        });
      });
    });

    if (tableRows.length > 0) {
      console.table(tableRows);
    } else {
      console.log('No physics resources registered.');
    }
    console.groupEnd();

    console.groupCollapsed('Detailed Mesh Inventory (Grouped by Asset)');
    Object.entries(report.groupedByAsset).forEach(([asset, list]) => {
      console.group(`Asset: ${asset} (${list.length} objects)`);
      console.table(
        list.map((e) => ({
          Name: e.objectName,
          Class: e.classification,
          Visible: e.worldVisible,
          DepthTest: e.depthTest,
          DepthWrite: e.depthWrite,
          RenderOrder: e.renderOrder,
          Position: e.position.join(', '),
          GeomUUID: e.geometryUuid.slice(0, 8),
          MatUUID: e.materialUuid.slice(0, 8),
        }))
      );
      console.groupEnd();
    });
    console.groupEnd();

    console.groupEnd();
  }
}
