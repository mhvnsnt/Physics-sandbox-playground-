/**
 * Represents playback state of an individual animation track.
 */
export class AnimationState {
  public readonly clipName: string;
  public currentTime: number = 0;
  public duration: number = 0;
  public playbackRate: number = 1.0;
  public loop: boolean = true;
  public weight: number = 1.0;
  public targetWeight: number = 1.0;
  public fadeDuration: number = 0;
  public fadeElapsed: number = 0;
  public isPlaying: boolean = true;

  constructor(clipName: string, duration: number) {
    this.clipName = clipName;
    this.duration = duration;
  }

  update(deltaTime: number): void {
    if (!this.isPlaying) return;

    // Advance time
    this.currentTime += deltaTime * this.playbackRate;
    if (this.duration > 0) {
      if (this.loop) {
        this.currentTime = this.currentTime % this.duration;
        if (this.currentTime < 0) this.currentTime += this.duration;
      } else {
        if (this.currentTime >= this.duration) {
          this.currentTime = this.duration;
          this.isPlaying = false;
        }
      }
    }

    // Process weight fading
    if (this.fadeDuration > 0) {
      this.fadeElapsed += deltaTime;
      const progress = Math.min(1, this.fadeElapsed / this.fadeDuration);
      this.weight = this.weight + (this.targetWeight - this.weight) * progress;
      if (progress >= 1) {
        this.weight = this.targetWeight;
        this.fadeDuration = 0;
        if (this.weight <= 0) {
          this.isPlaying = false;
        }
      }
    }
  }

  fadeTo(targetWeight: number, durationSeconds: number): void {
    this.targetWeight = targetWeight;
    this.fadeDuration = Math.max(0.001, durationSeconds);
    this.fadeElapsed = 0;
    if (targetWeight > 0) {
      this.isPlaying = true;
    }
  }
}
