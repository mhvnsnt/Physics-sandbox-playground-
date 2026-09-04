import { PhysicalReactionSignal, ReactionType } from './PhysicalReactionSignal';
import { CharacterMotionInput } from './MotionInputCollector';

export class PhysicsReactionAnalyzer {
  private activeSignals: PhysicalReactionSignal[] = [];

  addSignal(signal: PhysicalReactionSignal) {
    this.activeSignals.push(signal);
  }

  update(deltaTime: number, input: CharacterMotionInput): void {
    // Decay signals
    this.activeSignals = this.activeSignals.filter(signal => {
      signal.duration -= deltaTime;
      return signal.duration > 0;
    });

    // Analyze signals and emit high-level states to input collector
    // For now, if we have a strong impulse to the upper body, we might lose balance
    let maxImpulse = 0;
    
    for (const signal of this.activeSignals) {
      if (signal.reactionType === ReactionType.IMPULSE) {
        maxImpulse = Math.max(maxImpulse, signal.magnitude);
      }
    }

    if (maxImpulse > 50) {
      input.balanceState = Math.min(1.0, input.balanceState + maxImpulse * 0.01);
    }
  }
}
