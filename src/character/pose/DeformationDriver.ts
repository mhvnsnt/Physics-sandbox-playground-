import * as THREE from 'three';

export interface DeformationSignal {
  contactPoint: THREE.Vector3;
  intensity: number;
}

export interface DeformationDriver {
  regionId: string;
  strength: number;
  falloff: number;

  update(signal: DeformationSignal): void;
  reset(): void;
}
