import * as THREE from 'three';
import { XPBDConstraint } from '../ConstraintSet';
import { Particle } from '../SimulationMesh';

const _delta = new THREE.Vector3();

export class DistanceConstraint implements XPBDConstraint {
  public compliance: number;
  public lambda: number = 0;
  
  private p1: Particle;
  private p2: Particle;
  private restLength: number;

  constructor(p1: Particle, p2: Particle, compliance: number = 0) {
    this.p1 = p1;
    this.p2 = p2;
    this.compliance = compliance;
    this.restLength = p1.position.distanceTo(p2.position);
  }

  solve(dt: number): void {
    const w1 = this.p1.invMass;
    const w2 = this.p2.invMass;
    const wSum = w1 + w2;
    if (wSum === 0) return;

    _delta.subVectors(this.p1.position, this.p2.position);
    const d = _delta.length();
    
    // Avoid division by zero
    if (d < 1e-6) return;

    const n = _delta.divideScalar(d); // Normalized direction
    const c = d - this.restLength;    // Constraint evaluation
    
    const alpha = this.compliance / (dt * dt);
    const dLambda = (-c - alpha * this.lambda) / (wSum + alpha);
    
    this.lambda += dLambda;

    if (w1 > 0) {
      this.p1.position.addScaledVector(n, dLambda * w1);
    }
    if (w2 > 0) {
      this.p2.position.addScaledVector(n, -dLambda * w2);
    }
  }
}
