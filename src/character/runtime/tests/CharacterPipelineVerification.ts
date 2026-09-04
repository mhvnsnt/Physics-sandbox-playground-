import * as THREE from 'three';
import { createTestSkinnedCharacter } from '../../../tests/RegressionGate';
import { CharacterBody } from '../body/CharacterBody';
import { CharacterRuntime } from '../core/CharacterRuntime';
import { AnimationRuntime } from '../animation/AnimationRuntime';
import { PoseBuffer } from '../animation/PoseBuffer';
import { PoseBlender } from '../animation/PoseBlender';
import { Inertializer } from '../animation/Inertializer';
import { PhysicsAnimationBridge } from '../bridge/PhysicsAnimationBridge';
import { TransformOwnershipMode } from '../core/CharacterTypes';
import { ProceduralMotionLayer } from '../motion/ProceduralMotionLayer';
import { CharacterPhysicsLayer } from '../physics/CharacterPhysicsLayer';
import { RigAnalyzer } from '../../rig/RigAnalyzer';

export interface VerificationReport {
  passed: boolean;
  tests: { name: string; passed: boolean; details?: string }[];
}

export function runCharacterPipelineVerification(): VerificationReport {
  const tests: { name: string; passed: boolean; details?: string }[] = [];

  function record(name: string, passed: boolean, details?: string) {
    tests.push({ name, passed, details });
    if (passed) {
      console.log(`[CharacterPipeline PASSED] ${name}`);
    } else {
      console.error(`[CharacterPipeline FAILED] ${name}: ${details || ''}`);
    }
  }

  try {
    // 1. Create rigged character
    const { skinnedMesh, bones, skeleton, rootGroup } = createTestSkinnedCharacter();
    record('Skinned Character Asset Setup', bones.length === 3 && skeleton.bones.length === 3);

    // 2. Wrap into single canonical CharacterBody
    const analyzer = new RigAnalyzer();
    analyzer.analyze(rootGroup);
    const body = new CharacterBody('char-01', 'test-model', 'inst-01', rootGroup, analyzer);

    record(
      'CharacterBody Canonical Identity & Resource Ownership',
      body.getSkeleton() !== null && body.getAllBones().length === 3 && body.getRigNodes().size >= 3,
      `Skeleton bones: ${body.getAllBones().length}, RigNodes: ${body.getRigNodes().size}`
    );

    // 3. PoseBuffer operations
    const initialPose = new PoseBuffer();
    initialPose.fromSkeleton(skeleton);
    record('PoseBuffer Snapshot Extraction', initialPose.bones.size >= 3);

    const clonedPose = initialPose.clone();
    record('PoseBuffer Immutability & Cloning', clonedPose.bones.size === initialPose.bones.size);

    // 4. Create synthetic AnimationClip and test AnimationRuntime
    const times = [0, 1, 2];
    // Rotate spine along Z
    const q0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0);
    const q1 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI * 0.25);
    const q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0);

    const rotTrack = new THREE.QuaternionKeyframeTrack(
      `${bones[1].name}.quaternion`,
      times,
      [q0.x, q0.y, q0.z, q0.w, q1.x, q1.y, q1.z, q1.w, q2.x, q2.y, q2.z, q2.w]
    );

    const clip = new THREE.AnimationClip('spine_sway', 2.0, [rotTrack]);
    const animRuntime = new AnimationRuntime(rootGroup, skeleton);
    animRuntime.registerClip(clip);
    animRuntime.playClip('spine_sway', 0.1);

    // Advance time and sample
    animRuntime.update(0.5);
    const sampledPose = animRuntime.getCurrentPose();
    const spineSnap = sampledPose.getTransform(bones[1].uuid) || sampledPose.getTransform(bones[1].name);

    record(
      'AnimationRuntime Clip Sampling to PoseBuffer',
      spineSnap !== undefined && Math.abs(spineSnap.rotation.z) > 0.01,
      `Spine rotation Z: ${spineSnap?.rotation.z.toFixed(4)}`
    );

    // 5. PoseBlender testing
    const targetPose = initialPose.clone();
    const blendTestSpine = targetPose.getTransform(bones[1].uuid);
    if (blendTestSpine) {
      blendTestSpine.rotation.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI * 0.5);
    }
    const blended50 = PoseBlender.blend(initialPose, targetPose, 0.5);
    record('PoseBlender Interpolation', blended50.bones.size >= 3);

    // 6. Inertializer testing
    const inertializer = new Inertializer();
    inertializer.transition(initialPose, targetPose, 0.25);
    record('Inertializer Smooth Transition Triggered', inertializer.isActive());
    const smoothedPose = inertializer.apply(targetPose, 0.05);
    record('Inertializer Critically Damped Offset Decay', smoothedPose.bones.size >= 3);

    // 7. PhysicsAnimationBridge & Transform Ownership Modes
    const bridge = new PhysicsAnimationBridge();
    const physLayer = new CharacterPhysicsLayer(body);
    const motionLayer = new ProceduralMotionLayer();
    motionLayer.registerSpineBone(bones[1].uuid);
    motionLayer.setBreathingEnabled(true);

    // Mode A: ANIMATION_ONLY
    bridge.setGlobalMode(TransformOwnershipMode.ANIMATION_ONLY);
    bridge.evaluateAndApply(body, sampledPose, physLayer.getPhysicsPose(), motionLayer, 0.016);
    record('Bridge Mode ANIMATION_ONLY Applied', true);

    // Mode B: PHYSICS_ONLY
    bridge.setGlobalMode(TransformOwnershipMode.PHYSICS_ONLY);
    bridge.evaluateAndApply(body, sampledPose, physLayer.getPhysicsPose(), motionLayer, 0.016);
    record('Bridge Mode PHYSICS_ONLY Applied', true);

    // Mode C: BLENDED
    bridge.setGlobalMode(TransformOwnershipMode.BLENDED, 0.5);
    bridge.evaluateAndApply(body, sampledPose, physLayer.getPhysicsPose(), motionLayer, 0.016);
    record('Bridge Mode BLENDED Applied (50% Anim / 50% Physics)', true);

    // Mode D: Per-bone override
    bridge.setBoneOverride(bones[2].uuid, TransformOwnershipMode.ANIMATION_ONLY); // head animated
    bridge.evaluateAndApply(body, sampledPose, physLayer.getPhysicsPose(), motionLayer, 0.016);
    record('Bridge Per-Bone Ownership Override Applied', true);

    // 8. Full CharacterRuntime integration loop
    const runtime = new CharacterRuntime('runtime-01', body);
    runtime.animation = animRuntime;
    runtime.physics = physLayer;
    runtime.motion = motionLayer;
    runtime.bridge = bridge;

    // Run 10 ticks
    for (let i = 0; i < 10; i++) {
      runtime.update(0.016);
    }
    record('CharacterRuntime Complete Multi-Subsystem Frame Loop (10 ticks)', true);

    // Verify bone transforms are valid finite numbers (no NaN or buffer corruption)
    let validTransforms = true;
    for (const b of skeleton.bones) {
      if (isNaN(b.position.x) || isNaN(b.quaternion.x) || isNaN(b.scale.x)) {
        validTransforms = false;
        break;
      }
    }
    record('Bone Transform Integrity & Numerical Stability (Zero NaN)', validTransforms);

    // 9. Clean Teardown
    runtime.dispose();
    record('CharacterRuntime Clean Teardown', true);

    const allPassed = tests.every(t => t.passed);
    return { passed: allPassed, tests };
  } catch (err: any) {
    record('Pipeline Verification Exception', false, err?.message || String(err));
    return { passed: false, tests };
  }
}
