import * as THREE from 'three';

export interface ContactManifold {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  depth: number;
}

export interface CharacterMotionInput {
  desiredDirection: THREE.Vector3;
  desiredSpeed: number;
  desiredFacingDirection: THREE.Vector3;
  currentVelocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  isGrounded: boolean;
  groundNormal: THREE.Vector3;
  leftFootContact: boolean;
  rightFootContact: boolean;
  balanceState: number; // 0 = perfectly balanced, 1 = losing balance
  contactManifolds: ContactManifold[];
  externalForces: THREE.Vector3;
  lookTarget: THREE.Vector3 | null;
  currentAnimationState: string;
}

export class MotionInputCollector {
  private input: CharacterMotionInput;

  constructor() {
    this.input = {
      desiredDirection: new THREE.Vector3(),
      desiredSpeed: 0,
      desiredFacingDirection: new THREE.Vector3(0, 0, 1),
      currentVelocity: new THREE.Vector3(),
      angularVelocity: new THREE.Vector3(),
      isGrounded: false,
      groundNormal: new THREE.Vector3(0, 1, 0),
      leftFootContact: false,
      rightFootContact: false,
      balanceState: 0,
      contactManifolds: [],
      externalForces: new THREE.Vector3(),
      lookTarget: null,
      currentAnimationState: 'idle'
    };
  }

  // Getters/setters for various systems to feed data into the collector
  setDesiredMovement(direction: THREE.Vector3, speed: number) {
    this.input.desiredDirection.copy(direction).normalize();
    this.input.desiredSpeed = speed;
  }

  setDesiredFacingDirection(direction: THREE.Vector3) {
    this.input.desiredFacingDirection.copy(direction).normalize();
  }

  setCurrentVelocity(vel: THREE.Vector3) {
    this.input.currentVelocity.copy(vel);
  }

  setAngularVelocity(vel: THREE.Vector3) {
    this.input.angularVelocity.copy(vel);
  }

  setGroundState(isGrounded: boolean, normal: THREE.Vector3) {
    this.input.isGrounded = isGrounded;
    this.input.groundNormal.copy(normal).normalize();
  }

  setFootContact(left: boolean, right: boolean) {
    this.input.leftFootContact = left;
    this.input.rightFootContact = right;
  }

  setBalanceState(state: number) {
    this.input.balanceState = Math.max(0, Math.min(1, state));
  }

  addContactManifold(manifold: ContactManifold) {
    this.input.contactManifolds.push(manifold);
  }

  clearContactManifolds() {
    this.input.contactManifolds = [];
  }

  setExternalForces(force: THREE.Vector3) {
    this.input.externalForces.copy(force);
  }

  setLookTarget(target: THREE.Vector3 | null) {
    if (target) {
      if (!this.input.lookTarget) this.input.lookTarget = new THREE.Vector3();
      this.input.lookTarget.copy(target);
    } else {
      this.input.lookTarget = null;
    }
  }

  setAnimationState(state: string) {
    this.input.currentAnimationState = state;
  }

  collect(): CharacterMotionInput {
    // Return a shallow copy with cloned vectors to prevent external mutation
    return {
      desiredDirection: this.input.desiredDirection.clone(),
      desiredSpeed: this.input.desiredSpeed,
      desiredFacingDirection: this.input.desiredFacingDirection.clone(),
      currentVelocity: this.input.currentVelocity.clone(),
      angularVelocity: this.input.angularVelocity.clone(),
      isGrounded: this.input.isGrounded,
      groundNormal: this.input.groundNormal.clone(),
      leftFootContact: this.input.leftFootContact,
      rightFootContact: this.input.rightFootContact,
      balanceState: this.input.balanceState,
      contactManifolds: [...this.input.contactManifolds],
      externalForces: this.input.externalForces.clone(),
      lookTarget: this.input.lookTarget ? this.input.lookTarget.clone() : null,
      currentAnimationState: this.input.currentAnimationState
    };
  }
}
