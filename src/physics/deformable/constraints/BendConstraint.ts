import * as THREE from 'three';
import { XPBDConstraint } from '../ConstraintSet';
import { Particle } from '../SimulationMesh';

export class BendConstraint implements XPBDConstraint {
  public compliance: number;
  public lambda: number = 0;
  
  private p1: Particle;
  private p2: Particle;
  private p3: Particle;
  private p4: Particle; // p1 and p2 form the shared edge, p3 and p4 are opposite vertices
  private initialAngle: number;
  
  constructor(p1: Particle, p2: Particle, p3: Particle, p4: Particle, compliance: number = 0.0) {
    this.p1 = p1;
    this.p2 = p2;
    this.p3 = p3;
    this.p4 = p4;
    this.compliance = compliance;
    this.initialAngle = this.computeAngle();
  }

  private computeAngle(): number {
    const n1 = new THREE.Vector3().crossVectors(
        new THREE.Vector3().subVectors(this.p2.position, this.p1.position),
        new THREE.Vector3().subVectors(this.p3.position, this.p1.position)
    ).normalize();
    const n2 = new THREE.Vector3().crossVectors(
        new THREE.Vector3().subVectors(this.p2.position, this.p1.position),
        new THREE.Vector3().subVectors(this.p4.position, this.p1.position)
    ).normalize();
    
    let d = n1.dot(n2);
    d = Math.max(-1.0, Math.min(1.0, d));
    return Math.acos(d);
  }

  solve(dt: number): void {
    if (this.p1.invMass === 0 && this.p2.invMass === 0 && this.p3.invMass === 0 && this.p4.invMass === 0) return;
    
    // Simplified dihedral angle solver
    const angle = this.computeAngle();
    const C = angle - this.initialAngle;
    
    if (Math.abs(C) < 1e-4) return;

    // For full XPBD bend constraint we would calculate gradients for each particle.
    // For this prototype, we'll apply a simplified correction force.
    const correction = C * 0.1; 
    
    // Move p3 and p4 towards their initial relative angles
    const dir3 = new THREE.Vector3().subVectors(this.p3.position, this.p1.position).normalize();
    const dir4 = new THREE.Vector3().subVectors(this.p4.position, this.p1.position).normalize();
    
    if (this.p3.invMass > 0) this.p3.position.addScaledVector(dir3, correction * this.p3.invMass);
    if (this.p4.invMass > 0) this.p4.position.addScaledVector(dir4, correction * this.p4.invMass);
  }
}
