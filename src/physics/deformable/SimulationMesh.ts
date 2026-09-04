import * as THREE from 'three';

export interface Particle {
  id: number;
  position: THREE.Vector3;
  prevPosition: THREE.Vector3;
  velocity: THREE.Vector3;
  mass: number;
  invMass: number;
  restPosition: THREE.Vector3;
  
  // Custom user data to map back to render mesh or bones
  bindId?: string;
}

export class SimulationMesh {
  public particles: Particle[] = [];

  constructor(points: THREE.Vector3[], masses?: number[]) {
    for (let i = 0; i < points.length; i++) {
      const mass = masses ? masses[i] : 1.0;
      this.particles.push({
        id: i,
        position: points[i].clone(),
        prevPosition: points[i].clone(),
        velocity: new THREE.Vector3(),
        mass: mass,
        invMass: mass > 0 ? 1.0 / mass : 0,
        restPosition: points[i].clone()
      });
    }
  }

  getParticle(index: number): Particle {
    return this.particles[index];
  }
}
