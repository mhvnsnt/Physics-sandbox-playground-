import fs from 'fs';

let content = fs.readFileSync('src/components/SandboxCanvas.tsx', 'utf-8');

if (!content.includes('MaterialRenderer')) {
  content = content.replace("import { Dummy", "import { MaterialRenderer } from '../materials/rendering/MaterialRenderer';\nimport { Dummy");
  content = content.replace("<Projectiles />", "<Projectiles />\n            <MaterialRenderer />");
  fs.writeFileSync('src/components/SandboxCanvas.tsx', content);
}
