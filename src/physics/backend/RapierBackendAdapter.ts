import * as THREE from 'three';
import { PhysicsBackend, PhysicsBodyOptions, PhysicsContact } from './PhysicsBackend';
// In a fully abstracted system, we would import '@dimforge/rapier3d' here 
// and manage the world manually. For now, we are bridging the React wrapper.

export class RapierBackendAdapter implements PhysicsBackend {
  name = 'Rapier';

  async initialize(): Promise<void> {
    // Rapier is initialized via <Physics> in React currently
    return Promise.resolve();
  }

  step(dt: number): void {
    // Handled by @react-three/rapier's internal loop
  }

  destroy(): void {
    // Handled by React unmounting
  }

  createBody(id: string, options: PhysicsBodyOptions): void {
    throw new Error('Method not implemented for Rapier wrapper. Use <RigidBody>.');
  }

  removeBody(id: string): void {
    throw new Error('Method not implemented for Rapier wrapper.');
  }

  setBodyPosition(id: string, position: THREE.Vector3): void {
    throw new Error('Method not implemented for Rapier wrapper. Use ref.setTranslation().');
  }

  setBodyRotation(id: string, rotation: THREE.Quaternion): void {
    throw new Error('Method not implemented for Rapier wrapper.');
  }

  getBodyPosition(id: string, out: THREE.Vector3): void {
    throw new Error('Method not implemented for Rapier wrapper.');
  }

  getBodyRotation(id: string, out: THREE.Quaternion): void {
    throw new Error('Method not implemented for Rapier wrapper.');
  }

  createSphericalJoint(bodyA: string, bodyB: string, pivotA: THREE.Vector3, pivotB: THREE.Vector3): void {
    throw new Error('Method not implemented for Rapier wrapper. Use useSphericalJoint hook.');
  }

  removeJoint(bodyA: string, bodyB: string): void {
    throw new Error('Method not implemented for Rapier wrapper.');
  }

  onContact(callback: (bodyA: string, bodyB: string, contact: PhysicsContact) => void): void {
    throw new Error('Method not implemented for Rapier wrapper. Use onCollisionEnter prop.');
  }
}
