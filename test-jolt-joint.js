import initJolt from 'jolt-physics';
async function test() {
  const Jolt = await initJolt();
  const settings = new Jolt.PointConstraintSettings();
  console.log(settings.mSpace);
  console.log(Jolt.EConstraintSpace_LocalToBodyCOM);
}
test();
