import * as THREE from 'three';
import { XPBDConstraint } from '../ConstraintSet';
import { Particle } from '../SimulationMesh';

export class VolumeConstraint implements XPBDConstraint {
  public compliance: number;
  public lambda: number = 0;
  
  private p1: Particle;
  private p2: Particle;
  private p3: Particle;
  private p4: Particle;
  private restVolume: number;
  
  constructor(p1: Particle, p2: Particle, p3: Particle, p4: Particle, compliance: number = 0.0) {
    this.p1 = p1;
    this.p2 = p2;
    this.p3 = p3;
    this.p4 = p4;
    this.compliance = compliance;
    this.restVolume = this.computeVolume();
  }

  private computeVolume(): number {
    const v1 = new THREE.Vector3().subVectors(this.p2.position, this.p1.position);
    const v2 = new THREE.Vector3().subVectors(this.p3.position, this.p1.position);
    const v3 = new THREE.Vector3().subVectors(this.p4.position, this.p1.position);
    return v1.dot(v2.cross(v3)) / 6.0;
  }

  solve(dt: number): void {
    if (this.p1.invMass === 0 && this.p2.invMass === 0 && this.p3.invMass === 0 && this.p4.invMass === 0) return;
    
    const v = this.computeVolume();
    const C = v - this.restVolume;
    
    // Gradients
    const grad1 = new THREE.Vector3().crossVectors(
        new THREE.Vector3().subVectors(this.p4.position, this.p2.position),
        new THREE.Vector3().subVectors(this.p3.position, this.p2.position)
    ).divideScalar(6.0);
    
    const grad2 = new THREE.Vector3().crossVectors(
        new THREE.Vector3().subVectors(this.p3.position, this.p1.position),
        new THREE.Vector3().subVectors(this.p4.position, this.p1.position)
    ).divideScalar(6.0);
    
    const grad3 = new THREE.Vector3().crossVectors(
        new THREE.Vector3().subVectors(this.p4.position, this.p1.position),
        new THREE.Vector3().subVectors(this.p2.position, this.p1.position)
    ).divideScalar(6.0);
    
    const grad4 = new THREE.Vector3().crossVectors(
        new THREE.Vector3().subVectors(this.p2.position, this.p1.position),
        new THREE.Vector3().subVectors(this.p3.position, this.p1.position)
    ).divideScalar(6.0);

    const sumInvMassGradSq = 
      this.p1.invMass * grad1.lengthSq() + 
      this.p2.invMass * grad2.lengthSq() + 
      this.p3.invMass * grad3.lengthSq() + 
      this.p4.invMass * grad4.lengthSq();
      
    if (sumInvMassGradSq < 1e-6) return;
    
    const alpha = this.compliance / (dt * dt);
    const dLambda = (-C - alpha * this.lambda) / (sumInvMassGradSq + alpha);
    this.lambda += dLambda;
    
    if (this.p1.invMass > 0) this.p1.position.addScaledVector(grad1, dLambda * this.p1.invMass);
    if (this.p2.invMass > 0) this.p2.position.addScaledVector(grad2, dLambda * this.p2.invMass);
    if (this.p3.invMass > 0) this.p3.position.addScaledVector(grad3, dLambda * this.p3.invMass);
    if (this.p4.invMass > 0) this.p4.position.addScaledVector(grad4, dLambda * this.p4.invMass);
  }
}
