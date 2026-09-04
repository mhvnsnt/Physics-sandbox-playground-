const fs = require('fs');
const content = fs.readFileSync('src/character/rig/RigAnalyzer.ts', 'utf-8');

let newContent = content.replace(
  "export class RigAnalyzer {",
  "export class RigAnalyzer {\n  public findNodeBySemantic(semanticType: string, side?: string): RigNode | undefined {\n    for (const node of this.nodes.values()) {\n      if (node.semanticType === semanticType && (!side || node.side === side)) {\n        return node;\n      }\n    }\n    return undefined;\n  }\n\n  public getNodesBySemantic(semanticType: string): RigNode[] {\n    const results: RigNode[] = [];\n    for (const node of this.nodes.values()) {\n      if (node.semanticType === semanticType) {\n        results.push(node);\n      }\n    }\n    return results;\n  }"
);

fs.writeFileSync('src/character/rig/RigAnalyzer.ts', newContent);
