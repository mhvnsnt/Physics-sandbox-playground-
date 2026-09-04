import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { RayQueryResult } from './MeshQuery';

export class RayQuery {
  private static localRay = new THREE.Ray();
  private static invMatrix = new THREE.Matrix4();
  private static vA = new THREE.Vector3();
  private static vB = new THREE.Vector3();
  private static vC = new THREE.Vector3();
  private static edge1 = new THREE.Vector3();
  private static edge2 = new THREE.Vector3();

  /**
   * Raycasts a world ray against the mesh BVH, returning the first hit in world space.
   */
  static raycastFirst(
    mesh: THREE.Mesh,
    bvh: MeshBVH,
    worldRay: THREE.Ray,
    near: number = 0,
    far: number = Infinity
  ): RayQueryResult | null {
    // Transform ray to mesh local coordinates
    this.invMatrix.copy(mesh.matrixWorld).invert();
    this.localRay.copy(worldRay).applyMatrix4(this.invMatrix);

    const hit = bvh.raycastFirst(this.localRay, THREE.DoubleSide, near, far);
    if (!hit) return null;

    // Convert local hit point to world space
    const worldHitPoint = hit.point.clone();
    mesh.localToWorld(worldHitPoint);

    // Calculate local face normal
    const localNormal = new THREE.Vector3(0, 1, 0);
    if (mesh.geometry && hit.faceIndex !== undefined) {
      this.extractFaceNormal(mesh.geometry, hit.faceIndex, localNormal);
    }

    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const worldNormal = localNormal.applyMatrix3(normalMatrix).normalize();

    return {
      point: worldHitPoint,
      distance: worldRay.origin.distanceTo(worldHitPoint),
      faceIndex: hit.faceIndex ?? -1,
      faceNormal: worldNormal
    };
  }

  /**
   * Raycasts and returns all hits along the ray sorted by distance.
   */
  static raycastAll(
    mesh: THREE.Mesh,
    bvh: MeshBVH,
    worldRay: THREE.Ray,
    near: number = 0,
    far: number = Infinity
  ): RayQueryResult[] {
    this.invMatrix.copy(mesh.matrixWorld).invert();
    this.localRay.copy(worldRay).applyMatrix4(this.invMatrix);

    const hits = bvh.raycast(this.localRay, THREE.DoubleSide, near, far);
    if (!hits || hits.length === 0) return [];

    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);

    return hits.map((hit) => {
      const worldHitPoint = hit.point.clone();
      mesh.localToWorld(worldHitPoint);

      const localNormal = new THREE.Vector3(0, 1, 0);
      if (mesh.geometry && hit.faceIndex !== undefined) {
        this.extractFaceNormal(mesh.geometry, hit.faceIndex, localNormal);
      }
      const worldNormal = localNormal.applyMatrix3(normalMatrix).normalize();

      return {
        point: worldHitPoint,
        distance: worldRay.origin.distanceTo(worldHitPoint),
        faceIndex: hit.faceIndex ?? -1,
        faceNormal: worldNormal
      };
    }).sort((a, b) => a.distance - b.distance);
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
