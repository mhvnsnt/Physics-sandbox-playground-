import { Vector3, Mesh, Object3D } from 'three';
import { BVHManager } from '../../physics/collision/bvh/BVHManager';
import { ClosestPointQuery } from '../../physics/collision/bvh/ClosestPointQuery';

export interface SurfaceHit {
  point: Vector3;
  normal: Vector3;
  surfaceId: string;
}

export class SurfaceContactMapper {
  private static instance: SurfaceContactMapper;
  private sceneRoot: Object3D | null = null;

  private constructor() {}

  static getInstance(): SurfaceContactMapper {
    if (!this.instance) {
      this.instance = new SurfaceContactMapper();
    }
    return this.instance;
  }

  setSceneRoot(scene: Object3D) {
    this.sceneRoot = scene;
  }

  private getBVHMeshes(): Mesh[] {
    if (!this.sceneRoot) return [];
    const meshes: Mesh[] = [];
    this.sceneRoot.traverse((child) => {
      if ((child as Mesh).isMesh) {
        const mesh = child as Mesh;
        if (BVHManager.getInstance().getBVH(mesh.geometry)) {
          meshes.push(mesh);
        }
      }
    });
    return meshes;
  }

  checkCollision(position: Vector3, maxDist: number = 0.2): SurfaceHit | null {
    let closestDist = maxDist;
    let bestHit: SurfaceHit | null = null;
    const meshes = this.getBVHMeshes();

    for (const mesh of meshes) {
      const bvh = BVHManager.getInstance().getBVH(mesh.geometry);
      if (bvh) {
        const result = ClosestPointQuery.evaluate(mesh, bvh, position);
        if (result.distance < closestDist) {
          closestDist = result.distance;
          bestHit = {
            point: result.point,
            normal: result.normal,
            surfaceId: mesh.uuid
          };
        }
      }
    }
    return bestHit;
  }

  snapToSurface(position: Vector3, surfaceId?: string, maxDist: number = 0.5): SurfaceHit | null {
    if (surfaceId && this.sceneRoot) {
      const mesh = this.sceneRoot.getObjectByProperty('uuid', surfaceId) as Mesh;
      if (mesh && mesh.isMesh) {
        const bvh = BVHManager.getInstance().getBVH(mesh.geometry);
        if (bvh) {
          const result = ClosestPointQuery.evaluate(mesh, bvh, position);
          if (result.distance < maxDist) {
             return {
               point: result.point,
               normal: result.normal,
               surfaceId
             };
          }
        }
      }
    }
    // Fallback to checking all
    return this.checkCollision(position, maxDist);
  }
}
