import * as THREE from 'three';
import { XPBDConstraint } from '../ConstraintSet';
import { Particle } from '../SimulationMesh';

const _delta = new THREE.Vector3();

// Pulls a particle towards its kinematically driven target (restPosition)
export class ShapeMatchingConstraint implements XPBDConstraint {
  public compliance: number;
  public lambda: number = 0;
  
  private p: Particle;

  constructor(p: Particle, compliance: number = 0.0) {
    this.p = p;
    this.compliance = compliance;
  }

  solve(dt: number): void {
    const w = this.p.invMass;
    if (w === 0) return;

    _delta.subVectors(this.p.position, this.p.restPosition);
    const d = _delta.length();
    
    if (d < 1e-6) return;

    const n = _delta.divideScalar(d);
    const c = d; // Distance to target
    
    const alpha = this.compliance / (dt * dt);
    const dLambda = (-c - alpha * this.lambda) / (w + alpha);
    
    this.lambda += dLambda;

    this.p.position.addScaledVector(n, dLambda * w);
  }
}
