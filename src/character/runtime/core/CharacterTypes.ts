import * as THREE from 'three';
import { AssetRuntime } from '../../../physics/runtime/AssetRuntimeRegistry';
import { RigNode } from '../../rig/RigAnalyzer';

/**
 * Single-bone transform snapshot in local/parent space.
 */
export interface BoneTransformSnapshot {
  boneName: string;
  boneUuid: string;
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
  scale: THREE.Vector3;
}

/**
 * Engine-neutral pose buffer representing an instantaneous snapshot of character joint poses.
 */
export interface IPoseBuffer {
  bones: Map<string, BoneTransformSnapshot>;
  timestamp: number;
  clone(): IPoseBuffer;
  copy(other: IPoseBuffer): void;
  getTransform(nameOrUuid: string): BoneTransformSnapshot | undefined;
  setTransform(nameOrUuid: string, snapshot: BoneTransformSnapshot): void;
  lerp(target: IPoseBuffer, alpha: number): IPoseBuffer;
  reset(): void;
}

/**
 * Engine-neutral interface for CharacterBody (canonical identity owner).
 */
export interface ICharacterBody {
  readonly id: string;
  readonly modelId: string;
  readonly instanceId: string;
  readonly rootObject: THREE.Object3D;
  getSkeleton(): THREE.Skeleton | null;
  getBone(nameOrUuid: string): THREE.Bone | null;
  getRigNodes(): Map<string, RigNode>;
  getAssetRuntime(): AssetRuntime | null;
  setAssetRuntime(runtime: AssetRuntime): void;
  dispose(): void;
}

/**
 * Engine-neutral interface for CharacterRig.
 */
export interface ICharacterRig {
  readonly nodes: Map<string, RigNode>;
  analyze(root: THREE.Object3D): void;
  findNodeBySemantic(semanticType: string, isLeft?: boolean): RigNode | undefined;
  getNodesBySemantic(semanticType: string): RigNode[];
}

/**
 * Engine-neutral interface for CharacterAnimation.
 */
export interface ICharacterAnimation {
  getCurrentPose(): IPoseBuffer;
  playClip(clipName: string, fadeDuration?: number): void;
  stopClip(clipName: string, fadeDuration?: number): void;
  setClipWeight(clipName: string, weight: number): void;
  getAvailableClips(): string[];
  update(deltaTime: number): void;
}

/**
 * Engine-neutral interface for CharacterMotion (procedural layers: breathing, look-at, procedural spine sway).
 */
export interface ICharacterMotion {
  getProceduralOffset(boneUuid: string): THREE.Vector3 | null;
  getProceduralRotation(boneUuid: string): THREE.Quaternion | null;
  setLookAtTarget(target: THREE.Vector3 | null): void;
  setBreathingEnabled(enabled: boolean): void;
  update(deltaTime: number): void;
}

/**
 * Engine-neutral interface for CharacterPerception.
 */
export interface ICharacterPerception {
  attentionTarget: THREE.Vector3 | null;
  setAttentionTarget(target: THREE.Vector3 | null): void;
  update(deltaTime: number): void;
}

/**
 * Engine-neutral interface for CharacterExpression (FACS / ARKit-52 morph targets).
 */
export interface ICharacterExpression {
  getChannelWeight(channel: string): number;
  setChannelWeight(channel: string, weight: number): void;
  resetAll(): void;
  update(deltaTime: number): void;
}

/**
 * Engine-neutral interface for CharacterPhysics.
 */
export interface ICharacterPhysics {
  getPhysicsPose(): IPoseBuffer | null;
  applyImpulse(boneUuid: string, impulse: THREE.Vector3): void;
  setGravity(gravity: THREE.Vector3): void;
  update(deltaTime: number): void;
}

/**
 * Engine-neutral interface for CharacterBehavior.
 */
export interface ICharacterBehavior {
  readonly currentAction: string;
  tick(deltaTime: number): void;
}

/**
 * Operational mode for the PhysicsAnimationBridge.
 */
export enum TransformOwnershipMode {
  ANIMATION_ONLY = 'ANIMATION_ONLY',
  PHYSICS_ONLY = 'PHYSICS_ONLY',
  ANIMATION_DRIVEN_PHYSICS = 'ANIMATION_DRIVEN_PHYSICS',
  PHYSICS_DRIVEN_ANIMATION = 'PHYSICS_DRIVEN_ANIMATION',
  BLENDED = 'BLENDED'
}
