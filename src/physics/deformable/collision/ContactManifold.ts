import * as THREE from 'three';

export interface ContactPoint {
  worldPosition: THREE.Vector3;
  worldNormal: THREE.Vector3; // Normal points from bodyB (rigid) to bodyA (deformable)
  penetrationDepth: number;
}

export class ContactManifold {
  public points: ContactPoint[] = [];

  // In a full system, you might track bodyA (Deformable) and bodyB (Rigid)
  constructor(
    public bodyAId: string,
    public bodyBId: string
  ) {}

  addContact(position: THREE.Vector3, normal: THREE.Vector3, depth: number) {
    this.points.push({
      worldPosition: position.clone(),
      worldNormal: normal.clone(),
      penetrationDepth: depth
    });
  }

  clear() {
    this.points = [];
  }
}
