import React, { Suspense, useRef, Component, useState, useEffect } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { Physics, RigidBody, CapsuleCollider, useSphericalJoint, RapierRigidBody, interactionGroups } from '@react-three/rapier';
import { Environment, OrbitControls, Sky, useGLTF, useAnimations, TransformControls } from '@react-three/drei';
import { useSandboxStore, SpawnedModel } from '../store';
import { MaterialRenderer } from '../materials/rendering/MaterialRenderer';
import { Dummy, Projectiles, ParticleSystem, ObstacleCourse } from './SceneObjects';
import { CharacterRuntime, CharacterBody, AnimationRuntime, CharacterMotionSynthesisRuntime, BreathingController, BalanceController, LookAtController, GroundMotionController, TransformOwnershipMode } from '../character/runtime';
import * as THREE from 'three';
import { SkeletonUtils } from 'three-stdlib';
import { EffectComposer, DepthOfField } from '@react-three/postprocessing';
import { RigAnalyzer } from '../character/rig/RigAnalyzer';
import { PhysicsRigInstance } from '../physics/PhysicsRigGenerator';
import { DeformableRegion } from '../motion/DeformableRegion';
import { CharacterPoseResolver } from '../character/pose/CharacterPoseResolver';
import { DeformableAperture } from '../interaction/apertures/DeformableAperture';
import { InteractionTool } from '../interaction/tools/InteractionTool';
import { PhysicsBackendRunner } from '../physics/PhysicsBackendRunner';
import { PhysicsBenchmarkScene } from './PhysicsBenchmarkScene';
import { MeshSimulationBinding } from '../physics/simulation-mesh/MeshSimulationBinding';
import { SceneAuditRunner } from '../diagnostics/SceneAuditRunner';
import { BVHVisualizer } from '../physics/collision/bvh/BVHVisualizer';
import { SubsystemErrorBoundary } from './common/SubsystemErrorBoundary';
import { ColliderValidator, ApertureConfig } from '../physics/validation/ColliderValidator';
import FractureResults from '../labs/FractureResults';
import YukaDummyRig from '../labs/YukaDummyRig';
import NavMeshViz from '../labs/NavMeshViz';
import DriveTestRig from '../labs/DriveTestRig';

// --- (Rest of imports and top logic untouched) ---

function RagdollPhysicsSetup({ clonedScene, scale, position, offset }: { clonedScene: THREE.Object3D, scale: number, position: [number, number, number], offset: number }) {
  const torsoRef = useRef<RapierRigidBody>(null);
  const headRef = useRef<RapierRigidBody>(null);
  const armLRef = useRef<RapierRigidBody>(null);
  const armRRef = useRef<RapierRigidBody>(null);
  const legLRef = useRef<RapierRigidBody>(null);
  const legRRef = useRef<RapierRigidBody>(null);
  
  // Connect Torso to Head
  const headAnchor1 = React.useMemo(() => [0, 0.6 * scale, 0] as [number, number, number], [scale]);
  const headAnchor2 = React.useMemo(() => [0, -0.3 * scale, 0] as [number, number, number], [scale]);
  useSphericalJoint(torsoRef, headRef, [headAnchor1, headAnchor2]);
  
  // Torso to Arms
  const armLAnchor1 = React.useMemo(() => [-0.5 * scale, 0.4 * scale, 0] as [number, number, number], [scale]);
  const armLAnchor2 = React.useMemo(() => [0.3 * scale, 0, 0] as [number, number, number], [scale]);
  useSphericalJoint(torsoRef, armLRef, [armLAnchor1, armLAnchor2]);
  const armRAnchor1 = React.useMemo(() => [0.5 * scale, 0.4 * scale, 0] as [number, number, number], [scale]);
  const armRAnchor2 = React.useMemo(() => [-0.3 * scale, 0, 0] as [number, number, number], [scale]);
  useSphericalJoint(torsoRef, armRRef, [armRAnchor1, armRAnchor2]);
  
  // Torso to Legs
  const legLAnchor1 = React.useMemo(() => [-0.3 * scale, -0.6 * scale, 0] as [number, number, number], [scale]);
  const legLAnchor2 = React.useMemo(() => [0, 0.5 * scale, 0] as [number, number, number], [scale]);
  useSphericalJoint(torsoRef, legLRef, [legLAnchor1, legLAnchor2]);
  const legRAnchor1 = React.useMemo(() => [0.3 * scale, -0.6 * scale, 0] as [number, number, number], [scale]);
  const legRAnchor2 = React.useMemo(() => [0, 0.5 * scale, 0] as [number, number, number], [scale]);
  useSphericalJoint(torsoRef, legRRef, [legRAnchor1, legRAnchor2]);

  // Find corresponding bones
  const bones = useRef<{ torso?: THREE.Bone, head?: THREE.Bone, armL?: THREE.Bone, armR?: THREE.Bone, legL?: THREE.Bone, legR?: THREE.Bone }>({});
  
  React.useEffect(() => {
     clonedScene.traverse((child: any) => {
        if (child.isBone) {
           const n = child.name.toLowerCase();
           if (n.includes('spine') || n.includes('torso') || n.includes('chest')) bones.current.torso = child;
           else if (n.includes('head') || n.includes('neck')) bones.current.head = child;
           else if ((n.includes('arm') || n.includes('shoulder')) && (n.includes('l_') || n.includes('left'))) bones.current.armL = child;
           else if ((n.includes('arm') || n.includes('shoulder')) && (n.includes('r_') || n.includes('right'))) bones.current.armR = child;
           else if ((n.includes('leg') || n.includes('thigh')) && (n.includes('l_') || n.includes('left'))) bones.current.legL = child;
           else if ((n.includes('leg') || n.includes('thigh')) && (n.includes('r_') || n.includes('right'))) bones.current.legR = child;
        }
     });
  }, [clonedScene]);

  useFrame(() => {
     // Sync visual bone rotations/positions from rigidbodies...
     // Since driving a full armature purely from physics joints requires complex math,
     // we will simulate ragdoll by mapping the rigid body positions back to the bones,
     // or simply setting the root bone to the torso and applying rotations.
     if (torsoRef.current && bones.current.torso) {
         const tPos = torsoRef.current.translation();
         const tRot = torsoRef.current.rotation();
         // Basic sync: set the entire group to follow torso, and rotate limbs relative.
         clonedScene.position.set(tPos.x, tPos.y - (1 * scale) + offset, tPos.z);
         clonedScene.quaternion.set(tRot.x, tRot.y, tRot.z, tRot.w);
     }
  });

  return (
    <group position={position}>
       <RigidBody ref={torsoRef} type="dynamic" mass={3 * scale} collisionGroups={interactionGroups(1, [0])}>
         <CapsuleCollider args={[0.3 * scale, 0.3 * scale]} />
       </RigidBody>
       
       <RigidBody ref={headRef} type="dynamic" position={[0, 0.9 * scale, 0]} mass={1 * scale} collisionGroups={interactionGroups(1, [0])}>
         <CapsuleCollider args={[0.15 * scale, 0.15 * scale]} />
       </RigidBody>
       
       <RigidBody ref={armLRef} type="dynamic" position={[-0.8 * scale, 0.4 * scale, 0]} mass={1 * scale} collisionGroups={interactionGroups(1, [0])}>
         <CapsuleCollider args={[0.3 * scale, 0.1 * scale]} rotation={[0, 0, Math.PI/2]} />
       </RigidBody>
       
       <RigidBody ref={armRRef} type="dynamic" position={[0.8 * scale, 0.4 * scale, 0]} mass={1 * scale} collisionGroups={interactionGroups(1, [0])}>
         <CapsuleCollider args={[0.3 * scale, 0.1 * scale]} rotation={[0, 0, Math.PI/2]} />
       </RigidBody>

       <RigidBody ref={legLRef} type="dynamic" position={[-0.3 * scale, -1.1 * scale, 0]} mass={1.5 * scale} collisionGroups={interactionGroups(1, [0])}>
         <CapsuleCollider args={[0.5 * scale, 0.15 * scale]} />
       </RigidBody>
       
       <RigidBody ref={legRRef} type="dynamic" position={[0.3 * scale, -1.1 * scale, 0]} mass={1.5 * scale} collisionGroups={interactionGroups(1, [0])}>
         <CapsuleCollider args={[0.5 * scale, 0.15 * scale]} />
       </RigidBody>
    </group>
  );
}

class ModelErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: any, info: any) {
    if (error?.message?.includes('KHR_materials_pbrSpecularGlossiness')) {
       console.error("GLTF Error: Model uses unsupported KHR_materials_pbrSpecularGlossiness extension.", error);
    } else {
       console.error("Failed to load or render model", error, info);
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <mesh>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="red" wireframe />
        </mesh>
      );
    }
    return this.props.children;
  }
}

// Component to handle user uploaded GLB models
function InteractiveTools() {
  const spawnedTools = useSandboxStore((state) => state.spawnedTools);
  return (
    <group>
      {spawnedTools.map((tool) => (
        <InteractionTool
          key={tool.instanceId}
          id={tool.instanceId}
          position={tool.position}
          rotation={tool.rotation}
          length={tool.length}
          radius={tool.radius}
          segments={tool.segments}
          rigidity={tool.rigidity}
        />
      ))}
    </group>
  );
}

function UserModels() {
  const spawnedModels = useSandboxStore((state) => state.spawnedModels);
  return (
    <>
      {spawnedModels.map((model) => (
        <ModelErrorBoundary key={model.instanceId}>
          <Suspense fallback={null}>
            <UserGLB model={model} />
          </Suspense>
        </ModelErrorBoundary>
      ))}
    </>
  );
}

function UserGLB({ model }: { model: SpawnedModel }) {
  const { scene, animations } = useGLTF(model.url);
  const clonedScene = React.useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { actions, names } = useAnimations(animations, clonedScene);
  const rigidBodyRef = useRef<any>(null);
  const randDir = useRef(new THREE.Vector3((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 5));
  
  const mode = useSandboxStore((state) => state.mode);
  const transformMode = useSandboxStore((state) => state.transformMode);
  const selectedBoneUUID = useSandboxStore((state) => state.selectedBoneUUID);
  const setSelectedBoneUUID = useSandboxStore((state) => state.setSelectedBoneUUID);
  
  const camera = useThree((state) => state.camera);
  const [selectedBoneObj, setSelectedBoneObj] = useState<THREE.Object3D | null>(null);
  const characterRuntimeRef = useRef<CharacterRuntime | null>(null);
  
  useEffect(() => {
    let skeleton: THREE.Skeleton | null = null;
    clonedScene.traverse((c: any) => {
       if (c.isSkinnedMesh && c.skeleton) skeleton = c.skeleton;
    });
    if (!skeleton) return;
    const analyzer = new RigAnalyzer();
    analyzer.analyze(clonedScene);
    const body = new CharacterBody(model.instanceId, model.modelId, model.instanceId, clonedScene, analyzer);
    const runtime = new CharacterRuntime(model.instanceId, body);
    
    if (animations && animations.length > 0) {
      const animRuntime = new AnimationRuntime(clonedScene, skeleton);
      animations.forEach(clip => animRuntime.registerClip(clip));
      runtime.animation = animRuntime;
      animRuntime.playClip(animations[0].name);
    }
    
    const motionRuntime = new CharacterMotionSynthesisRuntime(body, analyzer);
    motionRuntime.addController(new BreathingController());
    motionRuntime.addController(new BalanceController());
    motionRuntime.addController(new LookAtController());
    motionRuntime.addController(new GroundMotionController());
    motionRuntime.inputCollector.setAnimationState(model.behavior || 'idle');
    motionRuntime.inputCollector.setGroundState(true, new THREE.Vector3(0, 1, 0));
    runtime.motion = motionRuntime;
    runtime.bridge.globalMode = TransformOwnershipMode.ANIMATION_ONLY;
    
    characterRuntimeRef.current = runtime;
    return () => {
      runtime.dispose();
      characterRuntimeRef.current = null;
    };
  }, [clonedScene, animations]);

  const allBones = React.useMemo(() => {
    const bones = [];
    clonedScene.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) bones.push(obj);
    });
    return bones;
  }, [clonedScene]);

  const rigAnalyzer = React.useMemo(() => {
    const analyzer = new RigAnalyzer();
    analyzer.analyze(clonedScene);
    return analyzer;
  }, [clonedScene]);

  // Secondary motion chains
  const secondaryMotionChains = React.useMemo(() => {
    const chains: { semantic: string, bones: THREE.Bone[] }[] = [];
    const processed = new Set<string>();
    
    // Simple extraction of chains based on semantic type
    for (const [uuid, node] of rigAnalyzer.nodes) {
      if (['tail', 'accessory', 'wing'].includes(node.semanticType) && !processed.has(uuid)) {
        // Collect chain
        const boneList: THREE.Bone[] = [];
        let curr: any = node;
        let obj = clonedScene.getObjectByProperty('uuid', curr.uuid) as THREE.Bone;
        if (obj) boneList.push(obj);
        processed.add(curr.uuid);
        
        while (curr && curr.children.length > 0) {
          const childNode = rigAnalyzer.nodes.get(curr.children[0]);
          if (childNode && childNode.semanticType === node.semanticType) {
            obj = clonedScene.getObjectByProperty('uuid', childNode.uuid) as THREE.Bone;
            if (obj) boneList.push(obj);
            processed.add(childNode.uuid);
            curr = childNode;
          } else {
            curr = null;
          }
        }
        chains.push({ semantic: node.semanticType, bones: boneList });
      }
    }
    return chains;
  }, [rigAnalyzer, clonedScene]);

  React.useEffect(() => {
     if (model.availableMorphs) return; // already extracted
     const morphs = new Set<string>();
     clonedScene.traverse((child: any) => {
        if (child.isMesh && child.morphTargetDictionary) {
           Object.keys(child.morphTargetDictionary).forEach(k => morphs.add(k));
        }
     });
     if (morphs.size > 0) {
        useSandboxStore.getState().updateSpawnedModelAvailableMorphs(model.instanceId, Array.from(morphs));
     }
  }, [clonedScene, model.instanceId, model.availableMorphs]);

  const initialRotations = useRef<Record<string, THREE.Euler>>({});
  const initialScales = useRef<Record<string, THREE.Vector3>>({});
  const initialPositions = useRef<Record<string, THREE.Vector3>>({});
  const targetRotations = useRef<Record<string, THREE.Euler>>({});
  const prevVelocity = useRef<THREE.Vector3>(new THREE.Vector3());
  const jiggleOffsets = useRef<Record<string, { x: number, z: number, vx: number, vz: number }>>({});
  const boneMap = useRef<Record<string, { type: string, isLeft: boolean }>>({});

  React.useEffect(() => {
    // Before processing, ensure objects in skinned mesh skeletons are flagged as isBone (Fix for some unusual GLTFs)
    clonedScene.traverse((child: any) => {
       if (child.isSkinnedMesh && child.skeleton) {
           child.skeleton.bones.forEach((b: any) => {
               if (b) b.isBone = true;
           });
       }
    });

    const discoveredBones = new Set<string>();
    clonedScene.traverse((child: any) => {
       if (child.isSkinnedMesh && child.skeleton && child.skeleton.bones) {
           child.skeleton.bones.forEach((b: any) => {
               b.isBone = true;
               discoveredBones.add(b.uuid);
           });
       }
    });

    clonedScene.traverse((child: any) => {
       if (child.isMesh) {
           child.castShadow = true;
           child.receiveShadow = true;
       }
    });

    if (!model.availableBones) {
         const bonesList: {uuid: string, name: string, parentUuid?: string | null}[] = [];
         clonedScene.traverse((child: any) => {
            const n = child.name.toLowerCase();
            
            // By default, if it's a Bone or part of a skeleton, it's a bone.
            let looksLikeBone = child.isBone || child.type === 'Bone' || discoveredBones.has(child.uuid);
            
            // If it's not explicitly a bone, but the user wants to manipulate it,
            // we will expose it if it's a Group or Object3D, or if it matches heuristics.
            // We'll exclude the absolute root scene to avoid clutter.
            if (!looksLikeBone && child.parent && child.parent.type !== 'Scene') {
                if (
                    n.includes('thigh') || n.includes('upleg') || n.includes('knee') || n.includes('calf') ||
                    n.includes('forearm') || n.includes('elbow') || n.includes('upperarm') || n.includes('shoulder') || 
                    n.includes('spine') || n.includes('torso') || n.includes('chest') || n.includes('pelvis') ||
                    n.includes('head') || n.includes('neck') || n.includes('hand') || n.includes('foot') || n.includes('toe') ||
                    n.includes('breast') || n.includes('boob') || n.includes('pect') ||
                    n.includes('glute') || n.includes('butt') || n.includes('bum') ||
                    n.includes('abdomen') || n.includes('stomach') || n.includes('belly') || n.includes('tail') || n.includes('ear') || n.includes('hair') ||
                    n.includes('root') || n.includes('hip')
                ) {
                    looksLikeBone = true;
                } else if (child.type === 'Object3D' || child.type === 'Group' || child.isMesh) {
                    // Expose all structural nodes so user can pose anything (like Prisma 3D or Blender)
                    looksLikeBone = true;
                }
            }

            if (looksLikeBone && !initialRotations.current[child.uuid]) {
                child.isBone = true;
                initialRotations.current[child.uuid] = child.rotation.clone();
                initialScales.current[child.uuid] = child.scale.clone();
                initialPositions.current[child.uuid] = child.position.clone();
                targetRotations.current[child.uuid] = child.rotation.clone();
                
                let type = 'Generic';
                if (n.includes('thigh') || n.includes('upleg') || n.includes('upperleg')) type = 'isThigh';
                else if (n.includes('knee') || n.includes('calf') || n.includes('lowerleg') || (n.includes('leg') && !n.includes('upleg') && !n.includes('upperleg'))) type = 'isKnee';
                else if (n.includes('forearm') || n.includes('elbow') || n.includes('lowerarm')) type = 'isForeArm';
                else if (n.includes('upperarm') || n.includes('shoulder') || (n.includes('arm') && !n.includes('forearm') && !n.includes('lowerarm'))) type = 'isUpperArm';
                else if (n.includes('chest') || n.includes('spine2') || n.includes('spine1')) type = 'isChest';
                else if ((n.includes('spine') || n.includes('torso')) && !n.includes('spine1') && !n.includes('spine2')) type = 'isSpine';
                else if (n.includes('abdomen') || n.includes('stomach') || n.includes('belly')) type = 'isStomach';
                else if (n.includes('hip') || n.includes('pelvis') || n.includes('root') || n.includes('spine0')) type = 'isHips';
                else if (n.includes('breast') || n.includes('boob') || n.includes('pect')) type = 'isBust';
                else if (n.includes('glute') || n.includes('butt') || n.includes('bum')) type = 'isGlute';
                else if (n.includes('head') || n.includes('neck')) type = 'isHead';
                else if (n.includes('hand') || n.includes('wrist') || n.includes('finger') || n.includes('thumb')) type = 'isHand';
                else if (n.includes('foot') || n.includes('toe') || n.includes('heel') || n.includes('ankle')) type = 'isFoot';
                
                const isLeft = n.includes('left') || n.includes('l_') || n.includes('_l') || n.endsWith('.l') || n.includes(' l ') || n.endsWith('_l');
                boneMap.current[child.uuid] = { type, isLeft };
            }
            if (child.isBone) {
                bonesList.push({ uuid: child.uuid, name: child.name, parentUuid: child.parent?.isBone ? child.parent.uuid : null });
            }
         });
         
         if (bonesList.length > 0) {
             setTimeout(() => {
                 useSandboxStore.getState().updateSpawnedModelAvailableBones(model.instanceId, bonesList);
             }, 0);
         }
     } else {
         clonedScene.traverse((child: any) => {
            const n = child.name.toLowerCase();
            
            // By default, if it's a Bone or part of a skeleton, it's a bone.
            let looksLikeBone = child.isBone || child.type === 'Bone' || discoveredBones.has(child.uuid);
            
            // If it's not explicitly a bone, but the user wants to manipulate it,
            // we will expose it if it's a Group or Object3D, or if it matches heuristics.
            // We'll exclude the absolute root scene to avoid clutter.
            if (!looksLikeBone && child.parent && child.parent.type !== 'Scene') {
                if (
                    n.includes('thigh') || n.includes('upleg') || n.includes('knee') || n.includes('calf') ||
                    n.includes('forearm') || n.includes('elbow') || n.includes('upperarm') || n.includes('shoulder') || 
                    n.includes('spine') || n.includes('torso') || n.includes('chest') || n.includes('pelvis') ||
                    n.includes('head') || n.includes('neck') || n.includes('hand') || n.includes('foot') || n.includes('toe') ||
                    n.includes('breast') || n.includes('boob') || n.includes('pect') ||
                    n.includes('glute') || n.includes('butt') || n.includes('bum') ||
                    n.includes('abdomen') || n.includes('stomach') || n.includes('belly') || n.includes('tail') || n.includes('ear') || n.includes('hair') ||
                    n.includes('root') || n.includes('hip')
                ) {
                    looksLikeBone = true;
                } else if (child.type === 'Object3D' || child.type === 'Group' || child.isMesh) {
                    // Expose all structural nodes so user can pose anything (like Prisma 3D or Blender)
                    looksLikeBone = true;
                }
            }

            if (looksLikeBone && !initialRotations.current[child.uuid]) {
                child.isBone = true;
                initialRotations.current[child.uuid] = child.rotation.clone();
                initialScales.current[child.uuid] = child.scale.clone();
                initialPositions.current[child.uuid] = child.position.clone();
                targetRotations.current[child.uuid] = child.rotation.clone();
                
                let type = 'Generic';
                if (n.includes('thigh') || n.includes('upleg') || n.includes('upperleg')) type = 'isThigh';
                else if (n.includes('knee') || n.includes('calf') || n.includes('lowerleg') || (n.includes('leg') && !n.includes('upleg') && !n.includes('upperleg'))) type = 'isKnee';
                else if (n.includes('forearm') || n.includes('elbow') || n.includes('lowerarm')) type = 'isForeArm';
                else if (n.includes('upperarm') || n.includes('shoulder') || (n.includes('arm') && !n.includes('forearm') && !n.includes('lowerarm'))) type = 'isUpperArm';
                else if (n.includes('chest') || n.includes('spine2') || n.includes('spine1')) type = 'isChest';
                else if ((n.includes('spine') || n.includes('torso')) && !n.includes('spine1') && !n.includes('spine2')) type = 'isSpine';
                else if (n.includes('abdomen') || n.includes('stomach') || n.includes('belly')) type = 'isStomach';
                else if (n.includes('hip') || n.includes('pelvis') || n.includes('root') || n.includes('spine0')) type = 'isHips';
                else if (n.includes('breast') || n.includes('boob') || n.includes('pect')) type = 'isBust';
                else if (n.includes('glute') || n.includes('butt') || n.includes('bum')) type = 'isGlute';
                else if (n.includes('head') || n.includes('neck')) type = 'isHead';
                else if (n.includes('hand') || n.includes('wrist') || n.includes('finger') || n.includes('thumb')) type = 'isHand';
                else if (n.includes('foot') || n.includes('toe') || n.includes('heel') || n.includes('ankle')) type = 'isFoot';
                
                const isLeft = n.includes('left') || n.includes('l_') || n.includes('_l') || n.endsWith('.l') || n.includes(' l ') || n.endsWith('_l');
                boneMap.current[child.uuid] = { type, isLeft };
            }
         });
     }

    // Provide a way to capture the current pose for this model if a bone is selected
    if (!(window as any)._poseCapturers) {
       (window as any)._poseCapturers = [];
    }
    const capturer = (selectedBoneUUID: string) => {
       let hasSelectedBone = false;
       clonedScene.traverse((child: any) => {
          if (child.uuid === selectedBoneUUID) hasSelectedBone = true;
       });
       
       if (hasSelectedBone) {
          const rotations: Record<string, [number, number, number]> = {};
          clonedScene.traverse((child: any) => {
             if (boneMap.current[child.uuid]) {
                rotations[child.name] = [child.rotation.x, child.rotation.y, child.rotation.z];
             }
          });
          return rotations;
       }
       return null;
    };
    (window as any)._poseCapturers.push(capturer);
    (window as any).captureCurrentPose = (selectedBoneUUID: string) => {
       for (const fn of (window as any)._poseCapturers) {
          const res = fn(selectedBoneUUID);
          if (res) return res;
       }
       return null;
    };

    return () => {
       (window as any)._poseCapturers = (window as any)._poseCapturers.filter((f: any) => f !== capturer);
    };
  }, [clonedScene]);

  const wasPlayingRef = useRef<boolean>(false);
  React.useEffect(() => {
    if (names.length > 0) {
      if (model.behavior !== 'idle' && model.isPlayingAnimation !== false && mode !== 'pose') {
        // Stop all then crossfade into the desired behavior
        names.forEach(n => actions[n]?.stop());
        const animName = names.find(n => n.toLowerCase().includes('walk') || n.toLowerCase().includes('run')) || names[0];
        actions[animName]?.reset().fadeIn(0.5).play();
        wasPlayingRef.current = true;
      } else if (model.behavior === 'idle' && model.isPlayingAnimation !== false && mode !== 'pose') {
        names.forEach(n => actions[n]?.stop());
        const animName = names.find(n => n.toLowerCase().includes('idle')) || names[0];
        actions[animName]?.reset().fadeIn(0.5).play();
        wasPlayingRef.current = true;
      } else {
        // Paused, posing, or not supposed to play
        if (wasPlayingRef.current) {
            // Snapshot the current rotations so it freezes seamlessly
            clonedScene.traverse((child: any) => {
                if (boneMap.current[child.uuid] && targetRotations.current[child.uuid]) {
                   targetRotations.current[child.uuid].copy(child.rotation);
                   if (baseRotations.current[child.uuid]) {
                      baseRotations.current[child.uuid].copy(child.rotation);
                   }
                }
            });
            wasPlayingRef.current = false;
        }
        names.forEach(n => actions[n]?.stop());
      }
    }
  }, [actions, names, model.behavior, model.isPlayingAnimation, mode, clonedScene]);
  
  React.useEffect(() => {
    if (selectedBoneUUID) {
       clonedScene.traverse((child) => {
          if (child.uuid === selectedBoneUUID) {
             setSelectedBoneObj(child);
          }
       });
    } else {
       setSelectedBoneObj(null);
    }
  }, [selectedBoneUUID, clonedScene]);

  useFrame((state, delta) => {
    const isDynamic = model.physicsMode === 'dynamic';
    const isRagdoll = model.physicsMode === 'ragdoll';
    
    if (characterRuntimeRef.current && mode !== 'pose') {
      (characterRuntimeRef.current.motion as CharacterMotionSynthesisRuntime).inputCollector.setAnimationState(model.behavior || 'idle');
      characterRuntimeRef.current.update(delta);
    }
    
    // Apply scale and jiggle
    const bustScale = model.boneScales?.bust || 1;
    const gluteScale = model.boneScales?.glute || 1;
    const bellyScale = model.boneScales?.belly || 1;
    const bustJig = model.boneScales?.bustJiggle ?? 1;
    const gluteJig = model.boneScales?.gluteJiggle ?? 1;
    const bellyJig = model.boneScales?.bellyJiggle ?? 1;
    
    const offsets = {
       bustX: model.boneOffsets?.bustX ?? 0, bustY: model.boneOffsets?.bustY ?? 0, bustZ: model.boneOffsets?.bustZ ?? 0,
       gluteX: model.boneOffsets?.gluteX ?? 0, gluteY: model.boneOffsets?.gluteY ?? 0, gluteZ: model.boneOffsets?.gluteZ ?? 0,
       bellyX: model.boneOffsets?.bellyX ?? 0, bellyY: model.boneOffsets?.bellyY ?? 0, bellyZ: model.boneOffsets?.bellyZ ?? 0,
    };
    
    const time = performance.now() * 0.001;
    const velocity = rigidBodyRef.current?.linvel() || { x: 0, y: 0, z: 0 };
    
    // Calculate acceleration for spring physics
    const accelX = velocity.x - prevVelocity.current.x;
    const accelY = velocity.y - prevVelocity.current.y;
    const accelZ = velocity.z - prevVelocity.current.z;
    prevVelocity.current.set(velocity.x, velocity.y, velocity.z);
    
    const speed = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z);
    
    // Base animation check
    const isPlaying = model.isPlayingAnimation !== false;
    const isPlayingBuiltinAnim = isPlaying && names.length > 0;
    // Base breathing/movement offset
    const baseSway = Math.min(speed, 5) * 0.05 + ((model.behavior !== 'idle' && isPlaying) ? 0.02 : 0.005);
    
    if (mode !== 'pose') {
       clonedScene.traverse((child: any) => {
          if (boneMap.current[child.uuid] && initialScales.current[child.uuid] && initialRotations.current[child.uuid]) {
             const boneInfo = boneMap.current[child.uuid];
             if (!boneInfo) return;
             
             const { type, isLeft } = boneInfo;
             const initScale = initialScales.current[child.uuid];
             const initPos = initialPositions.current[child.uuid];
             // If playing animation, falling back to initialRotations is safer for non-animated jiggle bones
             const initRot = baseRotations.current[child.uuid];
             
             if (!jiggleOffsets.current[child.uuid]) {
                 jiggleOffsets.current[child.uuid] = { x: 0, z: 0, vx: 0, vz: 0 };
             }
             const state = jiggleOffsets.current[child.uuid];
             
             if (type === 'isBust') {
                child.scale.set(initScale.x * bustScale, initScale.y * bustScale, initScale.z * bustScale);
                if (initPos) {
                   const sign = !isLeft ? -1 : 1; // Assuming right side is negative sign, left is positive
                   // Simple heuristic: Bust X separation is typically outward
                   child.position.set(initPos.x + (offsets.bustX * sign), initPos.y + offsets.bustY, initPos.z + offsets.bustZ);
                }
                
                // Spring physics update
                const targetX = -accelY * 0.1 * bustScale - accelZ * 0.05;
                const targetZ = accelX * 0.05;
                
                // Spring force
                state.vx += (targetX - state.x) * 0.2 - state.vx * 0.1;
                state.vz += (targetZ - state.z) * 0.2 - state.vz * 0.1;
                state.x += state.vx;
                state.z += state.vz;
                
                // Combine procedural sine + spring physics
                const totalX = initRot.x + (Math.sin(time * 10) * baseSway + state.x) * bustJig;
                const totalZ = initRot.z + (Math.cos(time * 8) * baseSway + state.z) * bustJig;
                
                child.rotation.x = totalX;
                child.rotation.z = totalZ;
             } else if (type === 'isGlute') {
                child.scale.set(initScale.x * gluteScale, initScale.y * gluteScale, initScale.z * gluteScale);
                if (initPos) {
                   const sign = !isLeft ? -1 : 1; 
                   child.position.set(initPos.x + (offsets.gluteX * sign), initPos.y + offsets.gluteY, initPos.z - offsets.gluteZ); // Z - because rear
                }
                
                const targetX = accelY * 0.1 * gluteScale + accelZ * 0.05;
                state.vx += (targetX - state.x) * 0.2 - state.vx * 0.1;
                state.x += state.vx;
                
                child.rotation.x = initRot.x + (-Math.sin(time * 12) * baseSway + state.x) * gluteJig;
             } else if (type === 'isStomach') {
                child.scale.set(initScale.x * bellyScale, initScale.y * bellyScale, initScale.z * bellyScale);
                if (initPos) {
                   child.position.set(initPos.x + offsets.bellyX, initPos.y + offsets.bellyY, initPos.z + offsets.bellyZ);
                }
                
                const targetX = -accelY * 0.05 * bellyScale - accelZ * 0.02;
                state.vx += (targetX - state.x) * 0.15 - state.vx * 0.15;
                state.x += state.vx;
                
                child.rotation.x = initRot.x + (Math.sin(time * 8) * baseSway + state.x) * bellyJig; } else { if (initScale) child.scale.copy(initScale); if (initPos) child.position.copy(initPos); const targetX = accelY * 0.02 + accelZ * 0.01; const targetZ = accelX * 0.01; state.vx += (targetX - state.x) * 0.3 - state.vx * 0.15; state.vz += (targetZ - state.z) * 0.3 - state.vz * 0.15; state.x += state.vx; state.z += state.vz; if (!isPlayingBuiltinAnim) { child.rotation.x = initRot.x + state.x; child.rotation.z = initRot.z + state.z; } }
          }
       });
    }

    // Apply morph targets
    if (model.morphs) {
       clonedScene.traverse((child: any) => {
          if (child.isMesh && child.morphTargetDictionary && child.morphTargetInfluences) {
             for (const [key, index] of Object.entries(child.morphTargetDictionary)) {
                if (model.morphs![key] !== undefined) {
                   child.morphTargetInfluences[index as number] = model.morphs![key];
                }
             }
          }
       });
    }

    // Apply custom bone manipulations from control panel
    if (model.customBoneManipulations && Object.keys(model.customBoneManipulations).length > 0) {
       clonedScene.traverse((child: any) => {
          if (child.isBone && model.customBoneManipulations![child.name]) {
             const custom = model.customBoneManipulations![child.name];
             if (custom.rotation) {
                child.rotation.set(custom.rotation[0], custom.rotation[1], custom.rotation[2]);
             }
             if (custom.scale) {
                child.scale.set(custom.scale[0], custom.scale[1], custom.scale[2]);
             }
             if (custom.position && initialPositions.current[child.uuid]) {
                const init = initialPositions.current[child.uuid];
                child.position.set(init.x + custom.position[0], init.y + custom.position[1], init.z + custom.position[2]);
             }
          }
       });
    }

    if (rigidBodyRef.current && isDynamic) {
      const currentPos = rigidBodyRef.current.translation();
      const currentVel = rigidBodyRef.current.linvel();
      
      if (model.behavior === 'wander') {
        if (Math.random() < 0.01) { 
          randDir.current.set((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3);
        }
        
        rigidBodyRef.current.setLinvel({ x: Number(randDir.current.x), y: Number(currentVel.y), z: Number(randDir.current.z) }, true);
        
        if (randDir.current.lengthSq() > 0.1) {
           const angle = Math.atan2(randDir.current.x, randDir.current.z);
           const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), angle);
           rigidBodyRef.current.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
        }
      } else if (model.behavior === 'flee') {
        let dir = new THREE.Vector3(currentPos.x - camera.position.x, 0, currentPos.z - camera.position.z);
        if (dir.lengthSq() < 0.01) {
             dir.set(1, 0, 0);
        }
        dir.normalize();
        const fleeSpeed = 8;
        
        rigidBodyRef.current.setLinvel({ x: Number(dir.x * fleeSpeed), y: Number(currentVel.y), z: Number(dir.z * fleeSpeed) }, true);
        
        const angle = Math.atan2(dir.x, dir.z);
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), angle);
        rigidBodyRef.current.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
      }
      
      if (currentPos.y < -10) {
         // Reset if they fall out of world
         rigidBodyRef.current.setTranslation({ x: 0, y: 10, z: 0 }, true);
         rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
      
      if (currentPos.x > 30 || currentPos.x < -30 || currentPos.z > 30 || currentPos.z < -30) {
         if (model.behavior === 'wander') {
            randDir.current.multiplyScalar(-1);
            rigidBodyRef.current.setTranslation({ x: Math.max(-29, Math.min(29, currentPos.x)), y: Number(currentPos.y), z: Math.max(-29, Math.min(29, currentPos.z)) }, true);
         }
      }
    }
  });

  const handlePointerDown = (e: any) => {
     if (mode === 'pose' && !isRagdoll) { // Ensure ragdoll interactions don't interfere
        const hitDebug = e.intersections.find((intersect: any) => intersect.object.userData?.isDebugMesh);
        if (hitDebug) {
           e.stopPropagation();
           setSelectedBoneUUID(hitDebug.object.parent.uuid);
        } else {
           const hitMesh = e.intersections.find((intersect: any) => intersect.object.isMesh);
           if (hitMesh) {
              e.stopPropagation();
              const obj = hitMesh.object;
              setSelectedBoneUUID(obj.uuid);
              if (!boneMap.current[obj.uuid]) {
                 boneMap.current[obj.uuid] = { type: '', isLeft: false };
                 if (!initialRotations.current[obj.uuid]) {
                    initialRotations.current[obj.uuid] = obj.rotation.clone();
                    initialScales.current[obj.uuid] = obj.scale.clone();
                    initialPositions.current[obj.uuid] = obj.position.clone();
                    targetRotations.current[obj.uuid] = obj.rotation.clone();
                    baseRotations.current[obj.uuid] = obj.rotation.clone();
                 }
              }
           }
        }
     }
  };
  
  const isRagdoll = model.physicsMode === 'ragdoll';
  const enabledRotations = isRagdoll ? [true, true, true] : [false, true, false];
  const scale = model.scale || 1;
  const savedPoses = useSandboxStore((state) => state.savedPoses);
  const baseRotations = useRef<Record<string, THREE.Euler>>({});
  const showDebugWeights = useSandboxStore((state) => state.showDebugWeights);
  const offsetRef = useRef<number>(0);
  const enableDeformableApertures = useSandboxStore((state) => state.enableDeformableApertures);
  const [apertureConfig, setApertureConfig] = useState<ApertureConfig | null>(null);

  // Aperture Lifecycle: bounds resolved -> validated -> finite check -> create config
  React.useEffect(() => {
    if (!enableDeformableApertures || !clonedScene) {
      setApertureConfig(null);
      return;
    }

    // 1. Ensure world transforms are resolved
    clonedScene.updateMatrixWorld(true);

    // 2. Compute bounding dimensions
    const bbox = new THREE.Box3().setFromObject(clonedScene);
    const size = new THREE.Vector3();
    bbox.getSize(size);

    const safeScale = Number.isFinite(scale) && scale > 1e-4 ? scale : 1;

    // 3. Finite and positive dimension check
    if (
      Number.isFinite(size.x) &&
      Number.isFinite(size.y) &&
      Number.isFinite(size.z) &&
      size.x > 1e-3 &&
      size.y > 1e-3 &&
      size.z > 1e-3
    ) {
      const rawPos: [number, number, number] = [
        0,
        Math.max(0.1, (model.yOffset || 0) + size.y * 0.5 * safeScale),
        Math.max(0.05, size.z * 0.25 * safeScale),
      ];
      const rest = Math.max(0.05, Math.min(0.5, size.x * 0.15 * safeScale));
      const max = Math.max(rest * 1.5, Math.min(1.2, size.x * 0.4 * safeScale));

      const validation = ColliderValidator.validateApertureConfig({
        id: `aperture-${model.instanceId}`,
        position: rawPos,
        rotation: [0, 0, 0],
        restRadius: rest,
        maxRadius: max,
        halfHeight: 0.08 * safeScale,
        elasticity: 50,
      });

      if (validation.valid) {
        setApertureConfig(validation.config);
      } else {
        console.warn(`[UserGLB:${model.instanceId}] Aperture validation rejected: ${validation.reason}`);
        setApertureConfig(null);
      }
    } else {
      setApertureConfig(null);
    }
  }, [clonedScene, scale, model.yOffset, model.instanceId, enableDeformableApertures]);

  React.useEffect(() => {
     // Compute ground offset, because not all models have origin at feet
     const bbox = new THREE.Box3().setFromObject(clonedScene);
     if (bbox.min.y < -0.1) {
         offsetRef.current = -bbox.min.y;
         clonedScene.position.y = offsetRef.current; // Adjust relative to group/rigidbody
     }
  }, [clonedScene, scale]);

  React.useEffect(() => {
     // Show interactive spheres on bones when in pose mode or debugging weights
     const shouldShow = showDebugWeights || mode === 'pose';
     clonedScene.traverse((child: any) => {
         if (child.isBone && boneMap.current[child.uuid]) {
            let debugMesh = child.children.find((c: any) => c.userData?.isDebugMesh);
            if (shouldShow && !debugMesh) {
                clonedScene.updateMatrixWorld(true);
                const isImportant = boneMap.current[child.uuid].type.includes('Bust') || boneMap.current[child.uuid].type.includes('Glute') || boneMap.current[child.uuid].type.includes('Stomach');
                const worldScale = new THREE.Vector3();
                child.getWorldScale(worldScale);
                
                const geom = new THREE.SphereGeometry(1, 8, 8);
                const mat = new THREE.MeshBasicMaterial({
                    color: isImportant ? 0xff0055 : 0x00aaff,
                    wireframe: true,
                    depthTest: true,
                    depthWrite: false,
                    transparent: true,
                    opacity: 0.8
                });
                debugMesh = new THREE.Mesh(geom, mat);
                
                const sx = Math.max(0.0001, Math.abs(worldScale.x));
                const sy = Math.max(0.0001, Math.abs(worldScale.y));
                const sz = Math.max(0.0001, Math.abs(worldScale.z));
                const radius = isImportant ? 0.08 : 0.04;
                debugMesh.scale.set(radius / sx, radius / sy, radius / sz);
                
                debugMesh.userData.isDebugMesh = true;
                debugMesh.userData.isImportant = isImportant;
                debugMesh.renderOrder = 999;
                
                // Allow interaction in pose mode
                debugMesh.raycast = THREE.Mesh.prototype.raycast;
                
                child.add(debugMesh);
            } else if (!shouldShow && debugMesh) {
                child.remove(debugMesh);
                debugMesh.geometry.dispose();
                debugMesh.material.dispose();
            }
            
            // Highlight selected bone
            if (shouldShow && debugMesh) {
                const isSelected = child.uuid === selectedBoneUUID;
                debugMesh.material.color.setHex(isSelected ? 0xffff00 : (debugMesh.userData.isImportant ? 0xff0055 : 0x00aaff));
                debugMesh.material.opacity = isSelected ? 1 : 0.8;
                
                // Maintain inverse scaling!
                const worldScale = new THREE.Vector3();
                child.getWorldScale(worldScale);
                const sx = Math.max(0.0001, Math.abs(worldScale.x));
                const sy = Math.max(0.0001, Math.abs(worldScale.y));
                const sz = Math.max(0.0001, Math.abs(worldScale.z));
                const radius = debugMesh.userData.isImportant ? 0.08 : 0.04;
                const multiplier = isSelected ? 1.5 : 1.0;
                debugMesh.scale.set((radius * multiplier) / sx, (radius * multiplier) / sy, (radius * multiplier) / sz);
            }
         }
     });
  }, [showDebugWeights, mode, clonedScene, scale, selectedBoneUUID]);

  React.useEffect(() => {
     // Clone initial to target rotations if not posing, or to pose
     if (model.appliedPoseId) {
        const pose = savedPoses.find(p => p.id === model.appliedPoseId);
        if (pose) {
           clonedScene.traverse((child: any) => {
              if (boneMap.current[child.uuid] && pose.rotations[child.name] && targetRotations.current[child.uuid]) {
                 targetRotations.current[child.uuid] = new THREE.Euler().fromArray(pose.rotations[child.name]);
              }
           });
        }
     } else {
        Object.keys(initialRotations.current).forEach(uuid => {
           const target = initialRotations.current[uuid].clone();
           const info = boneMap.current[uuid];
           if (info && info.type === 'isUpperArm') {
              // Get arms out of T-pose by resting them downward. Mixamo T-poses typically extend on X, so rotating Z drops them.
              target.z += info.isLeft ? 1.2 : -1.2;
           } else if (info && info.type === 'isForeArm') {
              // Slight relaxed bend for elbows
              target.z += info.isLeft ? 0.2 : -0.2;
           }
           targetRotations.current[uuid] = target;
        });
     }
  }, [model.appliedPoseId, savedPoses, clonedScene]);

  const skeletonHelper = React.useMemo(() => {
      if (!clonedScene) return null;
      const helper = new THREE.SkeletonHelper(clonedScene);
      if (helper.material instanceof THREE.LineBasicMaterial) {
          helper.material.depthTest = false;
          helper.material.depthWrite = false;
          helper.material.transparent = true;
          helper.material.opacity = 0.8;
          helper.material.color.setHex(0x00ff88);
          helper.material.linewidth = 2;
      }
      return helper;
  }, [clonedScene]);

  const safeScale = Number.isFinite(scale) && scale > 1e-4 ? scale : 1;

  // Wait until next tick if we just changed scale, to let collider update, or just use hull
  if (isRagdoll) {
      return (
          <>
            {/* 1. Canonical Render Model */}
            <primitive object={clonedScene} scale={scale} castShadow receiveShadow onPointerDown={handlePointerDown} />

            {/* 2. Character Runtime Pose Resolver */}
            <SubsystemErrorBoundary assetId={model.instanceId} subsystemName="CharacterPoseResolver">
              <CharacterPoseResolver bones={allBones} />
            </SubsystemErrorBoundary>

            {/* 3. Optional Ragdoll Physics */}
            <SubsystemErrorBoundary assetId={model.instanceId} subsystemName="RagdollPhysics">
              <PhysicsRigInstance nodes={rigAnalyzer.nodes} clonedScene={clonedScene} scale={scale} position={model.position} offset={offsetRef.current} />
            </SubsystemErrorBoundary>

            {/* 4. Optional Mesh Simulation */}
            <SubsystemErrorBoundary assetId={model.instanceId} subsystemName="MeshSimulation">
              <MeshSimulationBinding model={model} scene={clonedScene} scale={scale} />
            </SubsystemErrorBoundary>

            {/* 5. Optional Secondary Motion */}
            <SubsystemErrorBoundary assetId={model.instanceId} subsystemName="SecondaryMotion">
              {secondaryMotionChains.map((chain, idx) => (
                  <DeformableRegion key={`chain-${idx}`} bones={chain.bones} stiffness={100} damping={15} />
              ))}
            </SubsystemErrorBoundary>

            {/* 6. Optional Deformable Aperture (Isolated) */}
            {enableDeformableApertures && apertureConfig && (
              <group position={model.position}>
                <SubsystemErrorBoundary assetId={model.instanceId} subsystemName="DeformableAperture">
                  <DeformableAperture id={apertureConfig.id} config={apertureConfig} />
                </SubsystemErrorBoundary>
              </group>
            )}

            {selectedBoneObj && mode === 'pose' && (
               <TransformControls object={selectedBoneObj} mode={transformMode} size={0.5} />
            )}
            {skeletonHelper && mode === 'pose' && (
               <primitive object={skeletonHelper} />
            )}
          </>
      );
  }

  return (
    <>
      {/* 1. Optional Model Physics Representation with Canonical Mesh Fallback */}
      <SubsystemErrorBoundary 
        assetId={model.instanceId}
        subsystemName="ModelPhysics"
        fallback={
          <primitive 
            object={clonedScene} 
            position={ColliderValidator.validateVector3(model.position)} 
            scale={safeScale} 
            castShadow 
            receiveShadow 
            onPointerDown={handlePointerDown} 
          />
        }
      >
        <RigidBody 
          ref={rigidBodyRef} 
          position={ColliderValidator.validateVector3(model.position)} 
          type={(model.physicsMode === 'kinematicPosition' || mode === 'pose') ? 'kinematicPosition' : 'dynamic'}
          colliders={false}
          restitution={0.2} 
          friction={0.7} 
          mass={50}
          ccd={true}
          enabledRotations={enabledRotations as [boolean, boolean, boolean]}
        >
          <CapsuleCollider 
            args={ColliderValidator.toCapsuleColliderArgs(0.8, 0.3, safeScale)} 
            position={ColliderValidator.validateVector3([0, 1.1 * safeScale, 0])} 
          />
          {/* Canonical Render Mesh mounted inside RigidBody to track transform */}
          <primitive 
            object={clonedScene} 
            position={ColliderValidator.validateVector3([0, model.yOffset || 0, 0])} 
            scale={safeScale} 
            castShadow 
            receiveShadow 
            onPointerDown={handlePointerDown} 
          />
        </RigidBody>
      </SubsystemErrorBoundary>

      {/* 2. Character Runtime Pose Resolver */}
      <SubsystemErrorBoundary assetId={model.instanceId} subsystemName="CharacterPoseResolver">
        <CharacterPoseResolver bones={allBones} />
      </SubsystemErrorBoundary>

      {/* 3. Optional Mesh Simulation Binding */}
      <SubsystemErrorBoundary assetId={model.instanceId} subsystemName="MeshSimulation">
        <MeshSimulationBinding model={model} scene={clonedScene} scale={scale} />
      </SubsystemErrorBoundary>

      {/* 4. Optional Secondary Motion */}
      <SubsystemErrorBoundary assetId={model.instanceId} subsystemName="SecondaryMotion">
        {secondaryMotionChains.map((chain, idx) => (
            <DeformableRegion key={`chain-${idx}`} bones={chain.bones} stiffness={100} damping={15} />
        ))}
      </SubsystemErrorBoundary>

      {/* 5. Optional Deformable Aperture (Isolated from RigidBody context) */}
      {enableDeformableApertures && apertureConfig && (
        <group position={ColliderValidator.validateVector3(model.position)}>
          <SubsystemErrorBoundary assetId={model.instanceId} subsystemName="DeformableAperture">
            <DeformableAperture id={apertureConfig.id} config={apertureConfig} />
          </SubsystemErrorBoundary>
        </group>
      )}
      
      {selectedBoneObj && mode === 'pose' && (
         <TransformControls object={selectedBoneObj} mode={transformMode} size={0.5} />
      )}
      {skeletonHelper && mode === 'pose' && (
         <primitive object={skeletonHelper} />
      )}
    </>
  );
}

// Controller for interactions like throwing or grabbing
function InteractionController() {
  const { camera, pointer, raycaster, scene } = useThree();
  const mode = useSandboxStore((state) => state.mode);
  const physicsBackend = useSandboxStore((state) => state.physicsBackend);
  const projectileType = useSandboxStore((state) => state.projectileType);
  const projectileColor = useSandboxStore((state) => state.projectileColor);
  const projectileViscosity = useSandboxStore((state) => state.projectileViscosity);
  const projectileTransparency = useSandboxStore((state) => state.projectileTransparency);
  const addProjectile = useSandboxStore((state) => state.addProjectile);

  // Temporary vector for calculations
  const vec = new THREE.Vector3();

  const handlePointerDown = (e: any) => {
    // If interacting with UI or OrbitControls (we'll assume anything not left click over canvas is ignored)
    if (e.button !== 0) return;

    if (mode === 'throw') {
      // Calculate start position slightly in front of camera
      vec.set(0, 0, -2);
      vec.unproject(camera);
      const startPos: [number, number, number] = [vec.x, vec.y, vec.z];

      // Calculate velocity vector going into the scene from the camera
      const targetVec = new THREE.Vector3(pointer.x, pointer.y, 0.5).unproject(camera);
      const direction = targetVec.sub(camera.position).normalize();
      
      const speed = 25;
      const velocity: [number, number, number] = [
        direction.x * speed,
        direction.y * speed,
        direction.z * speed
      ];

      addProjectile({
        id: Math.random().toString(36).substring(7),
        position: startPos,
        velocity: velocity,
        type: projectileType,
        color: projectileColor,
        viscosity: projectileViscosity,
        opacity: projectileTransparency
      });
    }
  };

  return (
    <mesh visible={false} position={[0, 0, 0]} onPointerDown={handlePointerDown}>
      <sphereGeometry args={[1000]} />
      <meshBasicMaterial side={THREE.BackSide} />
    </mesh>
  );
}

export default function SandboxCanvas() {
  const gravity = useSandboxStore((state) => state.gravity);
  const mode = useSandboxStore((state) => state.mode);
  const physicsBackend = useSandboxStore((state) => state.physicsBackend);
  
  const dofEnabled = useSandboxStore((state) => state.dofEnabled);
  const dofFocus = useSandboxStore((state) => state.dofFocus);
  const dofAperture = useSandboxStore((state) => state.dofAperture);
  
  const ambientLight = useSandboxStore((state) => state.ambientLight);
  const dirLight = useSandboxStore((state) => state.dirLight);

  return (
    <div className={`w-full h-full bg-slate-900 ${mode === 'throw' ? 'cursor-crosshair' : 'cursor-default'}`}>
      <Canvas shadows={{ type: THREE.PCFShadowMap }} camera={{ position: [0, 5, 12], fov: 50 }}>
        <Suspense fallback={null}>
          <Sky sunPosition={[100, 20, 100]} />
          <Environment preset="park" />
          
          <ambientLight intensity={ambientLight} />
          <directionalLight castShadow position={[10, 20, 10]} intensity={dirLight} shadow-mapSize={[2048, 2048]} />

          <PhysicsBackendRunner />
          <Physics gravity={[0, gravity, 0]} paused={physicsBackend === 'jolt'}>
            {/* Ground */}
            <RigidBody position={[0, -0.5, 0]} type="fixed" colliders="cuboid" friction={1}>
              <mesh receiveShadow>
                <boxGeometry args={[100, 1, 100]} />
                <meshStandardMaterial color="#4ade80" />
              </mesh>
            </RigidBody>

            {/* Default interactable Dummy */}
            <Dummy />
            
            {/* Backend Neutral Benchmark Scene */}
            <PhysicsBenchmarkScene />
            
            {/* Motion Synthesis Obstacle Course */}
            <ObstacleCourse />
            
            {/* Any user uploaded models */}
            <UserModels />
            <InteractiveTools />

            {/* Dynamic projectiles thrown by user */}
            <Projectiles />
            <MaterialRenderer />
            <ParticleSystem />

            {/* OSS lab rigs that need the Rapier context */}
            <FractureResults />
            <DriveTestRig />
          </Physics>

          {/* OSS lab rigs (visual / self-driven) */}
          <YukaDummyRig />
          <NavMeshViz />

          <InteractionController />
          
          {/* Phase 1 & 7: In-canvas scene object audit runner */}
          <SceneAuditRunner />

          {/* Phase 5: Opt-in BVH Debug Visualizer */}
          <BVHVisualizer />
          
          {dofEnabled && (
            <EffectComposer>
              <DepthOfField focusDistance={dofFocus / 100} focalLength={0.02} bokehScale={2} />
            </EffectComposer>
          )}
          
          {/* Only enable orbit controls in grab/orbit mode to prevent conflicts with throwing */}
          <OrbitControls makeDefault maxPolarAngle={Math.PI / 2 - 0.05} enabled={mode === 'grab' || mode === 'pose'} minDistance={0.5} maxDistance={30} />
        </Suspense>
      </Canvas>
    </div>
  );
}
