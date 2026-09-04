import { GLTF } from 'three-stdlib';
import * as THREE from 'three';
import { RigAnalyzer } from '../../character/rig/RigAnalyzer';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export class AssetValidation {
  static validate(gltf: GLTF): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let hasSkinnedMesh = false;
    let hasBones = false;

    if (!gltf || !gltf.scene) {
      errors.push("GLTF scene is missing or invalid.");
      return { valid: false, errors, warnings };
    }

    gltf.scene.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        hasSkinnedMesh = true;
      }
      if ((obj as THREE.Bone).isBone) {
        hasBones = true;
      }
    });

    if (hasSkinnedMesh && !hasBones) {
      errors.push("Asset has skinned meshes but no bones.");
    }
    if (!hasSkinnedMesh && hasBones) {
      warnings.push("Asset has bones but no skinned meshes. It might not deform.");
    }

    // Attempt Rig Analysis to ensure it won't crash our PhysicsRigGenerator
    try {
      const analyzer = new RigAnalyzer();
      analyzer.analyze(gltf.scene);
      if (analyzer.nodes.size === 0 && hasBones) {
        warnings.push("RigAnalyzer found bones, but zero structural nodes. The rig might be malformed.");
      }
    } catch (e: any) {
      errors.push(`RigAnalyzer crashed during validation: ${e.message}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
}
