/**
 * JiggleBoneDriver — plugs the JiggleBoneSystem into the sandbox's character
 * runtime via the existing DeformationDriver interface.
 *
 * Usage:
 *   const driver = new JiggleBoneDriver('glutes', jiggleBonesForArea);
 *   driver.update(signal); // each frame, after the animation pose is applied
 *
 * The DeformationSignal's intensity feeds impulse() (impact-driven jiggle);
 * the continuous spring simulation runs in update() via system.step().
 */
import * as THREE from 'three';
import { DeformationDriver, DeformationSignal } from '../../character/pose/DeformationDriver';
import { JiggleBoneSystem, JiggleBoneBinding } from './JiggleBoneSystem';
import { JiggleAreaId } from './JiggleAreas';

export class JiggleBoneDriver implements DeformationDriver {
  regionId: string;
  strength = 1.0;
  falloff = 1.0;

  private system = new JiggleBoneSystem();
  private lastTime = -1;

  constructor(area: JiggleAreaId, bindings: JiggleBoneBinding[]) {
    this.regionId = area;
    for (const b of bindings) this.system.addBone(b);
  }

  update(signal: DeformationSignal): void {
    const now = performance.now() / 1000;
    const dt = this.lastTime < 0 ? 1 / 60 : Math.min(now - this.lastTime, 1 / 10);
    this.lastTime = now;
    if (signal.intensity > 0.01) {
      // Impact response: kick the springs along the impact direction.
      // The contact point is in world space; the kick direction points from
      // the character's core outward through the contact (tissue pushed out).
      // Callers that know the core position should use impulseAt() instead.
      this.system.impulse(new THREE.Vector3(0, -1, 0), signal.intensity * this.strength);
    }
    this.system.step(dt);
  }

  /** Directional impact: kick away from the core through the contact point. */
  impulseAt(contactPoint: THREE.Vector3, corePosition: THREE.Vector3, strength: number): void {
    const dir = new THREE.Vector3().subVectors(contactPoint, corePosition).normalize();
    this.system.impulse(dir, strength * this.strength);
  }

  reset(): void {
    this.system.reset();
    this.lastTime = -1;
  }

  get boneCount(): number {
    return this.system.boneCount;
  }
}
