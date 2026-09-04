import * as THREE from 'three';
import { MeshBVH, NOT_INTERSECTED, INTERSECTED } from 'three-mesh-bvh';
import { ClosestPointQuery } from './ClosestPointQuery';
import { SweptSphereQueryResult, TriangleIntersectionResult } from './MeshQuery';

export class ShapeQuery {
  private static localSphere = new THREE.Sphere();
  private static localBox = new THREE.Box3();
  private static invMatrix = new THREE.Matrix4();
  private static tempVec = new THREE.Vector3();

  /**
   * Tests if a world-space sphere intersects the mesh BVH.
   * If intersecting, returns contact penetration details.
   */
  static intersectsSphere(
    mesh: THREE.Mesh,
    bvh: MeshBVH,
    worldCenter: THREE.Vector3,
    radius: number
  ): { intersects: boolean; penetrationDepth: number; contactPoint: THREE.Vector3; contactNormal: THREE.Vector3 } {
    // Closest point query on mesh to sphere center
    const closest = ClosestPointQuery.evaluate(mesh, bvh, worldCenter);
    const dist = closest.distance;

    if (dist <= radius) {
      const depth = radius - dist;
      // Normal points from mesh towards sphere center
      const normal = new THREE.Vector3().subVectors(worldCenter, closest.point);
      if (normal.lengthSq() > 1e-6) {
        normal.normalize();
      } else {
        normal.copy(closest.normal);
      }

      return {
        intersects: true,
        penetrationDepth: depth,
        contactPoint: closest.point,
        contactNormal: normal
      };
    }

    return {
      intersects: false,
      penetrationDepth: 0,
      contactPoint: closest.point,
      contactNormal: closest.normal
    };
  }

  /**
   * Tests if a world-space AABB intersects the mesh BVH.
   */
  static intersectsBox(
    mesh: THREE.Mesh,
    bvh: MeshBVH,
    worldBox: THREE.Box3
  ): boolean {
    this.invMatrix.copy(mesh.matrixWorld).invert();
    this.localBox.copy(worldBox).applyMatrix4(this.invMatrix);

    return bvh.intersectsBox(this.localBox, mesh.matrixWorld);
  }

  /**
   * Tests triangle intersection against the mesh BVH.
   */
  static intersectsTriangle(
    mesh: THREE.Mesh,
    bvh: MeshBVH,
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3
  ): TriangleIntersectionResult {
    this.invMatrix.copy(mesh.matrixWorld).invert();

    const localA = a.clone().applyMatrix4(this.invMatrix);
    const localB = b.clone().applyMatrix4(this.invMatrix);
    const localC = c.clone().applyMatrix4(this.invMatrix);

    const tri = new THREE.Triangle(localA, localB, localC);
    const triBox = new THREE.Box3().setFromPoints([localA, localB, localC]);

    let intersects = false;
    let hitPoint: THREE.Vector3 | undefined;

    bvh.shapecast({
      intersectsBounds: (box) => {
        return box.intersectsBox(triBox);
      },
      intersectsTriangle: (meshTri) => {
        // Simple triangle-triangle intersection test or bounding check
        const mb = new THREE.Box3().setFromPoints([meshTri.a, meshTri.b, meshTri.c]);
        if (triBox.intersectsBox(mb)) {
          intersects = true;
          hitPoint = meshTri.a.clone();
          return true; // Terminate early
        }
        return false;
      }
    });

    if (intersects && hitPoint) {
      mesh.localToWorld(hitPoint);
      return {
        intersects: true,
        point: hitPoint
      };
    }

    return { intersects: false };
  }

  /**
   * Swept sphere query: casts a sphere of given radius from origin along direction.
   */
  static sweptSphere(
    mesh: THREE.Mesh,
    bvh: MeshBVH,
    worldOrigin: THREE.Vector3,
    worldDir: THREE.Vector3,
    radius: number,
    maxDistance: number = 10.0,
    steps: number = 16
  ): SweptSphereQueryResult {
    const dir = worldDir.clone().normalize();
    const stepSize = maxDistance / steps;

    for (let i = 0; i <= steps; i++) {
      const currentDist = i * stepSize;
      const currentCenter = new THREE.Vector3().addVectors(worldOrigin, dir.clone().multiplyScalar(currentDist));
      const test = this.intersectsSphere(mesh, bvh, currentCenter, radius);

      if (test.intersects) {
        return {
          hit: true,
          point: test.contactPoint,
          normal: test.contactNormal,
          fraction: currentDist / maxDistance,
          distance: currentDist
        };
      }
    }

    return {
      hit: false,
      point: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 1, 0),
      fraction: 1.0,
      distance: maxDistance
    };
  }
}
