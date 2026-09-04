import * as THREE from 'three';
import { ICharacterExpression } from '../core/CharacterTypes';

/**
 * Standard ARKit-52 / FACS BlendShape channels.
 */
export const ARKitBlendShapeChannels = [
  'eyeBlinkLeft', 'eyeLookDownLeft', 'eyeLookInLeft', 'eyeLookOutLeft', 'eyeLookUpLeft', 'eyeSquintLeft', 'eyeWideLeft',
  'eyeBlinkRight', 'eyeLookDownRight', 'eyeLookInRight', 'eyeLookOutRight', 'eyeLookUpRight', 'eyeSquintRight', 'eyeWideRight',
  'jawForward', 'jawLeft', 'jawRight', 'jawOpen', 'mouthClose', 'mouthFunnel', 'mouthPucker', 'mouthLeft', 'mouthRight',
  'mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthDimpleLeft', 'mouthDimpleRight',
  'mouthStretchLeft', 'mouthStretchRight', 'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper',
  'mouthPressLeft', 'mouthPressRight', 'mouthLowerDownLeft', 'mouthLowerDownRight', 'mouthUpperUpLeft', 'mouthUpperUpRight',
  'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight', 'noseSneerLeft', 'noseSneerRight', 'tongueOut'
] as const;

export type ARKitChannelName = typeof ARKitBlendShapeChannels[number];

/**
 * CharacterExpressionLayer: Handles ARKit-52 blendshape target mappings and smooth weight updates.
 */
export class CharacterExpressionLayer implements ICharacterExpression {
  private meshes: THREE.Mesh[] = [];
  private weights: Map<string, number> = new Map();
  private targetWeights: Map<string, number> = new Map();
  private channelToTargetIndex: Map<THREE.Mesh, Map<string, number>> = new Map();

  constructor(rootObject: THREE.Object3D) {
    this.discoverMorphMeshes(rootObject);
  }

  private discoverMorphMeshes(root: THREE.Object3D): void {
    this.meshes = [];
    this.channelToTargetIndex.clear();

    root.traverse((obj) => {
      if ((obj as any).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          this.meshes.push(mesh);
          const targetMap = new Map<string, number>();

          for (const [name, index] of Object.entries(mesh.morphTargetDictionary)) {
            targetMap.set(name.toLowerCase(), index);
            // Also store exact
            targetMap.set(name, index);
          }
          this.channelToTargetIndex.set(mesh, targetMap);
        }
      }
    });
  }

  getChannelWeight(channel: string): number {
    return this.weights.get(channel) || 0.0;
  }

  setChannelWeight(channel: string, weight: number): void {
    const clamped = Math.max(0, Math.min(1, weight));
    this.targetWeights.set(channel, clamped);
    if (!this.weights.has(channel)) {
      this.weights.set(channel, clamped);
    }
  }

  resetAll(): void {
    for (const ch of this.targetWeights.keys()) {
      this.targetWeights.set(ch, 0.0);
    }
  }

  update(deltaTime: number): void {
    // Smooth blend towards target weights
    const lerpRate = Math.min(1, deltaTime * 12.0);

    for (const [channel, target] of this.targetWeights.entries()) {
      const current = this.weights.get(channel) || 0;
      const updated = current + (target - current) * lerpRate;
      this.weights.set(channel, updated);

      // Apply to all registered morph meshes
      for (const mesh of this.meshes) {
        const targetMap = this.channelToTargetIndex.get(mesh);
        if (!targetMap || !mesh.morphTargetInfluences) continue;

        const idx = targetMap.get(channel) ?? targetMap.get(channel.toLowerCase());
        if (idx !== undefined && mesh.morphTargetInfluences[idx] !== undefined) {
          mesh.morphTargetInfluences[idx] = updated;
        }
      }
    }
  }
}
