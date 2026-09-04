import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { BVHManager } from './BVHManager';

export function useBVH(ref: React.RefObject<THREE.Mesh | THREE.Group>) {
  useEffect(() => {
    if (!ref.current) return;
    const meshes: THREE.Mesh[] = [];
    if ((ref.current as THREE.Mesh).isMesh) {
      meshes.push(ref.current as THREE.Mesh);
    } else {
      ref.current.traverse(child => {
        if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh);
      });
    }

    meshes.forEach(mesh => {
      if (mesh.geometry && !BVHManager.getInstance().hasBVH(mesh.uuid)) {
        BVHManager.getInstance().buildBVHAsync(mesh.geometry, mesh.uuid).then(bvh => {
          (mesh.geometry as any).boundsTree = bvh;
        });
      }
    });
  }, [ref]);
}
