import * as THREE from 'three';
import { ICharacterPerception } from '../core/CharacterTypes';

/**
 * CharacterPerceptionLayer: Tracks attention focus points and visual sensors.
 */
export class CharacterPerceptionLayer implements ICharacterPerception {
  public attentionTarget: THREE.Vector3 | null = null;
  private currentFocus: THREE.Vector3 = new THREE.Vector3();
  private hasTarget: boolean = false;

  setAttentionTarget(target: THREE.Vector3 | null): void {
    if (target) {
      this.attentionTarget = target.clone();
      this.hasTarget = true;
    } else {
      this.attentionTarget = null;
      this.hasTarget = false;
    }
  }

  getCurrentFocus(): THREE.Vector3 | null {
    return this.hasTarget ? this.currentFocus : null;
  }

  update(deltaTime: number): void {
    if (this.attentionTarget && this.hasTarget) {
      // Smoothly interpolate current focus toward attention target
      const lerpSpeed = Math.min(1, deltaTime * 8.0);
      this.currentFocus.lerp(this.attentionTarget, lerpSpeed);
    }
  }
}
