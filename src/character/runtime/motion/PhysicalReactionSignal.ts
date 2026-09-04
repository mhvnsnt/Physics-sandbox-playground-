import * as THREE from 'three';

export enum ReactionType {
  IMPULSE = 'IMPULSE',
  SUSTAINED_CONTACT = 'SUSTAINED_CONTACT',
  CONSTRAINT = 'CONSTRAINT',
  LOSS_OF_BALANCE = 'LOSS_OF_BALANCE'
}

export interface PhysicalReactionSignal {
  semanticRegion: string;
  worldDirection: THREE.Vector3;
  magnitude: number;
  contactPoint: THREE.Vector3;
  duration: number;
  reactionType: ReactionType;
}
