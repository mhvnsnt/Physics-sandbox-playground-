// yuka smoke test: a Vehicle with SeekBehavior must approach its target.
import { Vehicle, EntityManager, SeekBehavior, Vector3 } from 'yuka';
import assert from 'node:assert/strict';

const manager = new EntityManager();
const vehicle = new Vehicle();
vehicle.position.set(0, 0, 0);
vehicle.maxSpeed = 4;

const seek = new SeekBehavior();
seek.target.set(10, 0, 0);
vehicle.steering.add(seek);
manager.add(vehicle);

const d0 = vehicle.position.distanceTo(seek.target);
for (let i = 0; i < 600; i++) manager.update(1 / 60);
const d1 = vehicle.position.distanceTo(seek.target);

assert.ok(d1 < d0, `vehicle should approach target (d0=${d0.toFixed(2)}, d1=${d1.toFixed(2)})`);
assert.ok(d1 < 1.5, `vehicle should nearly reach target in 10s (d1=${d1.toFixed(2)})`);

console.log(`test-yuka: PASS (seek closed distance ${d0.toFixed(2)} -> ${d1.toFixed(2)})`);
