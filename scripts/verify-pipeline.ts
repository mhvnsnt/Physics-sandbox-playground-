import * as THREE from 'three';
import { BVHManager } from '../src/physics/collision/bvh/BVHManager';
import { SimulationMeshValidator } from '../src/physics/simulation-mesh/SimulationMeshValidator';
import { SimulationMeshProfile } from '../src/physics/simulation-mesh/SimulationMeshProfile';
import { SimulationMeshGenerator } from '../src/physics/simulation-mesh/SimulationMeshGenerator';
import { SimulationMeshCache } from '../src/physics/simulation-mesh/SimulationMeshCache';
import { MeshContactQuery, InteractionCollider } from '../src/physics/collision/bvh/MeshContactQuery';
import { RayQuery } from '../src/physics/collision/bvh/RayQuery';
import { ClosestPointQuery } from '../src/physics/collision/bvh/ClosestPointQuery';
import { globalDeformableSolver } from '../src/physics/deformable/DeformableSolver';

async function runEndToEndVerification() {
  console.log('================================================================');
  console.log('🚀 ARBITRARY MESH COLLISION & SIMULATION-MESH VERIFICATION SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      if (details) console.log(`     └─ ${details}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${testName}`);
      if (details) console.error(`     └─ Reason: ${details}`);
      failed++;
    }
  }

  // ---------------------------------------------------------
  // TEST 1: Watertight 2-Manifold Mesh (Torus / Sphere)
  // ---------------------------------------------------------
  console.log('--- TEST 1: Watertight Mesh (Torus) Analysis & Volume Profile ---');
  const torusGeom = new THREE.TorusGeometry(1.0, 0.4, 16, 24);
  torusGeom.computeVertexNormals();

  const torusAnalysis = SimulationMeshValidator.analyzeGeometry(torusGeom);
  assert(
    torusAnalysis.isWatertight && torusAnalysis.isManifold && torusAnalysis.openBoundaries === 0,
    'Torus identified as closed, manifold, watertight (0 boundary edges)',
    `Vertices: ${torusAnalysis.vertexCount}, Triangles: ${torusAnalysis.triangleCount}, Boundaries: ${torusAnalysis.openBoundaries}`
  );

  assert(
    torusAnalysis.recommendedProfile === SimulationMeshProfile.VOLUME,
    'SimulationMeshValidator automatically recommended VOLUME profile for watertight manifold geometry'
  );

  // Generate SimulationMesh with Volume Profile
  const torusResult = await SimulationMeshGenerator.generate(
    'test-torus',
    torusGeom,
    SimulationMeshProfile.VOLUME
  );

  assert(
    torusResult.body.mesh.particles.length > 0,
    'Simulation particles generated for Torus',
    `Particle count: ${torusResult.body.mesh.particles.length}`
  );
  const torusStatus = SimulationMeshCache.getInstance().getStatus('test-torus');
  assert(
    torusStatus !== undefined && torusStatus.tetrahedra > 0,
    'Volumetric tetrahedra generated for Torus',
    `Tetrahedra count: ${torusStatus?.tetrahedra}`
  );
  assert(
    torusResult.body.constraints.constraints.length > 0,
    'Distance & Volume constraints created for Torus',
    `Constraints count: ${torusResult.body.constraints.constraints.length}`
  );

  // ---------------------------------------------------------
  // TEST 2: Open-Boundary Surface Mesh (Cloth / Sheet)
  // ---------------------------------------------------------
  console.log('\n--- TEST 2: Open-Boundary Mesh (Cloth Sheet) Analysis & Surface Profile ---');
  const clothGeom = new THREE.PlaneGeometry(2, 2, 8, 8);
  clothGeom.computeVertexNormals();

  const clothAnalysis = SimulationMeshValidator.analyzeGeometry(clothGeom);
  assert(
    !clothAnalysis.isWatertight && clothAnalysis.openBoundaries > 0,
    'Cloth plane identified as open boundary surface',
    `Open boundaries: ${clothAnalysis.openBoundaries}`
  );

  assert(
    clothAnalysis.recommendedProfile === SimulationMeshProfile.SURFACE,
    'SimulationMeshValidator automatically recommended SURFACE profile for open cloth geometry'
  );

  const clothResult = await SimulationMeshGenerator.generate(
    'test-cloth',
    clothGeom,
    SimulationMeshProfile.SURFACE
  );
  assert(
    clothResult.body.mesh.particles.length > 0 && clothResult.body.constraints.constraints.length > 0,
    'Surface simulation mesh generated with particles and bending constraints',
    `Particles: ${clothResult.body.mesh.particles.length}, Constraints: ${clothResult.body.constraints.constraints.length}`
  );

  // ---------------------------------------------------------
  // TEST 3: Skinned Character Hierarchy Detection
  // ---------------------------------------------------------
  console.log('\n--- TEST 3: Rigged / Skinned Character Mesh ---');
  const riggedAnalysis = SimulationMeshValidator.analyzeGeometry(clothGeom, true, 24);
  assert(
    riggedAnalysis.recommendedProfile === SimulationMeshProfile.HYBRID || riggedAnalysis.recommendedProfile === SimulationMeshProfile.RIG_DRIVEN,
    'SimulationMeshValidator automatically recommended skeletal representation when bone hierarchy is present',
    `Bone count: 24 -> Profile: ${riggedAnalysis.recommendedProfile}`
  );

  // ---------------------------------------------------------
  // TEST 4: High-Poly Mesh & Adaptive Downsampling
  // ---------------------------------------------------------
  console.log('\n--- TEST 4: High-Poly Mesh & Safe Downsampling ---');
  // High-poly sphere (e.g., 60x60 = 3721 vertices, 7200 triangles)
  const highPolyGeom = new THREE.SphereGeometry(1.0, 60, 60);
  const hpAnalysis = SimulationMeshValidator.analyzeGeometry(highPolyGeom);
  const hpResult = await SimulationMeshGenerator.generate(
    'test-highpoly',
    highPolyGeom,
    SimulationMeshProfile.SURFACE
  );

  assert(
    hpResult.body.mesh.particles.length <= 2500,
    'High-poly geometry was safely constrained within simulation particle budget',
    `Original vertices: ${hpAnalysis.vertexCount} -> Sim particles: ${hpResult.body.mesh.particles.length}`
  );

  // ---------------------------------------------------------
  // TEST 5: BVH Acceleration & Query Benchmark
  // ---------------------------------------------------------
  console.log('\n--- TEST 5: three-mesh-bvh Spatial Acceleration vs Linear Queries ---');
  const testSphereGeom = new THREE.SphereGeometry(2.0, 40, 40);
  const mesh = new THREE.Mesh(testSphereGeom);
  mesh.updateMatrixWorld(true);

  const bvh = BVHManager.getInstance().buildBVH(testSphereGeom, 'bench-sphere');
  assert(!!bvh, 'MeshBVH generated successfully and cached in BVHManager');

  // Benchmark: 1000 Raycasts with BVH
  const numQueries = 1000;
  const ray = new THREE.Ray(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1));

  const startBvh = performance.now();
  for (let i = 0; i < numQueries; i++) {
    RayQuery.raycastFirst(mesh, bvh, ray);
  }
  const bvhTime = performance.now() - startBvh;

  // Linear Raycast without BVH (standard Three.js Raycaster)
  const raycaster = new THREE.Raycaster(ray.origin, ray.direction);
  // temporarily strip boundsTree to force linear search
  const savedTree = (testSphereGeom as any).boundsTree;
  delete (testSphereGeom as any).boundsTree;

  const startLinear = performance.now();
  for (let i = 0; i < numQueries; i++) {
    raycaster.intersectObject(mesh, false);
  }
  const linearTime = performance.now() - startLinear;
  (testSphereGeom as any).boundsTree = savedTree;

  const speedup = (linearTime / Math.max(0.001, bvhTime)).toFixed(1);
  assert(
    bvhTime < linearTime,
    `BVH accelerated raycasting is significantly faster than linear search`,
    `BVH time: ${bvhTime.toFixed(2)}ms vs Linear time: ${linearTime.toFixed(2)}ms (Speedup: ${speedup}x for ${numQueries} queries)`
  );

  // ---------------------------------------------------------
  // TEST 6: Contact Query -> XPBD Solve -> Deformation Output
  // ---------------------------------------------------------
  console.log('\n--- TEST 6: End-to-End Contact -> XPBD Solver -> Deformation Mapping ---');
  
  // Create test body and collider
  const torusBody = torusResult.body;
  const torusMapping = torusResult.mapping;

  const collider: InteractionCollider = {
    type: 'sphere',
    worldPosition: new THREE.Vector3(1.0, 0.4, 0), // Position colliding with torus surface
    radius: 0.35,
    id: 'projectile-1'
  };

  const torusMesh = new THREE.Mesh(torusGeom);
  torusMesh.updateMatrixWorld(true);
  const torusBvh = BVHManager.getInstance().buildBVH(torusGeom, 'torus-bvh');

  const manifold = MeshContactQuery.generateContacts(
    collider,
    torusMesh,
    torusBvh,
    torusBody.id,
    true
  );

  assert(
    manifold.points.length > 0,
    'MeshContactQuery generated active contact manifold against BVH',
    `Contact points: ${manifold.points.length}, Penetration: ${manifold.points[0]?.penetrationDepth.toFixed(4)}`
  );

  // Apply contact to body
  torusBody.contacts.addManifold(manifold);

  // Run global solver
  globalDeformableSolver.mode = 'xpbd';
  globalDeformableSolver.addBody(torusBody);
  globalDeformableSolver.step(1 / 60);

  // Apply deformation to render geometry
  const origPositions = new Float32Array(torusGeom.attributes.position.array);
  torusMapping.applyDeformation(torusBody.mesh);
  const deformedPositions = torusGeom.attributes.position.array;

  let totalDelta = 0;
  for (let i = 0; i < origPositions.length; i++) {
    totalDelta += Math.abs(deformedPositions[i] - origPositions[i]);
  }

  assert(
    totalDelta > 0,
    'XPBD contact constraint caused measurable physical displacement on render vertices',
    `Accumulated vertex delta: ${totalDelta.toFixed(4)}`
  );

  console.log('\n================================================================');
  console.log(`🏁 VERIFICATION COMPLETE: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runEndToEndVerification().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
