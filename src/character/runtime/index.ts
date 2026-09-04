// Core Architecture
export * from './core/CharacterTypes';
export * from './core/CharacterRuntime';

// Body (Canonical Identity & Resource Owner)
export * from './body/CharacterBody';

// Animation Runtime & Pose Pipeline
export * from './animation/PoseBuffer';
export * from './animation/AnimationClipAdapter';
export * from './animation/PoseBlender';
export * from './animation/Inertializer';
export * from './animation/AnimationState';
export * from './animation/AnimationRuntime';

// Physics ↔ Animation Layer (Authoritative Transform Ownership Pipeline)
export * from './bridge/PhysicsAnimationBridge';

// Procedural & Expression Layers
export * from './motion/ProceduralMotionLayer';
export * from './motion/CharacterMotionSynthesisRuntime';
export * from './motion/ProceduralControllers';
export * from './motion/MotionInputCollector';
export * from './motion/PhysicalReactionSignal';
export * from './motion/PhysicsReactionAnalyzer';
export * from './physics/CharacterPhysicsLayer';
export * from './expression/CharacterExpressionLayer';
export * from './perception/CharacterPerceptionLayer';
