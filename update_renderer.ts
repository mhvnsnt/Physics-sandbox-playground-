import fs from 'fs';

let content = fs.readFileSync('src/materials/rendering/MaterialRenderer.tsx', 'utf-8');

content = content.replace(
  "import { useFrame } from '@react-three/fiber';",
  "import { useFrame, useThree } from '@react-three/fiber';\nimport { SurfaceContactMapper } from '../surface/SurfaceContactMapper';"
);

content = content.replace(
  "const runtime = MaterialRuntime.getInstance();",
  "const runtime = MaterialRuntime.getInstance();\n  const { scene } = useThree();\n  \n  React.useEffect(() => {\n    SurfaceContactMapper.getInstance().setSceneRoot(scene);\n  }, [scene]);"
);

fs.writeFileSync('src/materials/rendering/MaterialRenderer.tsx', content);
