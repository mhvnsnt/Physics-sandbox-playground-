import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { ContactManifold, ContactPoint } from '../../deformable/collision/ContactManifold';
import { ShapeQuery } from './ShapeQuery';
import { ClosestPointQuery } from './ClosestPointQuery';

export interface InteractionCollider {
  type: 'sphere' | 'box' | 'point';
  worldPosition: THREE.Vector3;
  radius?: number;
  halfExtents?: THREE.Vector3;
  id: string;
}

export class MeshContactQuery {
  /**
   * Generates contact points between an interaction collider and a target mesh with BVH.
   * Feeds into ContactManifold for XPBD solver consumption.
   */
  static generateContacts(
    collider: InteractionCollider,
    targetMesh: THREE.Mesh,
    targetBvh: MeshBVH,
    targetBodyId: string,
    localCoordinates: boolean = false
  ): ContactManifold {
    const manifold = new ContactManifold(targetBodyId, collider.id);

    // Broad Phase: Fast check against mesh bounding box / bounding sphere
    if (!targetMesh.geometry.boundingBox) {
      targetMesh.geometry.computeBoundingBox();
    }
    const worldBounds = targetMesh.geometry.boundingBox!.clone().applyMatrix4(targetMesh.matrixWorld);

    const addContactHelper = (worldPt: THREE.Vector3, worldNorm: THREE.Vector3, depth: number) => {
      if (localCoordinates) {
        const localPt = targetMesh.worldToLocal(worldPt.clone());
        const invMat = new THREE.Matrix4().copy(targetMesh.matrixWorld).invert();
        const localNorm = worldNorm.clone().transformDirection(invMat).normalize();
        manifold.addContact(localPt, localNorm, depth);
      } else {
        manifold.addContact(worldPt, worldNorm, depth);
      }
    };

    if (collider.type === 'sphere') {
      const radius = collider.radius ?? 0.5;
      const sphereBox = new THREE.Box3().setFromCenterAndSize(
        collider.worldPosition,
        new THREE.Vector3(radius * 2, radius * 2, radius * 2)
      );

      // If broad phase doesn't intersect, return empty manifold
      if (!worldBounds.intersectsBox(sphereBox)) {
        return manifold;
      }

      // Narrow Phase: BVH query
      const result = ShapeQuery.intersectsSphere(targetMesh, targetBvh, collider.worldPosition, radius);
      if (result.intersects) {
        addContactHelper(result.contactPoint, result.contactNormal, result.penetrationDepth);
      }
    } else if (collider.type === 'point') {
      // Point query with small threshold
      const closest = ClosestPointQuery.evaluate(targetMesh, targetBvh, collider.worldPosition);
      const threshold = 0.2;
      if (closest.distance <= threshold) {
        const depth = threshold - closest.distance;
        addContactHelper(closest.point, closest.normal, depth);
      }
    } else if (collider.type === 'box') {
      const extents = collider.halfExtents ?? new THREE.Vector3(0.5, 0.5, 0.5);
      const colliderBox = new THREE.Box3().setFromCenterAndSize(
        collider.worldPosition,
        extents.clone().multiplyScalar(2)
      );

      if (worldBounds.intersectsBox(colliderBox)) {
        const closest = ClosestPointQuery.evaluate(targetMesh, targetBvh, collider.worldPosition);
        if (colliderBox.containsPoint(closest.point)) {
          const depth = colliderBox.clampPoint(closest.point, new THREE.Vector3()).distanceTo(closest.point);
          addContactHelper(closest.point, closest.normal, Math.max(depth, 0.05));
        }
      }
    }

    return manifold;
  }
}
