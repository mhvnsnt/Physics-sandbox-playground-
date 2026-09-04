import * as THREE from 'three';

export interface DeformationSignal {
  type: 'mesh' | 'bone' | 'morph' | 'secondary';
  id: string; // ID of the target bone, morph, or mesh
  positionOffset?: THREE.Vector3;
  rotationOffset?: THREE.Quaternion;
  scaleOffset?: THREE.Vector3;
  weight?: number; // for morphs
}

export class DeformationOutput {
  public signals: DeformationSignal[] = [];

  clear() {
    this.signals = [];
  }

  addSignal(signal: DeformationSignal) {
    this.signals.push(signal);
  }

  merge(other: DeformationOutput) {
    this.signals.push(...other.signals);
  }
}
