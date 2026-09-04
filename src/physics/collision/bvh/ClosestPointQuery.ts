import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { ClosestPointQueryResult, NearestTriangleQueryResult } from './MeshQuery';

export class ClosestPointQuery {
  private static tempPoint = new THREE.Vector3();
  private static tempTarget = { point: new THREE.Vector3(), distance: Infinity, faceIndex: -1 };
  private static vA = new THREE.Vector3();
  private static vB = new THREE.Vector3();
  private static vC = new THREE.Vector3();
  private static edge1 = new THREE.Vector3();
  private static edge2 = new THREE.Vector3();
  private static triNormal = new THREE.Vector3();

  /**
   * Evaluates the closest point on the given geometry using its BVH in world coordinates.
   */
  static evaluate(
    mesh: THREE.Mesh,
    bvh: MeshBVH,
    worldPoint: THREE.Vector3
  ): ClosestPointQueryResult {
    // Transform point to mesh local space
    this.tempPoint.copy(worldPoint);
    mesh.worldToLocal(this.tempPoint);

    this.tempTarget.distance = Infinity;
    this.tempTarget.faceIndex = -1;

    const hit = bvh.closestPointToPoint(this.tempPoint, this.tempTarget);
    const localHitPoint = hit ? hit.point : this.tempPoint;
    const faceIndex = hit ? hit.faceIndex : -1;
    const distance = hit ? hit.distance : Infinity;

    // Calculate face normal in local space
    const normal = new THREE.Vector3(0, 1, 0);
    const geometry = mesh.geometry;

    if (faceIndex >= 0 && geometry) {
      this.extractFaceNormal(geometry, faceIndex, normal);
    }

    // Convert hit point and normal to world space
    const worldHitPoint = localHitPoint.clone();
    mesh.localToWorld(worldHitPoint);

    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const worldNormal = normal.clone().applyMatrix3(normalMatrix).normalize();

    return {
      point: worldHitPoint,
      distance: worldPoint.distanceTo(worldHitPoint),
      faceIndex,
      normal: worldNormal
    };
  }

  /**
   * Retrieves the nearest triangle in world coordinates.
   */
  static getNearestTriangle(
    mesh: THREE.Mesh,
    bvh: MeshBVH,
    worldPoint: THREE.Vector3
  ): NearestTriangleQueryResult | null {
    const closest = this.evaluate(mesh, bvh, worldPoint);
    if (closest.faceIndex < 0 || !mesh.geometry) return null;

    const geometry = mesh.geometry;
    const posAttr = geometry.attributes.position;
    const index = geometry.index;

    let i0 = closest.faceIndex * 3;
    let i1 = closest.faceIndex * 3 + 1;
    let i2 = closest.faceIndex * 3 + 2;

    if (index) {
      i0 = index.getX(i0);
      i1 = index.getX(i1);
      i2 = index.getX(i2);
    }

    const a = new THREE.Vector3().fromBufferAttribute(posAttr, i0);
    const b = new THREE.Vector3().fromBufferAttribute(posAttr, i1);
    const c = new THREE.Vector3().fromBufferAttribute(posAttr, i2);

    mesh.localToWorld(a);
    mesh.localToWorld(b);
    mesh.localToWorld(c);

    const triNormal = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a))
      .normalize();

    return {
      faceIndex: closest.faceIndex,
      a,
      b,
      c,
      normal: triNormal,
      distance: closest.distance
    };
  }

  private static extractFaceNormal(
    geometry: THREE.BufferGeometry,
    faceIndex: number,
    outNormal: THREE.Vector3
  ): void {
    const pos = geometry.attributes.position;
    const idx = geometry.index;

    let i0 = faceIndex * 3;
    let i1 = faceIndex * 3 + 1;
    let i2 = faceIndex * 3 + 2;

    if (idx) {
      i0 = idx.getX(i0);
      i1 = idx.getX(i1);
      i2 = idx.getX(i2);
    }

    this.vA.fromBufferAttribute(pos, i0);
    this.vB.fromBufferAttribute(pos, i1);
    this.vC.fromBufferAttribute(pos, i2);

    this.edge1.subVectors(this.vB, this.vA);
    this.edge2.subVectors(this.vC, this.vA);
    outNormal.crossVectors(this.edge1, this.edge2).normalize();
  }
}
