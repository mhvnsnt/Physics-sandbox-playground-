import * as THREE from 'three';
import { Particle } from '../SimulationMesh';
import { ContactManifold } from './ContactManifold';

// A temporary interface representing the collision constraint
export class RigidDeformableContact {
  
  static solve(
    particle: Particle, 
    manifold: ContactManifold, 
    dt: number, 
    friction: number = 0.5
  ) {
    if (particle.invMass === 0) return;
    if (manifold.points.length === 0) return;

    // For a simple particle-rigid collision, find the closest contact point
    // or average them. Here we just take the first one for demonstration.
    const contact = manifold.points[0];
    
    // Check if the particle is penetrating
    // In a real system we would project the particle onto the rigid body surface.
    // For this prototype, if we receive a manifold it means the bounding region is colliding.
    // We apply a unilateral inequality constraint: C(x) = (x - p_surface) \cdot n >= 0
    
    const distToSurface = particle.position.clone().sub(contact.worldPosition).dot(contact.worldNormal);
    
    if (distToSurface < 0) {
      // Penetrating! 
      // C = distToSurface
      // \nabla C = normal
      const dLambda = -distToSurface / particle.invMass; // perfect stiffness (alpha = 0)
      
      // Push particle out along normal
      particle.position.addScaledVector(contact.worldNormal, dLambda * particle.invMass);
      
      // Simple velocity friction (applied later or via positional changes)
      // Project current movement onto the contact plane and damp it
      const movement = new THREE.Vector3().subVectors(particle.position, particle.prevPosition);
      const normalVel = movement.dot(contact.worldNormal);
      const tangentVel = movement.clone().sub(contact.worldNormal.clone().multiplyScalar(normalVel));
      
      tangentVel.multiplyScalar(Math.max(0, 1.0 - friction));
      
      // Update position to reflect friction damping
      particle.position.copy(particle.prevPosition).add(tangentVel).add(contact.worldNormal.clone().multiplyScalar(Math.max(0, normalVel)));
    }
  }
}
