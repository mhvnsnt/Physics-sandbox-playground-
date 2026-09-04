import * as THREE from 'three';

export interface PhysicsContact {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  force: number;
}

export interface PhysicsBodyOptions {
  type: 'dynamic' | 'kinematicPosition' | 'kinematicVelocity' | 'fixed';
  mass?: number;
  restitution?: number;
  friction?: number;
  shape: 'box' | 'sphere' | 'capsule' | 'hull' | 'trimesh';
  args: number[]; // size/radius depending on shape
  position?: THREE.Vector3;
  rotation?: THREE.Quaternion;
}

export interface PhysicsBackend {
  name: string;
  
  initialize(): Promise<void>;
  
  // Lifecycle
  step(dt: number): void;
  destroy(): void;

  // Body Management
  createBody(id: string, options: PhysicsBodyOptions): void;
  removeBody(id: string): void;
  
  // Kinematics & Transforms
  setBodyPosition(id: string, position: THREE.Vector3): void;
  setBodyRotation(id: string, rotation: THREE.Quaternion): void;
  getBodyPosition(id: string, out: THREE.Vector3): void;
  getBodyRotation(id: string, out: THREE.Quaternion): void;

  // Joints / Constraints
  createSphericalJoint(bodyA: string, bodyB: string, pivotA: THREE.Vector3, pivotB: THREE.Vector3): void;
  removeJoint(bodyA: string, bodyB: string): void;

  // Contacts
  onContact(callback: (bodyA: string, bodyB: string, contact: PhysicsContact) => void): void;
}
