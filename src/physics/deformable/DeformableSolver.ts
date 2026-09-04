import { DeformableBody } from './DeformableBody';
import { XPBDSolver } from './XPBDSolver';
import { DeformationOutput } from './DeformationOutput';
import * as THREE from 'three';

export type DeformationMode = 'legacy' | 'xpbd';

export class DeformableSolver {
  public mode: DeformationMode = 'legacy';
  public bodies: Map<string, DeformableBody> = new Map();
  public xpbd: XPBDSolver;

  constructor() {
    this.xpbd = new XPBDSolver();
  }

  addBody(body: DeformableBody) {
    this.bodies.set(body.id, body);
  }

  removeBody(id: string) {
    this.bodies.delete(id);
  }

  step(dt: number): DeformationOutput {
    const globalOutput = new DeformationOutput();

    if (this.mode === 'legacy') {
      // Legacy mode uses procedural signals injected directly by InteractionTools.
      // We don't run the XPBD constraint solver.
      return globalOutput;
    }

    // XPBD Mode
    let totalParticles = 0;
    let totalConstraints = 0;
    let totalContacts = 0;
    let maxDisplacement = 0;

    for (const body of this.bodies.values()) {
      // 1. Solve contacts
      body.applyContacts(dt);
      
      // 2. Solve constraints
      this.xpbd.solve(body.mesh, body.constraints, dt);
      
      // 3. Extract output
      const bodyOutput = body.getRenderDeformation();
      globalOutput.merge(bodyOutput);

      // Collect stats
      totalParticles += body.mesh.particles.length;
      totalConstraints += body.constraints.constraints.length;
      totalContacts += body.contacts.activeManifolds.size;

      // Find max displacement for debug
      for (const p of body.mesh.particles) {
        const d = p.position.distanceTo(p.restPosition);
        if (d > maxDisplacement) maxDisplacement = d;
      }
    }

    // Write debug info
    if (typeof window !== 'undefined') {
      const debugInfo = (window as any).__deformationDebugInfo || {};
      debugInfo.xpbd = {
        particles: totalParticles,
        constraints: totalConstraints,
        contacts: totalContacts,
        maxDisplacement: maxDisplacement
      };
      (window as any).__deformationDebugInfo = debugInfo;
    }

    return globalOutput;
  }
}

// Global solver instance for the unified simulation layer
export const globalDeformableSolver = new DeformableSolver();
