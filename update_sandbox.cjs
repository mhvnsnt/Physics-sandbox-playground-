const fs = require('fs');
const content = fs.readFileSync('src/components/SandboxCanvas.tsx', 'utf-8');

let newContent = content.replace(
  "import { Dummy, Projectiles, ParticleSystem } from './SceneObjects';",
  "import { Dummy, Projectiles, ParticleSystem } from './SceneObjects';\nimport { CharacterRuntime, CharacterBody, AnimationRuntime, RigAnalyzer, CharacterMotionSynthesisRuntime, BreathingController, BalanceController, LookAtController, GroundMotionController, TransformOwnershipMode } from '../character/runtime';"
);

// We want to add the characterRef inside UserGLB
newContent = newContent.replace(
  "const [selectedBoneObj, setSelectedBoneObj] = useState<THREE.Object3D | null>(null);",
  "const [selectedBoneObj, setSelectedBoneObj] = useState<THREE.Object3D | null>(null);\n  const characterRuntimeRef = useRef<CharacterRuntime | null>(null);\n  \n  useEffect(() => {\n    let skeleton: THREE.Skeleton | null = null;\n    clonedScene.traverse((c: any) => {\n       if (c.isSkinnedMesh && c.skeleton) skeleton = c.skeleton;\n    });\n    if (!skeleton) return;\n    const analyzer = new RigAnalyzer();\n    analyzer.analyze(clonedScene);\n    const body = new CharacterBody(model.instanceId, model.id, model.instanceId, clonedScene, analyzer);\n    const runtime = new CharacterRuntime(model.instanceId, body);\n    \n    if (animations && animations.length > 0) {\n      const animRuntime = new AnimationRuntime(clonedScene, skeleton);\n      animations.forEach(clip => animRuntime.registerClip(clip));\n      runtime.animation = animRuntime;\n      animRuntime.playClip(animations[0].name);\n    }\n    \n    const motionRuntime = new CharacterMotionSynthesisRuntime(body, analyzer);\n    motionRuntime.addController(new BreathingController());\n    motionRuntime.addController(new BalanceController());\n    motionRuntime.addController(new LookAtController());\n    motionRuntime.addController(new GroundMotionController());\n    motionRuntime.inputCollector.setAnimationState(model.behavior || 'idle');\n    motionRuntime.inputCollector.setGroundState(true, new THREE.Vector3(0, 1, 0));\n    runtime.motion = motionRuntime;\n    runtime.bridge.globalMode = TransformOwnershipMode.ANIMATION_ONLY;\n    \n    characterRuntimeRef.current = runtime;\n    return () => {\n      runtime.dispose();\n      characterRuntimeRef.current = null;\n    };\n  }, [clonedScene, animations]);"
);

// Now in useFrame, we add characterRuntimeRef.current?.update(delta)
newContent = newContent.replace(
  "// Determine if we should let the animation mixer drive the skeleton",
  "if (characterRuntimeRef.current && mode !== 'pose') {\n      characterRuntimeRef.current.motion!.inputCollector.setAnimationState(model.behavior || 'idle');\n      characterRuntimeRef.current.update(delta);\n    }\n\n    // Determine if we should let the animation mixer drive the skeleton"
);

fs.writeFileSync('src/components/SandboxCanvas.tsx', newContent);
