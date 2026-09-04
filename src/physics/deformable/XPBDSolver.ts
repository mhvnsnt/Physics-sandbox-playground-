import * as THREE from 'three';
import { SimulationMesh } from './SimulationMesh';
import { ConstraintSet } from './ConstraintSet';

export interface XPBDSolverOptions {
  substeps: number;
  gravity: THREE.Vector3;
  damping: number;
}

export class XPBDSolver {
  public options: XPBDSolverOptions;

  constructor(options?: Partial<XPBDSolverOptions>) {
    this.options = {
      substeps: options?.substeps ?? 5,
      gravity: options?.gravity ?? new THREE.Vector3(0, -9.81, 0),
      damping: options?.damping ?? 0.01
    };
  }

  solve(mesh: SimulationMesh, constraints: ConstraintSet, dt: number) {
    if (dt <= 0) return;
    
    const h = dt / this.options.substeps;
    const numParticles = mesh.particles.length;

    for (let step = 0; step < this.options.substeps; step++) {
      
      // 1. Predict positions
      for (let i = 0; i < numParticles; i++) {
        const p = mesh.particles[i];
        if (p.invMass === 0) continue;

        p.prevPosition.copy(p.position);
        
        // v = v + dt * (gravity)
        p.velocity.addScaledVector(this.options.gravity, h);
        
        // p = p + dt * v
        p.position.addScaledVector(p.velocity, h);
      }

      // 2. Solve Constraints
      constraints.resetLambdas();
      
      // In a real engine, we iterate solvers a few times per substep, 
      // but XPBD is stable enough that 1 iteration per substep is often sufficient.
      constraints.solveAll(h);

      // 3. Update Velocities
      for (let i = 0; i < numParticles; i++) {
        const p = mesh.particles[i];
        if (p.invMass === 0) continue;

        // v = (p - prev_p) / h
        p.velocity.subVectors(p.position, p.prevPosition).divideScalar(h);
        
        // Apply global damping
        p.velocity.multiplyScalar(1.0 - this.options.damping);
      }
    }
  }
}
