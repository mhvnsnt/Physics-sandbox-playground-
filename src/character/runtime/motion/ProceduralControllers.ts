import * as THREE from 'three';
import { CharacterMotionInput } from './MotionInputCollector';
import { ICharacterBody, IPoseBuffer, ICharacterRig } from '../core/CharacterTypes';

export enum PoseBlendMode {
  OVERRIDE = 'OVERRIDE',
  ADDITIVE = 'ADDITIVE',
  MULTIPLY = 'MULTIPLY' // Primarily for scale/weighting
}

export interface PoseContribution {
  boneUuid: string;
  position?: THREE.Vector3;
  rotation?: THREE.Quaternion;
  scale?: THREE.Vector3;
  weight: number;
  blendMode: PoseBlendMode;
  priority: number;
}

export interface IProceduralController {
  readonly priority: number;
  update(
    deltaTime: number,
    input: CharacterMotionInput,
    body: ICharacterBody,
    rig: ICharacterRig,
    currentPose: IPoseBuffer
  ): PoseContribution[];
}

export class BreathingController implements IProceduralController {
  public priority = 70; // High number = lower priority (runs later)
  
  private phase = 0;
  private speed = 1.5;
  private intensity = 0.03;
  
  update(deltaTime: number, input: CharacterMotionInput, body: ICharacterBody, rig: ICharacterRig, currentPose: IPoseBuffer): PoseContribution[] {
    const contributions: PoseContribution[] = [];
    
    this.phase += deltaTime * this.speed;
    const breathVal = Math.sin(this.phase);
    
    const offset = new THREE.Vector3(0, breathVal * this.intensity * 0.5, breathVal * this.intensity);
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), breathVal * 0.015);

    // Apply to spine bones
    const spineNodes = rig.getNodesBySemantic('spine');
    for (const node of spineNodes) {
      contributions.push({
        boneUuid: node.uuid,
        position: offset.clone(),
        rotation: rotation.clone(),
        weight: 1.0,
        blendMode: PoseBlendMode.ADDITIVE,
        priority: this.priority
      });
    }
    
    return contributions;
  }
}

export class LookAtController implements IProceduralController {
  public priority = 60;
  
  update(deltaTime: number, input: CharacterMotionInput, body: ICharacterBody, rig: ICharacterRig, currentPose: IPoseBuffer): PoseContribution[] {
    const contributions: PoseContribution[] = [];
    
    if (input.lookTarget) {
      const headNodes = rig.getNodesBySemantic('head');
      if (headNodes.length > 0) {
        const headBone = headNodes[0];
        
        // Very basic look-at calculation for now
        const lookRot = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          Math.atan2(input.lookTarget.x, input.lookTarget.z) * 0.25
        );
        
        contributions.push({
          boneUuid: headBone.uuid,
          rotation: lookRot,
          weight: 1.0,
          blendMode: PoseBlendMode.ADDITIVE,
          priority: this.priority
        });
      }
    }
    
    return contributions;
  }
}

export class BalanceController implements IProceduralController {
  public priority = 30; // High priority (runs early)
  
  update(deltaTime: number, input: CharacterMotionInput, body: ICharacterBody, rig: ICharacterRig, currentPose: IPoseBuffer): PoseContribution[] {
    const contributions: PoseContribution[] = [];
    
    // Subtle weight shift if we are idle and grounded
    if (input.currentAnimationState === 'idle' && input.isGrounded) {
      const time = performance.now() * 0.001;
      const swayX = Math.sin(time * 0.5) * 0.02;
      const swayZ = Math.cos(time * 0.3) * 0.01;
      
      const hipsNodes = rig.getNodesBySemantic('hips');
      for (const node of hipsNodes) {
        contributions.push({
          boneUuid: node.uuid,
          position: new THREE.Vector3(swayX, 0, swayZ),
          weight: 1.0,
          blendMode: PoseBlendMode.ADDITIVE,
          priority: this.priority
        });
      }
    }
    
    return contributions;
  }
}

export class GroundMotionController implements IProceduralController {
  public priority = 20; 
  
  update(deltaTime: number, input: CharacterMotionInput, body: ICharacterBody, rig: ICharacterRig, currentPose: IPoseBuffer): PoseContribution[] {
    const contributions: PoseContribution[] = [];
    // Adjust root/hips based on ground normal
    if (input.isGrounded && input.groundNormal.y < 0.99) {
       // On an incline, rotate the hips to match the ground slightly
       const hipsNodes = rig.getNodesBySemantic('hips');
       if (hipsNodes.length > 0) {
         const axis = new THREE.Vector3(0, 1, 0).cross(input.groundNormal).normalize();
         const angle = Math.acos(Math.max(-1, Math.min(1, input.groundNormal.y)));
         
         const rot = new THREE.Quaternion().setFromAxisAngle(axis, angle * 0.5); // 50% matching
         
         contributions.push({
            boneUuid: hipsNodes[0].uuid,
            rotation: rot,
            weight: 1.0,
            blendMode: PoseBlendMode.ADDITIVE,
            priority: this.priority
         });
       }
    }
    return contributions;
  }
}
