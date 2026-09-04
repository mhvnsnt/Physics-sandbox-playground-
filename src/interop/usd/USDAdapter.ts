/**
 * OpenUSD & UsdPhysics ADAPTER
 * 
 * Provides translation utilities between OpenUSD scene definitions (UsdPhysics schemas)
 * and the neutral SimulationProject schema.
 */

import {
  SimulationProject,
  PhysicsBodyDef,
  ColliderDef,
  ConstraintDef,
  Vec3Def,
  QuatDef,
  TransformDef
} from '../schema/SimulationProject';

export interface UsdPrimDefinition {
  path: string;
  type: string; // e.g. "Xform", "Cube", "Sphere", "Mesh", "PhysicsRevoluteJoint"
  apis: string[]; // e.g. ["PhysicsRigidBodyAPI", "PhysicsCollisionAPI"]
  attributes: Record<string, any>;
  children?: UsdPrimDefinition[];
}

export class USDAdapter {
  /**
   * Generates a USDA (Universal Scene Description ASCII) text representation
   * of the rigid physics and geometric primitives in a SimulationProject.
   */
  public static exportToUSDA(project: SimulationProject): string {
    const lines: string[] = [];
    lines.push('#usda 1.0');
    lines.push('(');
    lines.push(`    doc = "${project.metadata.projectName}"`);
    lines.push(`    metersPerUnit = ${project.metadata.unitScale === 'CENTIMETERS' ? 0.01 : 1.0}`);
    lines.push(`    upAxis = "${project.metadata.coordinateSystem === 'Z_UP_LEFT_HANDED' ? 'Z' : 'Y'}"`);
    lines.push(')');
    lines.push('');
    lines.push(`def Xform "PhysicsWorld" (`);
    lines.push('    prepend apiSchemas = ["PhysicsSceneAPI"]');
    lines.push(')');
    lines.push('{');
    lines.push(`    vector3f physics:gravity = (${project.metadata.gravity.x}, ${project.metadata.gravity.y}, ${project.metadata.gravity.z})`);
    lines.push('');

    // Export Bodies and Colliders
    const scenario = project.scenarios[0];
    if (scenario) {
      for (const obj of scenario.objects) {
        if (!obj.bodyId) continue;
        const body = project.physics.bodies.find(b => b.id === obj.bodyId);
        if (!body) continue;

        const primName = obj.name.replace(/[^a-zA-Z0-9_]/g, '_');
        const isDynamic = body.bodyType === 'DYNAMIC';

        lines.push(`    def Xform "${primName}" (`);
        lines.push('        prepend apiSchemas = ["PhysicsRigidBodyAPI"]');
        lines.push('    )');
        lines.push('    {');
        lines.push(`        bool physics:rigidBodyEnabled = true`);
        lines.push(`        bool physics:kinematicEnabled = ${body.bodyType === 'KINEMATIC' ? 'true' : 'false'}`);
        if (isDynamic) {
          lines.push(`        float physics:mass = ${body.mass}`);
          lines.push(`        float physics:linearDamping = ${body.linearDamping}`);
          lines.push(`        float physics:angularDamping = ${body.angularDamping}`);
        }

        const pos = obj.initialTransform.position;
        const rot = obj.initialTransform.rotation;
        lines.push(`        double3 xformOp:translate = (${pos.x}, ${pos.y}, ${pos.z})`);
        lines.push(`        quatf xformOp:orient = (${rot.w}, ${rot.x}, ${rot.y}, ${rot.z})`);
        lines.push('        uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:orient"]');
        lines.push('');

        // Export Child Colliders
        for (const colId of body.colliderIds) {
          const col = project.physics.colliders.find(c => c.id === colId);
          if (!col) continue;

          const colName = `Collider_${col.id.replace(/[^a-zA-Z0-9_]/g, '_')}`;
          let usdGeomType = 'Cube';
          if (col.shapeType === 'SPHERE') usdGeomType = 'Sphere';
          else if (col.shapeType === 'CAPSULE') usdGeomType = 'Capsule';
          else if (col.shapeType === 'CYLINDER') usdGeomType = 'Cylinder';

          lines.push(`        def ${usdGeomType} "${colName}" (`);
          lines.push('            prepend apiSchemas = ["PhysicsCollisionAPI"]');
          lines.push('        )');
          lines.push('        {');
          lines.push('            bool physics:collisionEnabled = true');

          if (col.shapeType === 'BOX' && col.shapeParams.boxExtents) {
            const ext = col.shapeParams.boxExtents;
            lines.push(`            double size = 1.0`);
            lines.push(`            float3 xformOp:scale = (${ext.x * 2}, ${ext.y * 2}, ${ext.z * 2})`);
            lines.push('            uniform token[] xformOpOrder = ["xformOp:scale"]');
          } else if (col.shapeType === 'SPHERE' && col.shapeParams.sphereRadius) {
            lines.push(`            double radius = ${col.shapeParams.sphereRadius}`);
          }

          lines.push('        }');
        }

        lines.push('    }');
        lines.push('');
      }
    }

    // Export Constraints
    for (const constraint of project.physics.constraints) {
      const cName = constraint.name.replace(/[^a-zA-Z0-9_]/g, '_');
      let usdJointType = 'PhysicsRevoluteJoint';
      if (constraint.type === 'SPHERICAL_BALL_SOCKET') usdJointType = 'PhysicsSphericalJoint';
      else if (constraint.type === 'PRISMATIC_SLIDER') usdJointType = 'PhysicsPrismaticJoint';
      else if (constraint.type === 'FIXED') usdJointType = 'PhysicsFixedJoint';

      lines.push(`    def ${usdJointType} "${cName}"`);
      lines.push('    {');
      lines.push(`        rel physics:body0 = </PhysicsWorld/${constraint.bodyAId}>`);
      lines.push(`        rel physics:body1 = </PhysicsWorld/${constraint.bodyBId}>`);
      lines.push(`        point3f physics:localPos0 = (${constraint.pivotA.x}, ${constraint.pivotA.y}, ${constraint.pivotA.z})`);
      lines.push(`        point3f physics:localPos1 = (${constraint.pivotB.x}, ${constraint.pivotB.y}, ${constraint.pivotB.z})`);
      lines.push('    }');
      lines.push('');
    }

    lines.push('}');
    return lines.join('\n');
  }
}
