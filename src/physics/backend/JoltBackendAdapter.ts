import * as THREE from 'three';
import { PhysicsBackend, PhysicsBodyOptions, PhysicsContact } from './PhysicsBackend';
import initJolt from 'jolt-physics';

const LAYER_NON_MOVING = 0;
const LAYER_MOVING = 1;
const NUM_OBJECT_LAYERS = 2;

const BP_LAYER_NON_MOVING = 0;
const BP_LAYER_MOVING = 1;
const NUM_BP_LAYERS = 2;

export class JoltBackendAdapter implements PhysicsBackend {
  name = 'Jolt';
  
  private jolt: any = null;
  private joltInterface: any = null;
  private physicsSystem: any = null;
  private bodyInterface: any = null;
  
  private bodies: Map<string, any> = new Map();

  async initialize(): Promise<void> {
    if (this.physicsSystem) return; 
    
    console.log('[JoltBackend] Initializing Jolt WASM module...');
    const Jolt = await initJolt();
    this.jolt = Jolt;

    let objectFilter = new Jolt.ObjectLayerPairFilterTable(NUM_OBJECT_LAYERS);
    objectFilter.EnableCollision(LAYER_NON_MOVING, LAYER_MOVING);
    objectFilter.EnableCollision(LAYER_MOVING, LAYER_MOVING);

    let bpInterface = new Jolt.BroadPhaseLayerInterfaceTable(NUM_OBJECT_LAYERS, NUM_BP_LAYERS);
    let bpNonMoving = new Jolt.BroadPhaseLayer(BP_LAYER_NON_MOVING);
    let bpMoving = new Jolt.BroadPhaseLayer(BP_LAYER_MOVING);
    bpInterface.MapObjectToBroadPhaseLayer(LAYER_NON_MOVING, bpNonMoving);
    bpInterface.MapObjectToBroadPhaseLayer(LAYER_MOVING, bpMoving);
    Jolt.destroy(bpNonMoving);
    Jolt.destroy(bpMoving);

    let bpFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bpInterface, NUM_BP_LAYERS, objectFilter, NUM_OBJECT_LAYERS);

    let settings = new Jolt.JoltSettings();
    settings.mObjectLayerPairFilter = objectFilter;
    settings.mBroadPhaseLayerInterface = bpInterface;
    settings.mObjectVsBroadPhaseLayerFilter = bpFilter;

    this.joltInterface = new Jolt.JoltInterface(settings);
    Jolt.destroy(settings);
    
    this.physicsSystem = this.joltInterface.GetPhysicsSystem();
    this.bodyInterface = this.physicsSystem.GetBodyInterface();
    
    console.log('[JoltBackend] Initialized.');
  }

  step(dt: number): void {
    if (!this.joltInterface) return;
    this.joltInterface.Step(dt, 1);
  }

  destroy(): void {
    if (!this.jolt) return;
    
    this.bodies.forEach(body => {
      this.bodyInterface.RemoveBody(body.GetID());
      this.bodyInterface.DestroyBody(body.GetID());
    });
    this.bodies.clear();

    this.jolt.destroy(this.joltInterface);
    this.joltInterface = null;
    this.physicsSystem = null;
    this.bodyInterface = null;
  }

  createBody(id: string, options: PhysicsBodyOptions): void {
    if (!this.jolt) return;
    console.log(`[JoltBackend] Creating body ${id}`);
    
    const Jolt = this.jolt;
    let shape: any;
    
    switch (options.shape) {
      case 'box': {
        const size = new Jolt.Vec3(options.args[0] / 2, options.args[1] / 2, options.args[2] / 2);
        shape = new Jolt.BoxShape(size, 0.05, null);
        Jolt.destroy(size);
        break;
      }
      case 'sphere':
        shape = new Jolt.SphereShape(options.args[0], null);
        break;
      case 'capsule':
        shape = new Jolt.CapsuleShape(options.args[0], options.args[1], null);
        break;
      default:
        shape = new Jolt.SphereShape(0.5, null);
    }
    
    const pos = new Jolt.Vec3(options.position?.x || 0, options.position?.y || 0, options.position?.z || 0);
    const rot = new Jolt.Quat(options.rotation?.x || 0, options.rotation?.y || 0, options.rotation?.z || 0, options.rotation?.w || 1);
    
    const motionType = options.type === 'dynamic' ? Jolt.EMotionType_Dynamic : (options.type.startsWith('kinematic') ? Jolt.EMotionType_Kinematic : Jolt.EMotionType_Static);
    const layer = options.type === 'fixed' ? LAYER_NON_MOVING : LAYER_MOVING;
    
    const creationSettings = new Jolt.BodyCreationSettings(shape, pos, rot, motionType, layer);
    
    Jolt.destroy(pos);
    Jolt.destroy(rot);

    creationSettings.mRestitution = options.restitution ?? 0.5;
    creationSettings.mFriction = options.friction ?? 0.5;
    
    const body = this.bodyInterface.CreateBody(creationSettings);
    Jolt.destroy(creationSettings);
    
    if (!body) {
       console.error("[JoltBackend] Failed to create body", id);
       return;
    }
    
    this.bodyInterface.AddBody(body.GetID(), Jolt.EActivation_Activate);
    this.bodies.set(id, body);
  }

  removeBody(id: string): void {
    if (!this.jolt) return;
    const body = this.bodies.get(id);
    if (body) {
      this.bodyInterface.RemoveBody(body.GetID());
      this.bodyInterface.DestroyBody(body.GetID());
      this.bodies.delete(id);
    }
  }

  setBodyPosition(id: string, position: THREE.Vector3): void {
    if (!this.jolt) return;
    const body = this.bodies.get(id);
    if (body) {
      const pos = new this.jolt.Vec3(position.x, position.y, position.z);
      this.bodyInterface.SetPosition(body.GetID(), pos, this.jolt.EActivation_Activate);
      this.jolt.destroy(pos);
    }
  }

  setBodyRotation(id: string, rotation: THREE.Quaternion): void {
    if (!this.jolt) return;
    const body = this.bodies.get(id);
    if (body) {
      const rot = new this.jolt.Quat(rotation.x, rotation.y, rotation.z, rotation.w);
      this.bodyInterface.SetRotation(body.GetID(), rot, this.jolt.EActivation_Activate);
      this.jolt.destroy(rot);
    }
  }

  getBodyPosition(id: string, out: THREE.Vector3): void {
    if (!this.jolt) return;
    const body = this.bodies.get(id);
    if (body) {
      const pos = body.GetPosition();
      out.set(pos.GetX(), pos.GetY(), pos.GetZ());
    }
  }

  getBodyRotation(id: string, out: THREE.Quaternion): void {
    if (!this.jolt) return;
    const body = this.bodies.get(id);
    if (body) {
      const rot = body.GetRotation();
      out.set(rot.GetX(), rot.GetY(), rot.GetZ(), rot.GetW());
    }
  }

  createSphericalJoint(bodyA: string, bodyB: string, pivotA: THREE.Vector3, pivotB: THREE.Vector3): void {
    if (!this.jolt) return;
    console.log(`[JoltBackend] Creating spherical joint between ${bodyA} and ${bodyB}`);
    const bA = this.bodies.get(bodyA);
    const bB = this.bodies.get(bodyB);
    if (bA && bB) {
      const Jolt = this.jolt;
      const settings = new Jolt.PointConstraintSettings();
      settings.mSpace = Jolt.EConstraintSpace_LocalToBodyCOM;
      settings.mPoint1 = new Jolt.Vec3(pivotA.x, pivotA.y, pivotA.z);
      settings.mPoint2 = new Jolt.Vec3(pivotB.x, pivotB.y, pivotB.z);
      
      const constraint = settings.Create(bA, bB);
      this.physicsSystem.AddConstraint(constraint);
      
      Jolt.destroy(settings.mPoint1);
      Jolt.destroy(settings.mPoint2);
      Jolt.destroy(settings);
    }
  }

  removeJoint(bodyA: string, bodyB: string): void {
  }

  onContact(callback: (bodyA: string, bodyB: string, contact: PhysicsContact) => void): void {
  }
}
