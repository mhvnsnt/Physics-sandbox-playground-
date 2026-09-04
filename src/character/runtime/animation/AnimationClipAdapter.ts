import * as THREE from 'three';
import { PoseBuffer } from './PoseBuffer';

/**
 * Adapter that samples a THREE.AnimationClip at time t and outputs a PoseBuffer.
 */
export class AnimationClipAdapter {
  public readonly clip: THREE.AnimationClip;
  private mixer: THREE.AnimationMixer;
  private action: THREE.AnimationAction;
  private sampleBuffer: PoseBuffer = new PoseBuffer();
  private rootObject: THREE.Object3D;
  private skeleton: THREE.Skeleton | null = null;

  constructor(clip: THREE.AnimationClip, rootObject: THREE.Object3D, skeleton?: THREE.Skeleton) {
    this.clip = clip;
    this.rootObject = rootObject;
    this.skeleton = skeleton || null;

    this.mixer = new THREE.AnimationMixer(this.rootObject);
    this.action = this.mixer.clipAction(this.clip);
    this.action.play();
  }

  /**
   * Samples the clip at a specific time in seconds, returning an engine-neutral PoseBuffer snapshot.
   */
  samplePose(timeInSeconds: number): PoseBuffer {
    const wrappedTime = this.clip.duration > 0 ? (timeInSeconds % this.clip.duration) : 0;
    this.mixer.setTime(wrappedTime);
    this.rootObject.updateMatrixWorld(true);

    if (this.skeleton) {
      this.sampleBuffer.fromSkeleton(this.skeleton);
    } else {
      // Fallback: discover any bones in the rootObject
      this.sampleBuffer.bones.clear();
      this.rootObject.traverse((obj) => {
        if ((obj as any).isBone || obj instanceof THREE.Bone) {
          const b = obj as THREE.Bone;
          const snap = {
            boneName: b.name || '',
            boneUuid: b.uuid,
            position: b.position.clone(),
            rotation: b.quaternion.clone(),
            scale: b.scale.clone()
          };
          this.sampleBuffer.setTransform(b.uuid, snap);
          if (b.name) {
            this.sampleBuffer.setTransform(b.name, snap);
          }
        }
      });
    }

    return this.sampleBuffer.clone();
  }

  dispose(): void {
    this.action.stop();
    this.mixer.stopAllAction();
    this.mixer.uncacheClip(this.clip);
  }
}
