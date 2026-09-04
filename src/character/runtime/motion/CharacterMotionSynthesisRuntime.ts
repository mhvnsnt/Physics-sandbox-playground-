import * as THREE from 'three';
import { ICharacterMotion, ICharacterBody, ICharacterRig, IPoseBuffer } from '../core/CharacterTypes';
import { MotionInputCollector, CharacterMotionInput } from './MotionInputCollector';
import { IProceduralController, PoseContribution, PoseBlendMode } from './ProceduralControllers';
import { PhysicsReactionAnalyzer } from './PhysicsReactionAnalyzer';
import { PhysicalReactionSignal } from './PhysicalReactionSignal';

export class CharacterMotionSynthesisRuntime implements ICharacterMotion {
  private body: ICharacterBody;
  private rig: ICharacterRig;
  
  public inputCollector: MotionInputCollector;
  public reactionAnalyzer: PhysicsReactionAnalyzer;
  private controllers: IProceduralController[] = [];
  
  // Accumulated final procedurally generated offsets/rotations per bone
  private proceduralOffsets: Map<string, THREE.Vector3> = new Map();
  private proceduralRotations: Map<string, THREE.Quaternion> = new Map();

  constructor(body: ICharacterBody, rig: ICharacterRig) {
    this.body = body;
    this.rig = rig;
    this.inputCollector = new MotionInputCollector();
    this.reactionAnalyzer = new PhysicsReactionAnalyzer();
  }

  addController(controller: IProceduralController) {
    this.controllers.push(controller);
    this.controllers.sort((a, b) => a.priority - b.priority);
  }

  removeController(controller: IProceduralController) {
    const index = this.controllers.indexOf(controller);
    if (index !== -1) {
      this.controllers.splice(index, 1);
    }
  }
  
  addReactionSignal(signal: PhysicalReactionSignal) {
    this.reactionAnalyzer.addSignal(signal);
  }

  // --- ICharacterMotion Implementation ---
  
  setBreathingEnabled(enabled: boolean): void {
     // Handled by adding/removing or enabling/disabling BreathingController
  }
  
  setLookAtTarget(target: THREE.Vector3 | null): void {
    this.inputCollector.setLookTarget(target);
  }

  getProceduralOffset(boneUuid: string): THREE.Vector3 | null {
    return this.proceduralOffsets.get(boneUuid) || null;
  }

  getProceduralRotation(boneUuid: string): THREE.Quaternion | null {
    return this.proceduralRotations.get(boneUuid) || null;
  }

  update(deltaTime: number): void {
    this.proceduralOffsets.clear();
    this.proceduralRotations.clear();
    
    // Pass the collector's current state to the analyzer to mutate if needed
    // The collector manages the source of truth for motion state, but analyzer can update balance/reactions
    this.reactionAnalyzer.update(deltaTime, this.inputCollector as any); // Type safe enough for internal mutation

    const input = this.inputCollector.collect();
    
    const allContributions: PoseContribution[] = [];
    
    // 1. Run all procedural controllers in priority order
    for (const controller of this.controllers) {
      const contributions = controller.update(deltaTime, input, this.body, this.rig, null as any);
      allContributions.push(...contributions);
    }

    // 2. Synthesize/compose contributions
    for (const contrib of allContributions) {
      if (contrib.position) {
        if (!this.proceduralOffsets.has(contrib.boneUuid)) {
          this.proceduralOffsets.set(contrib.boneUuid, new THREE.Vector3());
        }
        const currentPos = this.proceduralOffsets.get(contrib.boneUuid)!;
        
        if (contrib.blendMode === PoseBlendMode.ADDITIVE) {
           const scaledPos = contrib.position.clone().multiplyScalar(contrib.weight);
           currentPos.add(scaledPos);
        } else if (contrib.blendMode === PoseBlendMode.OVERRIDE) {
           currentPos.lerp(contrib.position, contrib.weight);
        }
      }
      
      if (contrib.rotation) {
        if (!this.proceduralRotations.has(contrib.boneUuid)) {
          this.proceduralRotations.set(contrib.boneUuid, new THREE.Quaternion());
        }
        const currentRot = this.proceduralRotations.get(contrib.boneUuid)!;
        
        if (contrib.blendMode === PoseBlendMode.ADDITIVE) {
           // For additive, we multiply the offset into the base relative rotation
           const targetRot = currentRot.clone().multiply(contrib.rotation);
           currentRot.slerp(targetRot, contrib.weight);
        } else if (contrib.blendMode === PoseBlendMode.OVERRIDE) {
           currentRot.slerp(contrib.rotation, contrib.weight);
        }
      }
    }
  }
}
