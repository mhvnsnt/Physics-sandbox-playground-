import * as THREE from 'three';
import {
  ICharacterBody,
  ICharacterRig,
  ICharacterAnimation,
  ICharacterMotion,
  ICharacterPerception,
  ICharacterExpression,
  ICharacterPhysics,
  ICharacterBehavior
} from './CharacterTypes';
import { PhysicsAnimationBridge } from '../bridge/PhysicsAnimationBridge';

/**
 * CharacterRuntime: The engine-neutral orchestrator of a character instance.
 *
 * Coordinates execution across the lifecycle in strict transform order:
 * Behavior -> Perception -> Animation -> Motion (Procedural) -> Physics -> Bridge (Ownership Resolve) -> Secondary Deformation.
 */
export class CharacterRuntime {
  public readonly id: string;
  public body: ICharacterBody;
  public rig?: ICharacterRig;
  public animation?: ICharacterAnimation;
  public motion?: ICharacterMotion;
  public perception?: ICharacterPerception;
  public expression?: ICharacterExpression;
  public physics?: ICharacterPhysics;
  public behavior?: ICharacterBehavior;
  public bridge: PhysicsAnimationBridge;

  private isRunning: boolean = true;

  constructor(id: string, body: ICharacterBody) {
    this.id = id;
    this.body = body;
    this.bridge = new PhysicsAnimationBridge();
  }

  /**
   * Ticks the character runtime subsystems in strict data-flow order.
   */
  update(deltaTime: number): void {
    if (!this.isRunning || deltaTime <= 0) return;

    // 1. Behavior: Intent / Goal resolution
    if (this.behavior) {
      this.behavior.tick(deltaTime);
    }

    // 2. Perception: Focus target / attention updates
    if (this.perception) {
      this.perception.update(deltaTime);
    }

    // 3. Animation: Samples clips, blends poses into Animation PoseBuffer
    if (this.animation) {
      this.animation.update(deltaTime);
    }

    // 4. Motion: Procedural layers (breathing, spine sway, look-at offsets)
    if (this.motion) {
      this.motion.update(deltaTime);
    }

    // 5. Expression: Facial morph targets & ARKit-52 weights
    if (this.expression) {
      this.expression.update(deltaTime);
    }

    // 6. Physics: Ragdoll / rigid body solver updates
    if (this.physics) {
      this.physics.update(deltaTime);
    }

    // 7. PhysicsAnimationBridge: Decides transform ownership (Animation vs Physics vs Procedural)
    // and writes to final Skeleton bones ONCE per frame.
    const animPose = this.animation ? this.animation.getCurrentPose() : null;
    const physPose = this.physics ? this.physics.getPhysicsPose() : null;

    this.bridge.evaluateAndApply(
      this.body,
      animPose,
      physPose,
      this.motion,
      deltaTime
    );

    // 8. Secondary Deformations: XPBD solver deformation on bound meshes
    const assetRuntime = this.body.getAssetRuntime();
    if (assetRuntime?.deformableBody && assetRuntime?.deformationMapping) {
      assetRuntime.deformationMapping.applyDeformation(assetRuntime.deformableBody.mesh, 1.0);
    }
  }

  /**
   * Pauses character updates.
   */
  pause(): void {
    this.isRunning = false;
  }

  /**
   * Resumes character updates.
   */
  resume(): void {
    this.isRunning = true;
  }

  /**
   * Disposes this character and all its subsystems cleanly.
   */
  dispose(): void {
    this.isRunning = false;
    this.body.dispose();
  }
}
