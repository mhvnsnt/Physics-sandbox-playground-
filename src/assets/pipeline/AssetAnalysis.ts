import * as THREE from 'three';
import { GLTF } from 'three-stdlib';

export interface AssetMetrics {
  triangleCount: number;
  drawCalls: number;
  textureCount: number;
  boneCount: number;
  morphTargetCount: number;
  animationCount: number;
}

export class AssetAnalysis {
  static analyzeGLTF(gltf: GLTF): AssetMetrics {
    let triangleCount = 0;
    let drawCalls = 0;
    let boneCount = 0;
    let morphTargetCount = 0;
    const textures = new Set<string>();

    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        drawCalls++;
        
        if (mesh.geometry.index) {
          triangleCount += mesh.geometry.index.count / 3;
        } else {
          triangleCount += mesh.geometry.attributes.position.count / 3;
        }

        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach(mat => {
            // Count texture maps attached to the material
            const anyMat = mat as any;
            ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'].forEach(mapName => {
              if (anyMat[mapName]) {
                textures.add(anyMat[mapName].uuid);
              }
            });
          });
        }
        
        if (mesh.morphTargetDictionary) {
          morphTargetCount += Object.keys(mesh.morphTargetDictionary).length;
        }
      } else if ((obj as THREE.Bone).isBone) {
        boneCount++;
      }
    });

    return {
      triangleCount: Math.round(triangleCount),
      drawCalls,
      textureCount: textures.size,
      boneCount,
      morphTargetCount,
      animationCount: gltf.animations?.length || 0
    };
  }
}
