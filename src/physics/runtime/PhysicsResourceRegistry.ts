/**
 * PhysicsResourceRegistry: Authoritative Engine-Neutral Resource Ownership Layer.
 *
 * Tracks every physics resource allocated across all backends (Rapier, Jolt, XPBD, BVH,
 * Worker Threads, and Visual Debug Proxies).
 *
 * Enforces:
 * 1. Single ownership: Every resource belongs to an (assetId, subsystemId) tuple.
 * 2. Safe cleanup: Resources are disposed through registered destructor callbacks or clean handles.
 * 3. Zero orphans: Periodic or on-demand audit detects unmanaged or dangling resources.
 * 4. Subsystem isolation: Subsystem failures can cleanly tear down only their own resources
 *    without touching the canonical render model or other healthy subsystems.
 */

export type PhysicsResourceType =
  | 'RAPIER_BODY'
  | 'RAPIER_COLLIDER'
  | 'JOLT_BODY'
  | 'JOLT_SHAPE'
  | 'XPBD_BODY'
  | 'XPBD_CONSTRAINT'
  | 'BVH'
  | 'WORKER_JOB'
  | 'DEBUG_HELPER';

export interface PhysicsResourceRecord {
  id: string;
  assetId: string;
  subsystemId: string;
  resourceType: PhysicsResourceType;
  resourceHandle: any;
  metadata?: Record<string, any>;
  dispose?: () => void;
  createdAt: number;
}

export interface PhysicsResourceAuditReport {
  timestamp: number;
  totalResources: number;
  byType: Record<PhysicsResourceType, number>;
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
  orphanIds: string[];
  duplicatePhysicsResources: number;
  resourcesByAsset: Record<string, Record<string, PhysicsResourceRecord[]>>;
}

export class PhysicsResourceRegistry {
  private static instance: PhysicsResourceRegistry;

  /**
   * Internal map: resourceId -> PhysicsResourceRecord
   */
  private resources = new Map<string, PhysicsResourceRecord>();

  /**
   * Fast lookup indices:
   * assetId -> Set of resourceIds
   */
  private assetIndex = new Map<string, Set<string>>();

  /**
   * Fast lookup indices:
   * `${assetId}::${subsystemId}` -> Set of resourceIds
   */
  private subsystemIndex = new Map<string, Set<string>>();

  private constructor() {}

  static getInstance(): PhysicsResourceRegistry {
    if (!PhysicsResourceRegistry.instance) {
      PhysicsResourceRegistry.instance = new PhysicsResourceRegistry();
    }
    return PhysicsResourceRegistry.instance;
  }

  private getSubsystemKey(assetId: string, subsystemId: string): string {
    return `${assetId}::${subsystemId}`;
  }

  /**
   * Registers a physics resource.
   */
  register(
    params: Omit<PhysicsResourceRecord, 'createdAt'> & { createdAt?: number }
  ): string {
    const { id, assetId, subsystemId, resourceType, resourceHandle, metadata, dispose } = params;

    // Check if a resource with the same id is already registered
    if (this.resources.has(id)) {
      console.warn(
        `[PhysicsResourceRegistry] Duplicate registration for resource "${id}" under asset "${assetId}". Disposing existing resource first.`
      );
      this.disposeResource(id);
    }

    const record: PhysicsResourceRecord = {
      id,
      assetId,
      subsystemId,
      resourceType,
      resourceHandle,
      metadata,
      dispose,
      createdAt: params.createdAt || Date.now(),
    };

    this.resources.set(id, record);

    // Update asset index
    if (!this.assetIndex.has(assetId)) {
      this.assetIndex.set(assetId, new Set());
    }
    this.assetIndex.get(assetId)!.add(id);

    // Update subsystem index
    const subKey = this.getSubsystemKey(assetId, subsystemId);
    if (!this.subsystemIndex.has(subKey)) {
      this.subsystemIndex.set(subKey, new Set());
    }
    this.subsystemIndex.get(subKey)!.add(id);

    return id;
  }

  /**
   * Unregisters a resource without invoking its dispose callback (e.g., if already destroyed).
   */
  unregister(id: string): boolean {
    const record = this.resources.get(id);
    if (!record) return false;

    this.resources.delete(id);

    // Clean asset index
    const assetSet = this.assetIndex.get(record.assetId);
    if (assetSet) {
      assetSet.delete(id);
      if (assetSet.size === 0) {
        this.assetIndex.delete(record.assetId);
      }
    }

    // Clean subsystem index
    const subKey = this.getSubsystemKey(record.assetId, record.subsystemId);
    const subSet = this.subsystemIndex.get(subKey);
    if (subSet) {
      subSet.delete(id);
      if (subSet.size === 0) {
        this.subsystemIndex.delete(subKey);
      }
    }

    return true;
  }

  /**
   * Disposes a specific resource by invoking its dispose handler and removing it.
   */
  disposeResource(id: string): void {
    const record = this.resources.get(id);
    if (!record) return;

    if (typeof record.dispose === 'function') {
      try {
        record.dispose();
      } catch (err) {
        console.warn(`[PhysicsResourceRegistry] Error disposing resource ${id}:`, err);
      }
    }

    this.unregister(id);
  }

  /**
   * Disposes all resources belonging to an optional subsystem of a given asset.
   * Crucial for crash isolation: if a subsystem fails, all its allocated resources are purged.
   */
  disposeSubsystem(assetId: string, subsystemId: string): void {
    const subKey = this.getSubsystemKey(assetId, subsystemId);
    const resourceIds = this.subsystemIndex.get(subKey);
    if (!resourceIds || resourceIds.size === 0) return;

    const idsToDispose = Array.from(resourceIds);
    for (const id of idsToDispose) {
      this.disposeResource(id);
    }
  }

  /**
   * Disposes all resources associated with a specific asset.
   */
  disposeAsset(assetId: string): void {
    const resourceIds = this.assetIndex.get(assetId);
    if (!resourceIds || resourceIds.size === 0) return;

    const idsToDispose = Array.from(resourceIds);
    for (const id of idsToDispose) {
      this.disposeResource(id);
    }
  }

  /**
   * Disposes all tracked resources in the registry.
   */
  disposeAll(): void {
    const allIds = Array.from(this.resources.keys());
    for (const id of allIds) {
      this.disposeResource(id);
    }
    this.resources.clear();
    this.assetIndex.clear();
    this.subsystemIndex.clear();
  }

  /**
   * Retrieves a resource by ID.
   */
  get(id: string): PhysicsResourceRecord | undefined {
    return this.resources.get(id);
  }

  /**
   * Returns all resources for an asset.
   */
  getResourcesByAsset(assetId: string): PhysicsResourceRecord[] {
    const ids = this.assetIndex.get(assetId);
    if (!ids) return [];
    const result: PhysicsResourceRecord[] = [];
    for (const id of ids) {
      const rec = this.resources.get(id);
      if (rec) result.push(rec);
    }
    return result;
  }

  /**
   * Returns all resources for an asset subsystem.
   */
  getResourcesBySubsystem(assetId: string, subsystemId: string): PhysicsResourceRecord[] {
    const subKey = this.getSubsystemKey(assetId, subsystemId);
    const ids = this.subsystemIndex.get(subKey);
    if (!ids) return [];
    const result: PhysicsResourceRecord[] = [];
    for (const id of ids) {
      const rec = this.resources.get(id);
      if (rec) result.push(rec);
    }
    return result;
  }

  /**
   * Performs an authoritative audit of all physics resources in the scene.
   * Can accept an optional set of known active asset IDs to detect orphans.
   */
  audit(knownActiveAssetIds?: Set<string>): PhysicsResourceAuditReport {
    const byType: Record<PhysicsResourceType, number> = {
      RAPIER_BODY: 0,
      RAPIER_COLLIDER: 0,
      JOLT_BODY: 0,
      JOLT_SHAPE: 0,
      XPBD_BODY: 0,
      XPBD_CONSTRAINT: 0,
      BVH: 0,
      WORKER_JOB: 0,
      DEBUG_HELPER: 0,
    };

    const resourcesByAsset: Record<string, Record<string, PhysicsResourceRecord[]>> = {};
    const orphanIds: string[] = [];
    let duplicatePhysicsResources = 0;

    // Track handles to detect duplicate bindings
    const seenHandles = new Set<any>();

    this.resources.forEach((rec) => {
      byType[rec.resourceType] = (byType[rec.resourceType] || 0) + 1;

      // Grouping
      if (!resourcesByAsset[rec.assetId]) {
        resourcesByAsset[rec.assetId] = {};
      }
      if (!resourcesByAsset[rec.assetId][rec.subsystemId]) {
        resourcesByAsset[rec.assetId][rec.subsystemId] = [];
      }
      resourcesByAsset[rec.assetId][rec.subsystemId].push(rec);

      // Duplicate handle check (excluding primitives or null)
      if (rec.resourceHandle && typeof rec.resourceHandle === 'object') {
        if (seenHandles.has(rec.resourceHandle)) {
          duplicatePhysicsResources++;
        } else {
          seenHandles.add(rec.resourceHandle);
        }
      }

      // Orphan check: If known active asset IDs provided, check if owner asset exists
      // 'scene', 'tool', 'global' are always allowed system owners
      const isSystemAsset =
        rec.assetId === 'scene' ||
        rec.assetId === 'tool' ||
        rec.assetId === 'global' ||
        rec.assetId.startsWith('system_');

      if (knownActiveAssetIds && !isSystemAsset && !knownActiveAssetIds.has(rec.assetId)) {
        orphanIds.push(rec.id);
      }
    });

    return {
      timestamp: Date.now(),
      totalResources: this.resources.size,
      byType,
      activeRapierBodies: byType.RAPIER_BODY,
      activeRapierColliders: byType.RAPIER_COLLIDER,
      activeJoltBodies: byType.JOLT_BODY,
      activeJoltShapes: byType.JOLT_SHAPE,
      activeXPBDBodies: byType.XPBD_BODY,
      activeXPBDConstraints: byType.XPBD_CONSTRAINT,
      activeWorkerJobs: byType.WORKER_JOB,
      activeBVHs: byType.BVH,
      activeDebugHelpers: byType.DEBUG_HELPER,
      orphanResources: orphanIds.length,
      orphanIds,
      duplicatePhysicsResources,
      resourcesByAsset,
    };
  }

  /**
   * Logs a formatted console audit grouped by asset and subsystem.
   */
  consoleAudit(knownActiveAssetIds?: Set<string>): void {
    const report = this.audit(knownActiveAssetIds);

    console.group(`[PhysicsResourceRegistry] Authoritative Audit @ ${new Date(report.timestamp).toLocaleTimeString()}`);
    console.log(
      `Totals: Resources=${report.totalResources} | RapierBodies=${report.activeRapierBodies} | RapierColliders=${report.activeRapierColliders} | XPBDBodies=${report.activeXPBDBodies} | BVHs=${report.activeBVHs} | WorkerJobs=${report.activeWorkerJobs} | DebugHelpers=${report.activeDebugHelpers}`
    );
    console.log(
      `Health: Orphans=${report.orphanResources} (Target: 0) | DuplicateResources=${report.duplicatePhysicsResources} (Target: 0)`
    );

    if (report.orphanResources > 0) {
      console.warn('Orphan Resource IDs detected:', report.orphanIds);
    }

    const tableRows: Array<{
      Asset: string;
      Subsystem: string;
      Type: string;
      ResourceID: string;
      Created: string;
    }> = [];

    Object.entries(report.resourcesByAsset).forEach(([assetId, subsystems]) => {
      Object.entries(subsystems).forEach(([subsystemId, recs]) => {
        recs.forEach((r) => {
          tableRows.push({
            Asset: assetId,
            Subsystem: subsystemId,
            Type: r.resourceType,
            ResourceID: r.id,
            Created: new Date(r.createdAt).toISOString().split('T')[1].slice(0, 8),
          });
        });
      });
    });

    if (tableRows.length > 0) {
      console.table(tableRows);
    } else {
      console.log('No active physics resources registered.');
    }

    console.groupEnd();
  }
}
