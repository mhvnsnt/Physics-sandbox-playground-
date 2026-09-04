import { PhysicsBackend, PhysicsBodyOptions, PhysicsContact } from './PhysicsBackend';
import { RapierBackendAdapter } from './RapierBackendAdapter';
import { JoltBackendAdapter } from './JoltBackendAdapter';
import * as THREE from 'three';

export type BackendType = 'rapier' | 'jolt';

export class PhysicsBackendManager {
  private static instance: PhysicsBackendManager;
  
  public currentBackend: PhysicsBackend | null = null;
  public backendType: BackendType = 'rapier';

  private rapier = new RapierBackendAdapter();
  private jolt = new JoltBackendAdapter();
  
  private bodies: Map<string, PhysicsBodyOptions> = new Map();
  private joints: any[] = [];
  
  private constructor() {}

  static getInstance(): PhysicsBackendManager {
    if (!PhysicsBackendManager.instance) {
      PhysicsBackendManager.instance = new PhysicsBackendManager();
    }
    return PhysicsBackendManager.instance;
  }

  async setBackend(type: BackendType) {
    if (this.backendType === type && this.currentBackend) return;
    
    // Cleanup previous
    if (this.currentBackend) {
      this.currentBackend.destroy();
    }
    
    this.backendType = type;
    if (type === 'rapier') {
      this.currentBackend = this.rapier;
    } else {
      this.currentBackend = this.jolt;
    }
    
    await this.currentBackend.initialize();
    
    // Restore state
    for (const [id, opts] of this.bodies.entries()) {
      this.currentBackend.createBody(id, opts);
    }
    
    for (const joint of this.joints) {
      this.currentBackend.createSphericalJoint(joint.bodyA, joint.bodyB, joint.pivotA, joint.pivotB);
    }
  }

  step(dt: number) {
    this.currentBackend?.step(dt);
  }

  createBody(id: string, options: PhysicsBodyOptions) {
    this.bodies.set(id, options);
    this.currentBackend?.createBody(id, options);
  }

  removeBody(id: string) {
    this.bodies.delete(id);
    this.currentBackend?.removeBody(id);
  }

  setBodyPosition(id: string, position: THREE.Vector3) {
    this.currentBackend?.setBodyPosition(id, position);
  }

  setBodyRotation(id: string, rotation: THREE.Quaternion) {
    this.currentBackend?.setBodyRotation(id, rotation);
  }

  getBodyPosition(id: string, out: THREE.Vector3) {
    this.currentBackend?.getBodyPosition(id, out);
  }

  getBodyRotation(id: string, out: THREE.Quaternion) {
    this.currentBackend?.getBodyRotation(id, out);
  }

  createSphericalJoint(bodyA: string, bodyB: string, pivotA: THREE.Vector3, pivotB: THREE.Vector3) {
    this.joints.push({ bodyA, bodyB, pivotA, pivotB });
    this.currentBackend?.createSphericalJoint(bodyA, bodyB, pivotA, pivotB);
  }

  removeJoint(bodyA: string, bodyB: string) {
    this.joints = this.joints.filter(j => !(j.bodyA === bodyA && j.bodyB === bodyB));
    this.currentBackend?.removeJoint(bodyA, bodyB);
  }
}
