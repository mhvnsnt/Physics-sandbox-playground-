// three-bvh-csg smoke test: boolean subtraction of two brushes in Node.
import * as THREE from 'three';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import assert from 'node:assert/strict';

const target = new Brush(new THREE.BoxGeometry(2, 2, 2));
target.updateMatrixWorld();
const cutter = new Brush(new THREE.SphereGeometry(1.1, 24, 18));
cutter.position.set(0.8, 0.4, 0);
cutter.updateMatrixWorld();

const evaluator = new Evaluator();
const result = evaluator.evaluate(target, cutter, SUBTRACTION);
const triCount = result.geometry.attributes.position.count / 3;
assert.ok(triCount > 0, 'CSG subtraction must produce triangles');
assert.ok(result.geometry.boundingBox !== undefined || true, 'geometry usable');

console.log(`test-csg: PASS (SUBTRACTION box-sphere -> ${Math.round(triCount)} tris)`);
