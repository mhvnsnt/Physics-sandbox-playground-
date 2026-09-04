/**
 * CANONICAL ENGINE-NEUTRAL SIMULATION PROJECT SCHEMA
 * 
 * Defines the interoperable project format shared between Web runtimes (Three.js / Rapier / Jolt / XPBD)
 * and Native Game Engine runtimes (Unreal Engine 5 Chaos / Control Rig / PhysicsAsset).
 * 
 * Guarantees:
 * - Zero dependencies on Three.js, React, Rapier, Jolt, or Unreal UObject pointers.
 * - Pure data serialization compatible with JSON, MessagePack, and binary streams.
 * - Explicit units and coordinate frame conventions.
 */

// ============================================================================
// 1. Math Primitives & Units
// ============================================================================

export interface Vec3Def {
  x: number;
  y: number;
  z: number;
}

export interface QuatDef {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface TransformDef {
  position: Vec3Def;
  rotation: QuatDef; // Unit quaternion (x, y, z, w)
  scale: Vec3Def;
}

export type CoordinateSystem = 'Y_UP_RIGHT_HANDED' | 'Z_UP_LEFT_HANDED';
export type UnitScale = 'METERS' | 'CENTIMETERS';

// ============================================================================
// 2. Project Metadata
// ============================================================================

export interface ProjectMetadata {
  schemaVersion: string; // e.g. "1.0.0"
  projectId: string;
  projectName: string;
  author?: string;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  description?: string;
  coordinateSystem: CoordinateSystem;
  unitScale: UnitScale;
  gravity: Vec3Def; // Default: { x: 0, y: -9.81, z: 0 } in meters or { x: 0, y: 0, z: -980 } in UE cm
  fixedTimeStep: number; // e.g. 1/60 or 0.016667
  maxSubSteps: number; // e.g. 4
}

// ============================================================================
// 3. Asset Library
// ============================================================================

export type SourceAssetFormat = 'GLB' | 'GLTF' | 'USD' | 'USDA' | 'USDC' | 'OBJ';

export interface SourceAssetDef {
  id: string;
  name: string;
  format: SourceAssetFormat;
  uri?: string; // Relative path or URL
  contentHash?: string; // SHA-256 for asset validation
  sizeBytes?: number;
}

export interface RuntimeAssetDef {
  id: string;
  sourceAssetId: string;
  downsampled: boolean;
  vertexCount: number;
  triangleCount: number;
  hasNormals: boolean;
  hasSkinning: boolean;
  hasMorphTargets: boolean;
  boundsMin: Vec3Def;
  boundsMax: Vec3Def;
}

export interface AssetMetadataDef {
  assetId: string;
  isWatertight: boolean;
  isManifold: boolean;
  openBoundaries: number;
  signedVolume: number;
  recommendedProfile: 'SURFACE' | 'VOLUME' | 'RIG_DRIVEN' | 'HYBRID' | 'RIGID_ONLY';
  bvhOptimized: boolean;
}

export interface AssetLibrary {
  sourceAssets: SourceAssetDef[];
  runtimeAssets: RuntimeAssetDef[];
  assetMetadata: AssetMetadataDef[];
}

// ============================================================================
// 4. Characters & Rigging
// ============================================================================

export type SemanticBoneName =
  | 'root'
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'leftArm'
  | 'leftForearm'
  | 'leftHand'
  | 'rightShoulder'
  | 'rightArm'
  | 'rightForearm'
  | 'rightHand'
  | 'leftUpLeg'
  | 'leftLeg'
  | 'leftFoot'
  | 'leftToe'
  | 'rightUpLeg'
  | 'rightLeg'
  | 'rightFoot'
  | 'rightToe';

export interface BoneNodeDef {
  name: string;
  parentName: string | null;
  semanticRole?: SemanticBoneName;
  localTransform: TransformDef;
  bindLength?: number;
  physicsRadius?: number; // Approximate collision capsule radius
}

export interface RigGraphDef {
  id: string;
  rootBoneName: string;
  bones: BoneNodeDef[];
}

export interface SecondaryMotionRegionDef {
  id: string;
  name: string;
  driverBoneName: string;
  regionType: 'JIGGLE' | 'CLOTH_HAIR' | 'SPRING_CHAIN' | 'MUSCLE_BULGE';
  stiffness: number;
  damping: number;
  mass: number;
  maxDisplacement: number;
}

export interface ExpressionMetadataDef {
  standard: 'ARKIT_52' | 'FACS' | 'CUSTOM';
  targetNames: string[];
  defaultValues: Record<string, number>;
}

export interface CharacterDef {
  id: string;
  name: string;
  assetId: string;
  rigGraph: RigGraphDef;
  restPoseTransforms: Record<string, TransformDef>;
  secondaryMotionRegions: SecondaryMotionRegionDef[];
  facialExpressionMetadata?: ExpressionMetadataDef;
}

// ============================================================================
// 5. Physics Representation
// ============================================================================

export type PhysicsBodyType = 'DYNAMIC' | 'KINEMATIC' | 'STATIC';

export interface PhysicsMaterialDef {
  id: string;
  name: string;
  friction: number; // 0.0 to 1.0+
  restitution: number; // 0.0 (no bounce) to 1.0 (elastic)
  density?: number; // kg/m^3
}

export type ColliderShapeType =
  | 'BOX'
  | 'SPHERE'
  | 'CAPSULE'
  | 'CYLINDER'
  | 'CONVEX_HULL'
  | 'TRIANGLE_MESH'
  | 'BVH_MESH';

export interface ColliderShapeParams {
  boxExtents?: Vec3Def; // Half extents (hx, hy, hz)
  sphereRadius?: number;
  capsuleRadius?: number;
  capsuleHalfHeight?: number;
  cylinderRadius?: number;
  cylinderHalfHeight?: number;
  meshAssetId?: string;
}

export interface ColliderDef {
  id: string;
  shapeType: ColliderShapeType;
  shapeParams: ColliderShapeParams;
  localTransform: TransformDef;
  materialId?: string;
  isSensor?: boolean;
  collisionGroup?: number;
  collisionMask?: number;
}

export interface PhysicsBodyDef {
  id: string;
  name: string;
  bodyType: PhysicsBodyType;
  mass: number;
  linearDamping: number;
  angularDamping: number;
  centerOfMass?: Vec3Def;
  inertiaTensor?: Vec3Def;
  colliderIds: string[];
  gravityScale?: number;
  maxLinearVelocity?: number; // e.g. 3.8 m/s clamp in Bannon laws
  maxAngularVelocity?: number;
}

export type ConstraintType =
  | 'FIXED'
  | 'DISTANCE'
  | 'SPHERICAL_BALL_SOCKET'
  | 'REVOLUTE_HINGE'
  | 'PRISMATIC_SLIDER'
  | 'CONE_TWIST'
  | 'DAMPED_SPRING';

export interface ConstraintDef {
  id: string;
  name: string;
  type: ConstraintType;
  bodyAId: string;
  bodyBId: string;
  pivotA: Vec3Def;
  pivotB: Vec3Def;
  rotationA?: QuatDef;
  rotationB?: QuatDef;
  stiffness?: number;
  damping?: number;
  limits?: {
    minLinear?: number;
    maxLinear?: number;
    minAngle?: number;
    maxAngle?: number;
  };
  breakForce?: number;
  breakTorque?: number;
}

export interface PhysicsWorldDef {
  materials: PhysicsMaterialDef[];
  bodies: PhysicsBodyDef[];
  colliders: ColliderDef[];
  constraints: ConstraintDef[];
}

// ============================================================================
// 6. Deformable Regions & XPBD
// ============================================================================

export type DeformableSimulationProfile =
  | 'AUTO'
  | 'SURFACE'
  | 'VOLUME'
  | 'RIG_DRIVEN'
  | 'HYBRID';

export interface ConstraintConfigDef {
  enableDistanceConstraints: boolean;
  enableBendingConstraints: boolean;
  enableVolumeConstraints: boolean;
  distanceCompliance: number; // Inverse stiffness (alpha / dt^2)
  bendingCompliance: number;
  volumeCompliance: number;
}

export interface DeformationParametersDef {
  youngsModulus?: number; // Pa
  poissonsRatio?: number; // 0.0 - 0.499
  density?: number;
  dampingCoefficient: number;
  solverIterations: number;
  enableSelfCollision: boolean;
}

export interface DeformableRegionDef {
  id: string;
  name: string;
  assetId: string;
  characterId?: string; // If driven by a rig
  profile: DeformableSimulationProfile;
  constraintConfig: ConstraintConfigDef;
  deformationParameters: DeformationParametersDef;
  pinnedParticleIndices?: number[];
  associatedBoneNames?: string[];
}

// ============================================================================
// 7. Scenarios & Benchmarks
// ============================================================================

export interface ScenarioObjectDef {
  id: string;
  name: string;
  assetId?: string;
  characterId?: string;
  bodyId?: string;
  deformableRegionId?: string;
  initialTransform: TransformDef;
  isVisible: boolean;
}

export interface InteractionConfigDef {
  enableProjectiles: boolean;
  projectileMass: number;
  projectileSpeed: number;
  interactionTool: 'DRAG' | 'IMPULSE' | 'CUT' | 'EXPLODE';
}

export interface BenchmarkMetricsDef {
  targetFramerate: number; // e.g. 60 FPS
  maxStepTimeMs: number; // e.g. 16.6 ms
  expectedBodyCount: number;
  expectedConstraintCount: number;
  expectedParticleCount?: number;
  warmupSteps: number;
  benchmarkSteps: number;
}

export interface BenchmarkScenarioDef {
  id: string;
  name: string;
  description: string;
  objects: ScenarioObjectDef[];
  interactionConfig: InteractionConfigDef;
  metrics: BenchmarkMetricsDef;
}

// ============================================================================
// 8. Root Simulation Project Document
// ============================================================================

export interface SimulationProject {
  metadata: ProjectMetadata;
  assetLibrary: AssetLibrary;
  characters: CharacterDef[];
  physics: PhysicsWorldDef;
  deformableRegions: DeformableRegionDef[];
  scenarios: BenchmarkScenarioDef[];
}
