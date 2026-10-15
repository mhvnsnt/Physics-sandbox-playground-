// Jolt backend smoke test — mirrors src/physics/backend/JoltBackendAdapter.ts
// initialize() so the required layer interfaces/filters are provided.
import initJolt from 'jolt-physics';
import assert from 'node:assert/strict';

const LAYER_NON_MOVING = 0;
const LAYER_MOVING = 1;
const NUM_OBJECT_LAYERS = 2;
const BP_LAYER_NON_MOVING = 0;
const BP_LAYER_MOVING = 1;
const NUM_BP_LAYERS = 2;

async function test() {
  const Jolt = await initJolt();

  const objectFilter = new Jolt.ObjectLayerPairFilterTable(NUM_OBJECT_LAYERS);
  objectFilter.EnableCollision(LAYER_NON_MOVING, LAYER_MOVING);
  objectFilter.EnableCollision(LAYER_MOVING, LAYER_MOVING);

  const bpInterface = new Jolt.BroadPhaseLayerInterfaceTable(NUM_OBJECT_LAYERS, NUM_BP_LAYERS);
  const bpNonMoving = new Jolt.BroadPhaseLayer(BP_LAYER_NON_MOVING);
  const bpMoving = new Jolt.BroadPhaseLayer(BP_LAYER_MOVING);
  bpInterface.MapObjectToBroadPhaseLayer(LAYER_NON_MOVING, bpNonMoving);
  bpInterface.MapObjectToBroadPhaseLayer(LAYER_MOVING, bpMoving);
  Jolt.destroy(bpNonMoving);
  Jolt.destroy(bpMoving);

  const bpFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(
    bpInterface, NUM_BP_LAYERS, objectFilter, NUM_OBJECT_LAYERS
  );

  const settings = new Jolt.JoltSettings();
  settings.mObjectLayerPairFilter = objectFilter;
  settings.mBroadPhaseLayerInterface = bpInterface;
  settings.mObjectVsBroadPhaseLayerFilter = bpFilter;

  const joltInterface = new Jolt.JoltInterface(settings);
  Jolt.destroy(settings);

  const physicsSystem = joltInterface.GetPhysicsSystem();
  assert.ok(physicsSystem, 'GetPhysicsSystem() must return a system');

  // Prove the system actually steps: drop one dynamic sphere body.
  const bodyInterface = physicsSystem.GetBodyInterface();
  const shapeSettings = new Jolt.SphereShapeSettings(0.5);
  const shape = shapeSettings.Create().Get();
  const pos = new Jolt.Vec3(0, 10, 0);
  const rot = new Jolt.Quat(0, 0, 0, 1);
  const creation = new Jolt.BodyCreationSettings(shape, pos, rot, Jolt.EMotionType_Dynamic, LAYER_MOVING);
  const body = bodyInterface.CreateBody(creation);
  bodyInterface.AddBody(body.GetID(), Jolt.EActivation_Activate);
  const y0 = bodyInterface.GetPosition(body.GetID()).GetY();
  joltInterface.Step(1 / 60, 1);
  const y1 = bodyInterface.GetPosition(body.GetID()).GetY();
  assert.ok(y1 < y0, `body should fall under gravity (y0=${y0}, y1=${y1})`);

  console.log('test-jolt-init: PASS (JoltInterface created, body falls under gravity)');
}

test().catch((e) => { console.error('test-jolt-init: FAIL', e); process.exit(1); });
