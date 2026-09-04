/**
 * SIMULATION PROJECT SERIALIZER & COORDINATE CONVERSION ENGINE
 * 
 * Provides:
 * - Deterministic JSON serialization / deserialization
 * - Coordinate system transformation between Web (m, Y-up RHS) and Unreal Engine (cm, Z-up LHS)
 * - Schema validation
 * - Generation of standard test/benchmark scenarios
 */

import {
  SimulationProject,
  Vec3Def,
  QuatDef,
  TransformDef,
  CoordinateSystem,
  UnitScale,
  BenchmarkScenarioDef
} from './SimulationProject';

export class SimulationProjectSerializer {
  public static readonly SCHEMA_VERSION = '1.0.0';
  public static readonly UE_SCALE_CM = 100.0;

  // ==========================================================================
  // Coordinate Frame Conversion
  // ==========================================================================

  /**
   * Transforms vector from Web (m, Y-up, Right-Handed) to Unreal Engine (cm, Z-up, Left-Handed)
   * Web: +X right, +Y up, +Z fwd/out
   * UE:  +X fwd, +Y right, +Z up (cm)
   */
  public static vectorWebToUnreal(v: Vec3Def): Vec3Def {
    return {
      x: v.x * this.UE_SCALE_CM,
      y: v.z * this.UE_SCALE_CM,
      z: v.y * this.UE_SCALE_CM
    };
  }

  /**
   * Transforms vector from Unreal Engine (cm, Z-up, Left-Handed) to Web (m, Y-up, Right-Handed)
   */
  public static vectorUnrealToWeb(v: Vec3Def): Vec3Def {
    return {
      x: v.x / this.UE_SCALE_CM,
      y: v.z / this.UE_SCALE_CM,
      z: v.y / this.UE_SCALE_CM
    };
  }

  /**
   * Transforms quaternion from Web to Unreal Engine
   */
  public static quatWebToUnreal(q: QuatDef): QuatDef {
    return {
      x: q.x,
      y: q.z,
      z: q.y,
      w: q.w
    };
  }

  /**
   * Transforms quaternion from Unreal Engine to Web
   */
  public static quatUnrealToWeb(q: QuatDef): QuatDef {
    return {
      x: q.x,
      y: q.z,
      z: q.y,
      w: q.w
    };
  }

  /**
   * Transforms transform from Web to Unreal Engine
   */
  public static transformWebToUnreal(t: TransformDef): TransformDef {
    return {
      position: this.vectorWebToUnreal(t.position),
      rotation: this.quatWebToUnreal(t.rotation),
      scale: {
        x: t.scale.x,
        y: t.scale.z,
        z: t.scale.y
      }
    };
  }

  /**
   * Transforms transform from Unreal Engine to Web
   */
  public static transformUnrealToWeb(t: TransformDef): TransformDef {
    return {
      position: this.vectorUnrealToWeb(t.position),
      rotation: this.quatUnrealToWeb(t.rotation),
      scale: {
        x: t.scale.x,
        y: t.scale.z,
        z: t.scale.y
      }
    };
  }

  // ==========================================================================
  // Serialization & Deserialization
  // ==========================================================================

  public static serialize(project: SimulationProject, pretty = true): string {
    return JSON.stringify(project, null, pretty ? 2 : 0);
  }

  public static deserialize(jsonString: string): SimulationProject {
    const data = JSON.parse(jsonString);
    const validation = this.validate(data);
    if (!validation.valid) {
      throw new Error(`SimulationProject validation failed:\n${validation.errors.join('\n')}`);
    }
    return data as SimulationProject;
  }

  // ==========================================================================
  // Validation
  // ==========================================================================

  public static validate(data: any): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!data || typeof data !== 'object') {
      return { valid: false, errors: ['Root document must be an object'] };
    }

    // Check metadata
    if (!data.metadata) {
      errors.push('Missing metadata object');
    } else {
      if (!data.metadata.projectId) errors.push('Missing metadata.projectId');
      if (!data.metadata.projectName) errors.push('Missing metadata.projectName');
      if (!data.metadata.coordinateSystem) errors.push('Missing metadata.coordinateSystem');
      if (!data.metadata.unitScale) errors.push('Missing metadata.unitScale');
    }

    // Check sections
    if (!data.assetLibrary || !Array.isArray(data.assetLibrary.sourceAssets)) {
      errors.push('Missing or invalid assetLibrary');
    }
    if (!Array.isArray(data.characters)) {
      errors.push('Missing or invalid characters array');
    }
    if (!data.physics || !Array.isArray(data.physics.bodies)) {
      errors.push('Missing or invalid physics.bodies array');
    }
    if (!data.physics || !Array.isArray(data.physics.colliders)) {
      errors.push('Missing or invalid physics.colliders array');
    }
    if (!data.physics || !Array.isArray(data.physics.constraints)) {
      errors.push('Missing or invalid physics.constraints array');
    }
    if (!Array.isArray(data.deformableRegions)) {
      errors.push('Missing or invalid deformableRegions array');
    }
    if (!Array.isArray(data.scenarios) || data.scenarios.length === 0) {
      errors.push('At least one scenario must be defined in scenarios array');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  // ==========================================================================
  // Canonical Cross-Runtime Benchmark Scenario Factory (Phase 6)
  // ==========================================================================

  /**
   * Creates the standard multi-runtime verification scenario containing:
   * 1. Ground (Static Box Collider)
   * 2. Static Pillar (Obstacle Box Collider)
   * 3. Dynamic Heavy Sphere (Dynamic Body with Restitution & Friction)
   * 4. Dynamic Suspended Box (Dynamic Body)
   * 5. Revolute/Spherical Constraint (Connecting Pendulum to Anchor)
   * 6. Optional Skeletal Object (Rigged ragdoll chain with semantic bones)
   */
  public static createStandardBenchmarkProject(
    coordSystem: CoordinateSystem = 'Y_UP_RIGHT_HANDED',
    unitScale: UnitScale = 'METERS'
  ): SimulationProject {
    const isUnrealFormat = coordSystem === 'Z_UP_LEFT_HANDED';
    const scale = isUnrealFormat ? 100.0 : 1.0;

    const groundPos: Vec3Def = isUnrealFormat ? { x: 0, y: 0, z: -50 } : { x: 0, y: -0.5, z: 0 };
    const groundExtents: Vec3Def = isUnrealFormat
      ? { x: 2500, y: 2500, z: 50 }
      : { x: 25, y: 0.5, z: 25 };

    const pillarPos: Vec3Def = isUnrealFormat ? { x: 300, y: 0, z: 150 } : { x: 3.0, y: 1.5, z: 0 };
    const pillarExtents: Vec3Def = isUnrealFormat ? { x: 50, y: 50, z: 150 } : { x: 0.5, y: 1.5, z: 0.5 };

    const spherePos: Vec3Def = isUnrealFormat ? { x: 0, y: 0, z: 600 } : { x: 0, y: 6.0, z: 0 };
    const sphereRadius = isUnrealFormat ? 60 : 0.6;

    const anchorPos: Vec3Def = isUnrealFormat ? { x: -250, y: 0, z: 450 } : { x: -2.5, y: 4.5, z: 0 };
    const pendulumPos: Vec3Def = isUnrealFormat ? { x: -250, y: 0, z: 250 } : { x: -2.5, y: 2.5, z: 0 };
    const pendulumExtents: Vec3Def = isUnrealFormat ? { x: 40, y: 40, z: 40 } : { x: 0.4, y: 0.4, z: 0.4 };

    const gravity: Vec3Def = isUnrealFormat ? { x: 0, y: 0, z: -980 } : { x: 0, y: -9.81, z: 0 };

    const defaultQuat: QuatDef = { x: 0, y: 0, z: 0, w: 1 };
    const unitScaleVec: Vec3Def = { x: 1, y: 1, z: 1 };

    return {
      metadata: {
        schemaVersion: this.SCHEMA_VERSION,
        projectId: 'proj_cross_runtime_benchmark_001',
        projectName: 'Cross-Runtime Baseline Physics Benchmark',
        author: 'Physics Playground Interchange',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        description: 'Canonical benchmark comparing Web (Rapier/Jolt) and Unreal Engine (Chaos) execution',
        coordinateSystem: coordSystem,
        unitScale: unitScale,
        gravity,
        fixedTimeStep: 1 / 60,
        maxSubSteps: 4
      },
      assetLibrary: {
        sourceAssets: [
          {
            id: 'asset_primitives',
            name: 'Standard Geometric Primitives',
            format: 'GLB'
          }
        ],
        runtimeAssets: [
          {
            id: 'runtime_box',
            sourceAssetId: 'asset_primitives',
            downsampled: false,
            vertexCount: 24,
            triangleCount: 12,
            hasNormals: true,
            hasSkinning: false,
            hasMorphTargets: false,
            boundsMin: { x: -1 * scale, y: -1 * scale, z: -1 * scale },
            boundsMax: { x: 1 * scale, y: 1 * scale, z: 1 * scale }
          }
        ],
        assetMetadata: [
          {
            assetId: 'asset_primitives',
            isWatertight: true,
            isManifold: true,
            openBoundaries: 0,
            signedVolume: 8 * Math.pow(scale, 3),
            recommendedProfile: 'VOLUME',
            bvhOptimized: true
          }
        ]
      },
      characters: [
        {
          id: 'char_standard_ragdoll',
          name: 'Standard 3-Bone Pendulum Chain',
          assetId: 'asset_primitives',
          rigGraph: {
            id: 'rig_pendulum_chain',
            rootBoneName: 'root',
            bones: [
              {
                name: 'root',
                parentName: null,
                semanticRole: 'root',
                localTransform: { position: anchorPos, rotation: defaultQuat, scale: unitScaleVec }
              },
              {
                name: 'arm_upper',
                parentName: 'root',
                semanticRole: 'spine',
                localTransform: {
                  position: isUnrealFormat ? { x: 0, y: 0, z: -100 } : { x: 0, y: -1.0, z: 0 },
                  rotation: defaultQuat,
                  scale: unitScaleVec
                },
                bindLength: 1.0 * scale,
                physicsRadius: 0.15 * scale
              },
              {
                name: 'arm_lower',
                parentName: 'arm_upper',
                semanticRole: 'chest',
                localTransform: {
                  position: isUnrealFormat ? { x: 0, y: 0, z: -100 } : { x: 0, y: -1.0, z: 0 },
                  rotation: defaultQuat,
                  scale: unitScaleVec
                },
                bindLength: 1.0 * scale,
                physicsRadius: 0.12 * scale
              }
            ]
          },
          restPoseTransforms: {},
          secondaryMotionRegions: []
        }
      ],
      physics: {
        materials: [
          {
            id: 'mat_concrete',
            name: 'Concrete Ground',
            friction: 0.7,
            restitution: 0.1,
            density: 2400
          },
          {
            id: 'mat_steel_heavy',
            name: 'Heavy Steel Sphere',
            friction: 0.4,
            restitution: 0.45,
            density: 7850
          },
          {
            id: 'mat_wood_pendulum',
            name: 'Wood Pendulum',
            friction: 0.5,
            restitution: 0.25,
            density: 700
          }
        ],
        colliders: [
          // Ground Collider
          {
            id: 'col_ground',
            shapeType: 'BOX',
            shapeParams: { boxExtents: groundExtents },
            localTransform: { position: { x: 0, y: 0, z: 0 }, rotation: defaultQuat, scale: unitScaleVec },
            materialId: 'mat_concrete'
          },
          // Pillar Collider
          {
            id: 'col_pillar',
            shapeType: 'BOX',
            shapeParams: { boxExtents: pillarExtents },
            localTransform: { position: { x: 0, y: 0, z: 0 }, rotation: defaultQuat, scale: unitScaleVec },
            materialId: 'mat_concrete'
          },
          // Falling Sphere Collider
          {
            id: 'col_sphere',
            shapeType: 'SPHERE',
            shapeParams: { sphereRadius },
            localTransform: { position: { x: 0, y: 0, z: 0 }, rotation: defaultQuat, scale: unitScaleVec },
            materialId: 'mat_steel_heavy'
          },
          // Anchor Collider (Static)
          {
            id: 'col_anchor',
            shapeType: 'BOX',
            shapeParams: {
              boxExtents: isUnrealFormat ? { x: 20, y: 20, z: 20 } : { x: 0.2, y: 0.2, z: 0.2 }
            },
            localTransform: { position: { x: 0, y: 0, z: 0 }, rotation: defaultQuat, scale: unitScaleVec },
            materialId: 'mat_concrete'
          },
          // Suspended Pendulum Box Collider (Dynamic)
          {
            id: 'col_pendulum',
            shapeType: 'BOX',
            shapeParams: { boxExtents: pendulumExtents },
            localTransform: { position: { x: 0, y: 0, z: 0 }, rotation: defaultQuat, scale: unitScaleVec },
            materialId: 'mat_wood_pendulum'
          }
        ],
        bodies: [
          // 1. Static Ground
          {
            id: 'body_ground',
            name: 'Static Ground Plane',
            bodyType: 'STATIC',
            mass: 0,
            linearDamping: 0,
            angularDamping: 0,
            colliderIds: ['col_ground']
          },
          // 2. Static Obstacle Pillar
          {
            id: 'body_pillar',
            name: 'Static Obstacle Pillar',
            bodyType: 'STATIC',
            mass: 0,
            linearDamping: 0,
            angularDamping: 0,
            colliderIds: ['col_pillar']
          },
          // 3. Dynamic Heavy Falling Sphere
          {
            id: 'body_sphere',
            name: 'Dynamic Falling Sphere',
            bodyType: 'DYNAMIC',
            mass: 25.0,
            linearDamping: 0.05,
            angularDamping: 0.1,
            colliderIds: ['col_sphere'],
            maxLinearVelocity: 3.8
          },
          // 4. Static Anchor Body for Joint
          {
            id: 'body_anchor',
            name: 'Suspension Anchor',
            bodyType: 'STATIC',
            mass: 0,
            linearDamping: 0,
            angularDamping: 0,
            colliderIds: ['col_anchor']
          },
          // 5. Dynamic Pendulum Box
          {
            id: 'body_pendulum',
            name: 'Dynamic Pendulum Body',
            bodyType: 'DYNAMIC',
            mass: 10.0,
            linearDamping: 0.02,
            angularDamping: 0.05,
            colliderIds: ['col_pendulum'],
            maxLinearVelocity: 3.8
          }
        ],
        constraints: [
          // Spherical / Revolute Joint connecting pendulum to anchor
          {
            id: 'joint_pendulum_anchor',
            name: 'Pendulum Revolute Joint',
            type: 'REVOLUTE_HINGE',
            bodyAId: 'body_anchor',
            bodyBId: 'body_pendulum',
            pivotA: { x: 0, y: 0, z: 0 },
            pivotB: isUnrealFormat ? { x: 0, y: 0, z: 200 } : { x: 0, y: 2.0, z: 0 },
            stiffness: 1e8,
            damping: 10.0
          }
        ]
      },
      deformableRegions: [
        {
          id: 'deform_test_cloth',
          name: 'Deformable Banner Test',
          assetId: 'asset_primitives',
          profile: 'SURFACE',
          constraintConfig: {
            enableDistanceConstraints: true,
            enableBendingConstraints: true,
            enableVolumeConstraints: false,
            distanceCompliance: 1e-6,
            bendingCompliance: 1e-4,
            volumeCompliance: 0
          },
          deformationParameters: {
            density: 500,
            dampingCoefficient: 0.05,
            solverIterations: 8,
            enableSelfCollision: false
          }
        }
      ],
      scenarios: [
        {
          id: 'scenario_cross_runtime_001',
          name: 'Baseline Cross-Runtime Benchmark',
          description: 'Validates rigid body, contact dynamics, and hinge joint solve across Web and Unreal Engine',
          objects: [
            {
              id: 'obj_ground',
              name: 'Ground',
              bodyId: 'body_ground',
              initialTransform: { position: groundPos, rotation: defaultQuat, scale: unitScaleVec },
              isVisible: true
            },
            {
              id: 'obj_pillar',
              name: 'Obstacle Pillar',
              bodyId: 'body_pillar',
              initialTransform: { position: pillarPos, rotation: defaultQuat, scale: unitScaleVec },
              isVisible: true
            },
            {
              id: 'obj_sphere',
              name: 'Dynamic Sphere',
              bodyId: 'body_sphere',
              initialTransform: { position: spherePos, rotation: defaultQuat, scale: unitScaleVec },
              isVisible: true
            },
            {
              id: 'obj_anchor',
              name: 'Anchor',
              bodyId: 'body_anchor',
              initialTransform: { position: anchorPos, rotation: defaultQuat, scale: unitScaleVec },
              isVisible: true
            },
            {
              id: 'obj_pendulum',
              name: 'Pendulum',
              bodyId: 'body_pendulum',
              initialTransform: { position: pendulumPos, rotation: defaultQuat, scale: unitScaleVec },
              isVisible: true
            }
          ],
          interactionConfig: {
            enableProjectiles: true,
            projectileMass: 5.0,
            projectileSpeed: 25.0,
            interactionTool: 'IMPULSE'
          },
          metrics: {
            targetFramerate: 60,
            maxStepTimeMs: 16.67,
            expectedBodyCount: 5,
            expectedConstraintCount: 1,
            warmupSteps: 30,
            benchmarkSteps: 300
          }
        }
      ]
    };
  }
}
