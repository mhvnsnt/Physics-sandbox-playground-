import { Vector3 } from 'three';
import { SurfaceContactMapper } from '../surface/SurfaceContactMapper';
import { MaterialRuntime } from '../core/MaterialRuntime';

export interface WaterDroplet {
  id: string;
  position: Vector3;
  velocity: Vector3;
  mass: number;
  size: number;
  state: 'AIRBORNE' | 'SURFACE_FLOW' | 'DRIP';
  age: number;
  surfaceId?: string;
  surfaceNormal?: Vector3;
}

export class WaterDropletSystem {
  private droplets: Map<string, WaterDroplet> = new Map();
  private gravity = new Vector3(0, -9.81, 0);

  addDroplet(droplet: WaterDroplet) {
    if (this.droplets.size < 900) this.droplets.set(droplet.id, droplet);
  }

  getDroplets(): WaterDroplet[] {
    return Array.from(this.droplets.values());
  }

  update(dt: number) {
    const toRemove: string[] = [];
    const mapper = SurfaceContactMapper.getInstance();
    const runtime = MaterialRuntime.getInstance();

    for (const [id, droplet] of this.droplets.entries()) {
      droplet.age += dt;

      if (droplet.state === 'AIRBORNE' || droplet.state === 'DRIP') {
        // Simple ballistic physics
        droplet.velocity.addScaledVector(this.gravity, dt);
        droplet.position.addScaledVector(droplet.velocity, dt);

        // Check collision with BVH
        const hit = mapper.checkCollision(droplet.position);
        if (hit) {
          droplet.state = 'SURFACE_FLOW';
          droplet.position.copy(hit.point);
          droplet.surfaceNormal = hit.normal;
          droplet.surfaceId = hit.surfaceId;
          
          // Zero velocity out along normal, retain tangent velocity
          const normalVel = droplet.velocity.dot(hit.normal);
          if (normalVel < 0) {
            droplet.velocity.sub(hit.normal.clone().multiplyScalar(normalVel));
          }
          // Dampen
          droplet.velocity.multiplyScalar(0.2);
          
          // Apply wetness to surface
          runtime.surfaceWetnessSystem.addWetness(hit.point, hit.normal, hit.surfaceId, droplet.size);
        } else if (droplet.position.y < -10) {
          // Fall out of bounds
          toRemove.push(id);
        }
      } else if (droplet.state === 'SURFACE_FLOW') {
        if (!droplet.surfaceNormal) {
          droplet.state = 'AIRBORNE';
          continue;
        }

        // Project gravity onto surface tangent to flow
        const gravityProjected = this.gravity.clone().sub(
          droplet.surfaceNormal.clone().multiplyScalar(this.gravity.dot(droplet.surfaceNormal))
        );

        // Add flow velocity
        droplet.velocity.addScaledVector(gravityProjected, dt);
        
        // Cap speed and apply friction
        const speed = droplet.velocity.length();
        if (speed > 2) {
          droplet.velocity.multiplyScalar(2 / speed);
        }
        droplet.velocity.multiplyScalar(1.0 - dt * 2.0); // Surface friction

        // Move
        droplet.position.addScaledVector(droplet.velocity, dt);

        // Keep attached to surface using BVH
        const hit = mapper.snapToSurface(droplet.position, droplet.surfaceId);
        if (hit) {
          droplet.position.copy(hit.point);
          droplet.surfaceNormal = hit.normal;
          
          // Continuously wet surface
          runtime.surfaceWetnessSystem.addWetness(hit.point, hit.normal, hit.surfaceId, droplet.size * 0.1 * dt);
          
          // Check if we reached a drip point (e.g. normal points down and curvature is sharp)
          if (hit.normal.y < -0.5 && speed < 0.1 && Math.random() < dt) {
            droplet.state = 'DRIP';
            droplet.velocity.set(0, -0.1, 0); // initial drip speed
          }
        } else {
          // Lost contact, drip/fall
          droplet.state = 'DRIP';
        }
      }

      // Merge nearby droplets
      if (droplet.state === 'SURFACE_FLOW' && Math.random() < dt * 5) { // Check periodically
        for (const [otherId, other] of this.droplets.entries()) {
          if (id !== otherId && other.state === 'SURFACE_FLOW') {
            if (droplet.position.distanceToSquared(other.position) < (droplet.size + other.size) * (droplet.size + other.size)) {
              // Merge
              droplet.mass += other.mass;
              droplet.size = Math.min(droplet.size + other.size * 0.5, 0.3); // cap size
              toRemove.push(otherId);
            }
          }
        }
      }
      
      // Evaporation / Dissipation
      if (droplet.age > 10.0 && droplet.state === 'SURFACE_FLOW') {
         droplet.size -= dt * 0.05;
         if (droplet.size <= 0.01) {
             toRemove.push(id);
         }
      }
    }

    for (const id of toRemove) {
      this.droplets.delete(id);
    }
  }
}
