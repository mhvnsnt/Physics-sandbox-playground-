import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { BVHManager } from './BVHManager';
import { ClosestPointQuery } from './ClosestPointQuery';
import { RayQuery } from './RayQuery';
import { ShapeQuery } from './ShapeQuery';
import {
  ClosestPointQueryResult,
  NearestTriangleQueryResult,
  RayQueryResult,
  SweptSphereQueryResult,
  TriangleIntersectionResult
} from './MeshQuery';

export class BVHMeshAdapter {
  public readonly mesh: THREE.Mesh;
  public readonly bvhId: string;

  constructor(mesh: THREE.Mesh, id: string) {
    this.mesh = mesh;
    this.bvhId = id;
    this.initialize();
  }

  private initialize(): void {
    if (this.mesh.geometry) {
      BVHManager.getInstance().buildBVH(this.mesh.geometry, this.bvhId);
    }
  }

  get bvh(): MeshBVH | undefined {
    return BVHManager.getInstance().getBVH(this.bvhId);
  }

  /**
   * Evaluates the closest point on the mesh to a world-space point.
   */
  closestPoint(worldPoint: THREE.Vector3): ClosestPointQueryResult | null {
    const bvh = this.bvh;
    if (!bvh) return null;

    const start = performance.now();
    const result = ClosestPointQuery.evaluate(this.mesh, bvh, worldPoint);
    BVHManager.getInstance().recordQueryTime(performance.now() - start);

    return result;
  }

  /**
   * Retrieves the nearest triangle in world space.
   */
  nearestTriangle(worldPoint: THREE.Vector3): NearestTriangleQueryResult | null {
    const bvh = this.bvh;
    if (!bvh) return null;

    const start = performance.now();
    const result = ClosestPointQuery.getNearestTriangle(this.mesh, bvh, worldPoint);
    BVHManager.getInstance().recordQueryTime(performance.now() - start);

    return result;
  }

  /**
   * Raycasts against the mesh in world space.
   */
  raycastFirst(worldRay: THREE.Ray, near: number = 0, far: number = Infinity): RayQueryResult | null {
    const bvh = this.bvh;
    if (!bvh) return null;

    const start = performance.now();
    const result = RayQuery.raycastFirst(this.mesh, bvh, worldRay, near, far);
    BVHManager.getInstance().recordQueryTime(performance.now() - start);

    return result;
  }

  /**
   * Raycasts and returns all hits sorted by distance.
   */
  raycastAll(worldRay: THREE.Ray, near: number = 0, far: number = Infinity): RayQueryResult[] {
    const bvh = this.bvh;
    if (!bvh) return [];

    const start = performance.now();
    const result = RayQuery.raycastAll(this.mesh, bvh, worldRay, near, far);
    BVHManager.getInstance().recordQueryTime(performance.now() - start);

    return result;
  }

  /**
   * Tests intersection with a world-space sphere.
   */
  intersectsSphere(worldCenter: THREE.Vector3, radius: number) {
    const bvh = this.bvh;
    if (!bvh) return { intersects: false, penetrationDepth: 0, contactPoint: worldCenter, contactNormal: new THREE.Vector3(0, 1, 0) };

    const start = performance.now();
    const result = ShapeQuery.intersectsSphere(this.mesh, bvh, worldCenter, radius);
    BVHManager.getInstance().recordQueryTime(performance.now() - start);

    return result;
  }

  /**
   * Tests intersection with a world-space bounding box.
   */
  intersectsBox(worldBox: THREE.Box3): boolean {
    const bvh = this.bvh;
    if (!bvh) return false;

    const start = performance.now();
    const result = ShapeQuery.intersectsBox(this.mesh, bvh, worldBox);
    BVHManager.getInstance().recordQueryTime(performance.now() - start);

    return result;
  }

  /**
   * Tests intersection with a world-space triangle.
   */
  intersectsTriangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): TriangleIntersectionResult {
    const bvh = this.bvh;
    if (!bvh) return { intersects: false };

    const start = performance.now();
    const result = ShapeQuery.intersectsTriangle(this.mesh, bvh, a, b, c);
    BVHManager.getInstance().recordQueryTime(performance.now() - start);

    return result;
  }

  /**
   * Performs a swept sphere query along a direction vector.
   */
  sweptSphere(
    worldOrigin: THREE.Vector3,
    worldDir: THREE.Vector3,
    radius: number,
    maxDistance: number = 10.0,
    steps: number = 16
  ): SweptSphereQueryResult {
    const bvh = this.bvh;
    if (!bvh) {
      return {
        hit: false,
        point: new THREE.Vector3(),
        normal: new THREE.Vector3(0, 1, 0),
        fraction: 1.0,
        distance: maxDistance
      };
    }

    const start = performance.now();
    const result = ShapeQuery.sweptSphere(this.mesh, bvh, worldOrigin, worldDir, radius, maxDistance, steps);
    BVHManager.getInstance().recordQueryTime(performance.now() - start);

    return result;
  }

  /**
   * Converts local coordinates to world coordinates.
   */
  localToWorld(point: THREE.Vector3): THREE.Vector3 {
    return point.clone().applyMatrix4(this.mesh.matrixWorld);
  }

  /**
   * Converts world coordinates to local coordinates.
   */
  worldToLocal(point: THREE.Vector3): THREE.Vector3 {
    const inv = new THREE.Matrix4().copy(this.mesh.matrixWorld).invert();
    return point.clone().applyMatrix4(inv);
  }

  /**
   * Cleans up the BVH and unregisters it from the manager.
   */
  dispose(): void {
    BVHManager.getInstance().disposeBVH(this.bvhId);
  }
}
