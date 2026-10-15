// recast-navigation smoke test: init WASM, bake a solo navmesh from a slab.
import * as THREE from 'three';
import { init, getNavMeshPositionsAndIndices } from 'recast-navigation';
import { generateSoloNavMesh } from 'recast-navigation/generators';
import assert from 'node:assert/strict';

async function test() {
  await init();

  const geom = new THREE.BoxGeometry(24, 1, 24);
  geom.translate(0, -0.5, 0);
  const positions = geom.attributes.position.array;
  const indices = geom.index.array;

  const result = generateSoloNavMesh(positions, indices, { cs: 0.3, ch: 0.2 });
  assert.ok(result.success, `navmesh bake must succeed: ${result.error || ''}`);

  const [nmPos, nmIdx] = getNavMeshPositionsAndIndices(result.navMesh);
  assert.ok(nmPos.length > 0 && nmIdx.length > 0, 'navmesh must have geometry');
  console.log(`test-recast: PASS (baked ${Math.round(nmIdx.length / 3)} nav tris)`);
}

test().catch((e) => { console.error('test-recast: FAIL', e); process.exit(1); });
