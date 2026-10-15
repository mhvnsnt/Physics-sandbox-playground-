// glTF-transform smoke test (ESM — package.json has "type": "module").
import { dedup, textureCompress, simplify, weld } from '@gltf-transform/functions';
import assert from 'node:assert/strict';

// Mirrors real usage: TextureOptimizerAdapter (dedup, textureCompress),
// MeshOptimizerAdapter (simplify, weld).
for (const [name, fn] of Object.entries({ dedup, textureCompress, simplify, weld })) {
  assert.equal(typeof fn, 'function', `${name} must be a function`);
}
console.log('test-gltf: PASS (dedup, textureCompress, simplify, weld available)');
