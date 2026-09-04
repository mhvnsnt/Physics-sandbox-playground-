import initJolt from 'jolt-physics';
async function test() {
  const Jolt = await initJolt();
  console.log(typeof Jolt.PhysicsSystem);
}
test();
