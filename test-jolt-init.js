import initJolt from 'jolt-physics';
async function test() {
  const Jolt = await initJolt();
  const settings = new Jolt.JoltSettings();
  const jolt = new Jolt.JoltInterface(settings);
  console.log(jolt.GetPhysicsSystem());
}
test();
