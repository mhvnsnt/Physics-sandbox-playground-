import * as THREE from 'three';
import { SimulationMesh } from './SimulationMesh';
import { ConstraintSet } from './ConstraintSet';
import { DeformationOutput } from './DeformationOutput';
import { ContinuousContactState } from './collision/ContinuousContactState';
import { RigidDeformableContact } from './collision/RigidDeformableContact';

export class DeformableBody {
  public id: string;
  public mesh: SimulationMesh;
  public constraints: ConstraintSet;
  public contacts: ContinuousContactState;

  constructor(id: string, points: THREE.Vector3[], masses?: number[]) {
    this.id = id;
    this.mesh = new SimulationMesh(points, masses);
    this.constraints = new ConstraintSet();
    this.contacts = new ContinuousContactState();
  }

  applyContacts(dt: number) {
    // Process all active contact manifolds
    this.contacts.activeManifolds.forEach((manifold) => {
      // Very naive implementation: test all particles against the manifold
      for (const particle of this.mesh.particles) {
        RigidDeformableContact.solve(particle, manifold, dt);
      }
    });
  }

  getRenderDeformation(): DeformationOutput {
    const output = new DeformationOutput();
    
    // Convert particle states back to deformation signals
    // For a real implementation, we map particle IDs back to bone indices or morph targets.
    for (const p of this.mesh.particles) {
      if (p.bindId) {
        // e.g. mapping a particle to a bone
        const offset = new THREE.Vector3().subVectors(p.position, p.restPosition);
        
        output.addSignal({
          type: 'bone',
          id: p.bindId,
          positionOffset: offset
        });
      }
    }

    return output;
  }
}
