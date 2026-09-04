import fs from 'fs';

let content = fs.readFileSync('src/components/SceneObjects.tsx', 'utf-8');

// Add imports
content = "import { MaterialRuntime } from '../materials/core/MaterialRuntime';\nimport { MaterialImpactEvent } from '../materials/core/MaterialImpactEvent';\n" + content;

// Replace onCollisionEnter block
const oldCollisionLogic = `            onCollisionEnter={(payload) => {
               if (payload.other.rigidBodyObject && !payload.target.rigidBodyObject?.name.includes('projectile')) {
                  if (p.type === 'snow' || p.type === 'slime' || p.type === 'mud' || p.type === 'water') {
                     // Add particle
                     const pos = payload.target.rigidBodyObject?.position;
                    if (pos) {
                       const typeMap = { 'snow': 'snow_splash', 'slime': 'slime_splat', 'mud': 'mud_splat', 'water': 'water_splash' } as const;
                       setTimeout(() => {
                           addParticles([pos.x, pos.y, pos.z], typeMap[p.type as keyof typeof typeMap], p.color, p.opacity);
                       }, 0);
                    }
                    // Only remove non-bouncy immediately. Slime bounces!
                    if (p.type !== 'slime') {
                       setTimeout(() => removeProjectile(p.id), 0);
                    }
                  } else if (p.type === 'lasso') {
                     // Lasso sticks to what it hits or just bounces a bit
                     setTimeout(() => removeProjectile(p.id), 3000);
                  }
               }
            }}`;

const newCollisionLogic = `            onCollisionEnter={(payload) => {
               if (payload.other.rigidBodyObject && !payload.target.rigidBodyObject?.name.includes('projectile')) {
                  // Forward to MaterialRuntime
                  const impactSpeed = payload.target.rigidBody?.linvel() ? new THREE.Vector3().copy(payload.target.rigidBody?.linvel() as any).length() : 5;
                  
                  // Need contact point/normal if available
                  const pos = payload.target.rigidBodyObject?.position || new THREE.Vector3();
                  const normal = new THREE.Vector3(0, 1, 0); // approximate if manifold not present
                  
                  const event: MaterialImpactEvent = {
                    materialId: p.id,
                    materialType: p.type === 'lasso' ? 'LASSO' : p.type.toUpperCase() as any,
                    position: new THREE.Vector3(pos.x, pos.y, pos.z),
                    normal,
                    incomingVelocity: new THREE.Vector3(p.velocity[0], p.velocity[1], p.velocity[2]),
                    impactSpeed: Math.max(impactSpeed, 1.0),
                    mass: mass,
                    contactArea: 0.5,
                  };
                  
                  MaterialRuntime.getInstance().handleImpact(event);
                  
                  // Still remove it immediately if not bouncy/lasso, for now we remove all handled fluids
                  if (p.type !== 'lasso') {
                     setTimeout(() => removeProjectile(p.id), 0);
                  } else {
                     setTimeout(() => removeProjectile(p.id), 3000);
                  }
               }
            }}`;

content = content.replace(oldCollisionLogic, newCollisionLogic);

fs.writeFileSync('src/components/SceneObjects.tsx', content);
