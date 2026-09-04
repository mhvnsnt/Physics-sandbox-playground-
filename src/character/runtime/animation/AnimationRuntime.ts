import * as THREE from 'three';
import { ICharacterAnimation, IPoseBuffer } from '../core/CharacterTypes';
import { PoseBuffer } from './PoseBuffer';
import { AnimationClipAdapter } from './AnimationClipAdapter';
import { PoseBlender } from './PoseBlender';
import { Inertializer } from './Inertializer';
import { AnimationState } from './AnimationState';

/**
 * High-performance, engine-neutral animation subsystem.
 *
 * Exposes current pose as pure data (PoseBuffer) for physics and deformation layers.
 */
export class AnimationRuntime implements ICharacterAnimation {
  private rootObject: THREE.Object3D;
  private skeleton: THREE.Skeleton | null;

  private clips: Map<string, THREE.AnimationClip> = new Map();
  private adapters: Map<string, AnimationClipAdapter> = new Map();
  private states: Map<string, AnimationState> = new Map();

  private currentPose: PoseBuffer = new PoseBuffer();
  private restPose: PoseBuffer = new PoseBuffer();
  private inertializer: Inertializer = new Inertializer();

  constructor(rootObject: THREE.Object3D, skeleton?: THREE.Skeleton | null) {
    this.rootObject = rootObject;
    this.skeleton = skeleton || null;

    if (this.skeleton) {
      this.restPose.fromSkeleton(this.skeleton);
      this.currentPose.fromSkeleton(this.skeleton);
    }
  }

  /**
   * Registers a GLTF AnimationClip for playback.
   */
  registerClip(clip: THREE.AnimationClip): void {
    this.clips.set(clip.name, clip);
    const adapter = new AnimationClipAdapter(clip, this.rootObject, this.skeleton || undefined);
    this.adapters.set(clip.name, adapter);
    const state = new AnimationState(clip.name, clip.duration);
    state.isPlaying = false;
    state.weight = 0;
    this.states.set(clip.name, state);
  }

  getAvailableClips(): string[] {
    return Array.from(this.clips.keys());
  }

  /**
   * Starts playback of a named clip, triggering an inertialized transition if changing base clip.
   */
  playClip(clipName: string, fadeDuration: number = 0.2): void {
    const state = this.states.get(clipName);
    const adapter = this.adapters.get(clipName);
    if (!state || !adapter) {
      console.warn(`[AnimationRuntime] Clip "${clipName}" not registered.`);
      return;
    }

    // Sample the incoming pose at current time for inertial transition
    const incomingPose = adapter.samplePose(state.currentTime);
    if (this.currentPose.bones.size > 0 && fadeDuration > 0) {
      this.inertializer.transition(this.currentPose, incomingPose, fadeDuration);
    }

    state.isPlaying = true;
    state.fadeTo(1.0, fadeDuration);

    // Fade out other non-looping or conflicting clips if desired
    for (const [name, otherState] of this.states.entries()) {
      if (name !== clipName && otherState.isPlaying) {
        otherState.fadeTo(0.0, fadeDuration);
      }
    }
  }

  stopClip(clipName: string, fadeDuration: number = 0.2): void {
    const state = this.states.get(clipName);
    if (state) {
      state.fadeTo(0.0, fadeDuration);
    }
  }

  setClipWeight(clipName: string, weight: number): void {
    const state = this.states.get(clipName);
    if (state) {
      state.weight = Math.max(0, Math.min(1, weight));
      if (state.weight > 0) state.isPlaying = true;
    }
  }

  getCurrentPose(): IPoseBuffer {
    return this.currentPose;
  }

  /**
   * Advances active animation tracks, samples keyframes, blends clips, and applies inertialization.
   */
  update(deltaTime: number): void {
    const activeStates: { state: AnimationState; adapter: AnimationClipAdapter }[] = [];

    for (const [name, state] of this.states.entries()) {
      if (state.isPlaying) {
        state.update(deltaTime);
        if (state.weight > 0) {
          const adapter = this.adapters.get(name);
          if (adapter) {
            activeStates.push({ state, adapter });
          }
        }
      }
    }

    if (activeStates.length === 0) {
      // Return rest pose or retain current pose
      if (this.inertializer.isActive()) {
        this.currentPose = this.inertializer.apply(this.currentPose, deltaTime);
      }
      return;
    }

    // Sort by weight or stack
    let accumulatedPose: PoseBuffer | null = null;
    let accumulatedWeight = 0;

    for (let i = 0; i < activeStates.length; i++) {
      const { state, adapter } = activeStates[i];
      const sampled = adapter.samplePose(state.currentTime);

      if (accumulatedPose === null) {
        accumulatedPose = sampled;
        accumulatedWeight = state.weight;
      } else {
        const totalWeight = accumulatedWeight + state.weight;
        const blendFactor = totalWeight > 0 ? state.weight / totalWeight : 0;
        accumulatedPose = PoseBlender.blend(accumulatedPose, sampled, blendFactor);
        accumulatedWeight = Math.min(1.0, totalWeight);
      }
    }

    if (accumulatedPose) {
      if (this.inertializer.isActive()) {
        this.currentPose = this.inertializer.apply(accumulatedPose, deltaTime);
      } else {
        this.currentPose = accumulatedPose;
      }
    }
  }

  dispose(): void {
    for (const adapter of this.adapters.values()) {
      adapter.dispose();
    }
    this.adapters.clear();
    this.clips.clear();
    this.states.clear();
  }
}
