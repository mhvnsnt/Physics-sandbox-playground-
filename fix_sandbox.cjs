const fs = require('fs');
const content = fs.readFileSync('src/components/SandboxCanvas.tsx', 'utf-8');

// Find duplicate RigAnalyzer imports and fix them
let newContent = content.replace(
  "import { CharacterRuntime, CharacterBody, AnimationRuntime, RigAnalyzer, CharacterMotionSynthesisRuntime, BreathingController, BalanceController, LookAtController, GroundMotionController, TransformOwnershipMode } from '../character/runtime';",
  "import { CharacterRuntime, CharacterBody, AnimationRuntime, CharacterMotionSynthesisRuntime, BreathingController, BalanceController, LookAtController, GroundMotionController, TransformOwnershipMode } from '../character/runtime';"
);

// Fix the model.id -> model.modelId
newContent = newContent.replace(
  "const body = new CharacterBody(model.instanceId, model.id, model.instanceId, clonedScene, analyzer);",
  "const body = new CharacterBody(model.instanceId, model.modelId, model.instanceId, clonedScene, analyzer);"
);

// Fix the useFrame block.
// The easiest way is to use regex or string replace. Let's find the exact string.
const useFrameRegex = /useFrame\(\(state, delta\) => \{[\s\S]*?\/\/ Apply scale and jiggle/m;

newContent = newContent.replace(useFrameRegex, `useFrame((state, delta) => {
    const isDynamic = model.physicsMode === 'dynamic';
    const isRagdoll = model.physicsMode === 'ragdoll';
    
    if (characterRuntimeRef.current && mode !== 'pose') {
      (characterRuntimeRef.current.motion as CharacterMotionSynthesisRuntime).inputCollector.setAnimationState(model.behavior || 'idle');
      characterRuntimeRef.current.update(delta);
    }
    
    // Apply scale and jiggle`);

fs.writeFileSync('src/components/SandboxCanvas.tsx', newContent);
