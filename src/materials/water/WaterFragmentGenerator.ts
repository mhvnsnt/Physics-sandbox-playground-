import { MaterialImpactEvent } from '../core/MaterialImpactEvent';
import { MaterialRuntime } from '../core/MaterialRuntime';
import { Vector3 } from 'three';

export class WaterFragmentGenerator {
  generateFragments(event: MaterialImpactEvent) {
    const runtime = MaterialRuntime.getInstance();
    
    // Impact speed defines how many fragments we get
    const energy = event.impactSpeed * event.mass;
    
    // Base droplet count
    const baseCount = Math.min(Math.max(Math.floor(energy * 2), 5), 50);
    
    for (let i = 0; i < baseCount; i++) {
      // Create spray spread based on normal and incoming velocity
      const randomSpread = new Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2
      ).normalize();
      
      // Deflect velocity along normal + random spread
      const sprayVel = event.normal.clone().multiplyScalar(event.impactSpeed * 0.3 * Math.random())
        .add(randomSpread.multiplyScalar(event.impactSpeed * 0.2));
        
      // Also add some small random offset to start pos
      const offset = new Vector3(
        (Math.random() - 0.5) * 0.5,
        (Math.random() - 0.5) * 0.5,
        (Math.random() - 0.5) * 0.5
      );
      
      const pos = event.position.clone().add(offset);
      
      const size = 0.05 + Math.random() * 0.1; // size of droplet
      
      runtime.waterDropletSystem.addDroplet({
        id: Math.random().toString(36).substring(7),
        position: pos,
        velocity: sprayVel,
        mass: size * 0.1,
        size: size,
        state: 'AIRBORNE',
        age: 0
      });
    }
    
    // Create a surface sheet directly if impacting surface
    if (event.targetSurfaceId) {
      runtime.surfaceWetnessSystem.addWetness(event.position, event.normal, event.targetSurfaceId, 0.5);
    }
  }
}
