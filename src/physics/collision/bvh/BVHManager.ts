import * as THREE from 'three';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast, MeshBVH, BVHOptions } from 'three-mesh-bvh';
import { BVHStats, ClosestPointQueryResult } from './MeshQuery';
import { ClosestPointQuery } from './ClosestPointQuery';

// Ensure prototype methods are attached
(THREE.BufferGeometry.prototype as any).computeBoundsTree = computeBoundsTree;
(THREE.BufferGeometry.prototype as any).disposeBoundsTree = disposeBoundsTree;
(THREE.Mesh.prototype as any).raycast = acceleratedRaycast;

export class BVHManager {
  private static instance: BVHManager;
  private cache = new Map<string, MeshBVH>();

  public stats: BVHStats = {
    meshes: 0,
    triangles: 0,
    buildTimeMs: 0,
    queryCount: 0,
    averageQueryTimeMs: 0,
    cacheHits: 0,
    cacheMisses: 0,
  };

  private constructor() {}

  static getInstance(): BVHManager {
    if (!this.instance) {
      this.instance = new BVHManager();
    }
    return this.instance;
  }

  /**
   * Normalizes geometry before BVH generation (bounds, normals, attributes).
   */
  normalizeGeometry(geometry: THREE.BufferGeometry): void {
    if (!geometry.attributes.position) {
      throw new Error('Geometry has no position attribute');
    }

    if (!geometry.attributes.normal) {
      geometry.computeVertexNormals();
    }

    if (!geometry.boundingBox) {
      geometry.computeBoundingBox();
    }

    if (!geometry.boundingSphere) {
      geometry.computeBoundingSphere();
    }
  }

  /**
   * Builds or retrieves a cached BVH for the given geometry.
   * Can be awaited asynchronously to prevent UI freeze during large meshes.
   */
  async buildBVHAsync(
    geometry: THREE.BufferGeometry,
    id: string,
    options?: BVHOptions
  ): Promise<MeshBVH> {
    if (this.cache.has(id)) {
      this.stats.cacheHits++;
      return this.cache.get(id)!;
    }

    // Yield execution momentarily to keep UI frame rate smooth
    await new Promise((resolve) => setTimeout(resolve, 0));

    return this.buildBVH(geometry, id, options);
  }

  /**
   * Synchronous BVH build with caching and stats recording.
   */
  buildBVH(
    geometry: THREE.BufferGeometry,
    id: string,
    options?: BVHOptions
  ): MeshBVH {
    if (this.cache.has(id)) {
      this.stats.cacheHits++;
      return this.cache.get(id)!;
    }

    this.stats.cacheMisses++;
    this.normalizeGeometry(geometry);

    const start = performance.now();
    const bvhOptions: BVHOptions = { indirect: true, ...options };
    const bvh = new MeshBVH(geometry, bvhOptions);
    const end = performance.now();

    (geometry as any).boundsTree = bvh;
    this.cache.set(id, bvh);

    this.stats.buildTimeMs += (end - start);
    this.stats.meshes = this.cache.size;

    const tris = geometry.index
      ? geometry.index.count / 3
      : geometry.attributes.position.count / 3;
    this.stats.triangles += tris;

    return bvh;
  }

  getBVH(idOrGeometry: string | THREE.BufferGeometry): MeshBVH | undefined {
    if (typeof idOrGeometry === 'string') {
      return this.cache.get(idOrGeometry);
    }
    return (idOrGeometry as any).boundsTree;
  }

  hasBVH(id: string): boolean {
    return this.cache.has(id);
  }

  disposeBVH(id: string): void {
    const bvh = this.cache.get(id);
    if (bvh) {
      this.cache.delete(id);
      this.stats.meshes = this.cache.size;
    }
  }

  recordQueryTime(timeMs: number): void {
    this.stats.queryCount++;
    this.stats.averageQueryTimeMs +=
      (timeMs - this.stats.averageQueryTimeMs) / this.stats.queryCount;
  }

  getStats(): BVHStats {
    return { ...this.stats };
  }

  clear(): void {
    this.cache.clear();
    this.stats.meshes = 0;
    this.stats.triangles = 0;
  }
}
