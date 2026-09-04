import * as THREE from 'three';
import { ICharacterBody } from '../core/CharacterTypes';
import { AssetRuntime, AssetRuntimeRegistry } from '../../../physics/runtime/AssetRuntimeRegistry';
import { RigAnalyzer, RigNode } from '../../rig/RigAnalyzer';
import { MeshBVH } from 'three-mesh-bvh';
import { BVHManager } from '../../../physics/collision/bvh/BVHManager';

/**
 * Metadata for a secondary motion or deformable region (e.g., hair strands, cloth, flesh).
 */
export interface SimulationRegion {
  id: string;
  name: string;
  boneUuids: string[];
  particleIndices?: number[];
  stiffness: number;
  damping: number;
}

/**
 * Character collision representation (BVH trees, proxy colliders).
 */
export interface CharacterCollisionRepresentation {
  bvhId?: string;
  bvh?: MeshBVH;
  capsuleColliders: Array<{
    boneUuid: string;
    radius: number;
    height: number;
    offset: THREE.Vector3;
  }>;
}

/**
 * Character physics state representation (kinematic vs dynamic state per bone).
 */
export interface CharacterPhysicsRepresentation {
  isRagdoll: boolean;
  totalMass: number;
  linearVelocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  bonePhysicsStates: Map<string, {
    isKinematic: boolean;
    mass: number;
    invMass: number;
  }>;
}

/**
 * Canonical identity and resource owner for a single character in the scene.
 *
 * Wraps AssetRuntime, RigAnalyzer output, Skeleton, Simulation Regions,
 * Collision Representation, and Physics Representation under a single shared owner.
 */
export class CharacterBody implements ICharacterBody {
  public readonly id: string;
  public readonly modelId: string;
  public readonly instanceId: string;
  public readonly rootObject: THREE.Object3D;

  private assetRuntime: AssetRuntime | null = null;
  private rigAnalyzer: RigAnalyzer | null = null;
  private skeleton: THREE.Skeleton | null = null;
  private bonesByName: Map<string, THREE.Bone> = new Map();
  private bonesByUuid: Map<string, THREE.Bone> = new Map();

  public simulationRegions: Map<string, SimulationRegion> = new Map();
  public collision: CharacterCollisionRepresentation;
  public physics: CharacterPhysicsRepresentation;

  constructor(
    id: string,
    modelId: string,
    instanceId: string,
    rootObject: THREE.Object3D,
    rigAnalyzer?: RigAnalyzer
  ) {
    this.id = id;
    this.modelId = modelId;
    this.instanceId = instanceId;
    this.rootObject = rootObject;

    this.collision = {
      capsuleColliders: []
    };

    this.physics = {
      isRagdoll: false,
      totalMass: 70.0,
      linearVelocity: new THREE.Vector3(),
      angularVelocity: new THREE.Vector3(),
      bonePhysicsStates: new Map()
    };

    if (rigAnalyzer) {
      this.rigAnalyzer = rigAnalyzer;
    }

    this.discoverSkeletonAndBones();
  }

  /**
   * Automatically discovers SkinnedMesh skeletons and bone structures in the root object.
   */
  private discoverSkeletonAndBones(): void {
    this.bonesByName.clear();
    this.bonesByUuid.clear();

    this.rootObject.traverse((obj) => {
      if ((obj as any).isSkinnedMesh) {
        const skinnedMesh = obj as THREE.SkinnedMesh;
        if (skinnedMesh.skeleton && !this.skeleton) {
          this.skeleton = skinnedMesh.skeleton;
        }
      }

      if ((obj as any).isBone || obj instanceof THREE.Bone) {
        const bone = obj as THREE.Bone;
        this.bonesByUuid.set(bone.uuid, bone);
        if (bone.name) {
          this.bonesByName.set(bone.name, bone);
        }
      }
    });

    // If no RigAnalyzer was provided, analyze now
    if (!this.rigAnalyzer) {
      this.rigAnalyzer = new RigAnalyzer();
      this.rigAnalyzer.analyze(this.rootObject);
    }
  }

  getSkeleton(): THREE.Skeleton | null {
    return this.skeleton;
  }

  getBone(nameOrUuid: string): THREE.Bone | null {
    return this.bonesByUuid.get(nameOrUuid) || this.bonesByName.get(nameOrUuid) || null;
  }

  getAllBones(): THREE.Bone[] {
    return Array.from(this.bonesByUuid.values());
  }

  getRigNodes(): Map<string, RigNode> {
    return this.rigAnalyzer ? this.rigAnalyzer.nodes : new Map();
  }

  getAssetRuntime(): AssetRuntime | null {
    if (!this.assetRuntime) {
      this.assetRuntime = AssetRuntimeRegistry.getInstance().get(this.instanceId) || null;
    }
    return this.assetRuntime;
  }

  setAssetRuntime(runtime: AssetRuntime): void {
    this.assetRuntime = runtime;
    if (runtime.bvhIds && runtime.bvhIds.length > 0) {
      this.collision.bvhId = runtime.bvhIds[0];
      this.collision.bvh = BVHManager.getInstance().getBVH(this.collision.bvhId);
    }
  }

  addSimulationRegion(region: SimulationRegion): void {
    this.simulationRegions.set(region.id, region);
  }

  /**
   * Cleanly disposes the character body, unregistering from AssetRuntimeRegistry
   * and resetting bones to rest positions.
   */
  dispose(): void {
    if (this.instanceId) {
      AssetRuntimeRegistry.getInstance().unregister(this.instanceId);
    }

    if (this.collision.bvhId) {
      BVHManager.getInstance().disposeBVH(this.collision.bvhId);
    }

    this.simulationRegions.clear();
    this.bonesByName.clear();
    this.bonesByUuid.clear();
    this.assetRuntime = null;
    this.skeleton = null;
    this.rigAnalyzer = null;
  }
}
