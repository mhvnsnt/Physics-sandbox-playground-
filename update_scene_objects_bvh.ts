import fs from 'fs';

let content = fs.readFileSync('src/components/SceneObjects.tsx', 'utf-8');

content = "import { useBVH } from '../physics/collision/bvh/useBVH';\n" + content;

content = content.replace("export function ObstacleCourse() {", "export function ObstacleCourse() {\n  const groupRef = useRef<THREE.Group>(null);\n  useBVH(groupRef);");
content = content.replace("<group position={[5, 0, -5]}>", "<group position={[5, 0, -5]} ref={groupRef}>");

content = content.replace("export function Dummy() {", "export function Dummy() {\n  const groupRef = useRef<THREE.Group>(null);\n  useBVH(groupRef);");
content = content.replace("<group position={[0, 4, 0]}>", "<group position={[0, 4, 0]} ref={groupRef}>");

fs.writeFileSync('src/components/SceneObjects.tsx', content);
