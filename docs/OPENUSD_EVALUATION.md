# OpenUSD (Universal Scene Description) Evaluation & Interchange Strategy

## 1. Executive Summary

This document evaluates the integration of Pixar/ASWF **OpenUSD** (Universal Scene Description) as an interchange and staging format between the **Web Physics Playground** and the **Unreal Engine 5** runtime environment.

### Core Recommendation: Dual-Layer Interchange Architecture
We **do not replace** the existing web GLB asset pipeline. GLB remains the lightweight, single-file binary transport standard for client-side web rendering. Instead, OpenUSD is adopted as an **optional, non-destructive scene interchange and authoring layer** using a clean separation of concerns:

```
┌─────────────────────────────────────────────────────────────┐
│                      SCENE ARCHITECTURE                     │
├──────────────────────────────┬──────────────────────────────┤
│      OPENUSD LAYER           │  SIMULATION METADATA LAYER   │
│  (Scene Description & Mesh)  │   (Physics & Solvers: .json) │
├──────────────────────────────┼──────────────────────────────┤
│ • Scene Hierarchy & Xforms   │ • Semantic Rig Information   │
│ • Geometry (UsdGeomMesh)     │ • Adaptive Simulation Profile│
│ • UsdShade Materials/PBR     │ • XPBD Parameters & Complian.│
│ • Skeletal Hierarchy(UsdSkel)│ • Velocity Caps (MAX_BODY_VEL│
│ • Animation Clips            │ • Contact Manifold Profiles  │
│ • UsdPhysics (Rigid/Joints)  │ • Benchmark Scenarios        │
└──────────────────────────────┴──────────────────────────────┘
```

---

## 2. Boundary Matrix: What Belongs Where?

| Data Domain | OpenUSD Representation | SimulationProject Metadata | Rationale |
| :--- | :--- | :--- | :--- |
| **Mesh Geometry** | `UsdGeomMesh` (points, faceVertexCounts, faceVertexIndices, normals) | Reference by `assetId` | USD provides industrial-grade vertex topologies and subdivision schemes. |
| **Materials / Shading** | `UsdShade` (PBR shaders, textures, bindings) | Reference by material ID | USD is the industry standard for cross-renderer material definitions. |
| **Transforms & Hierarchy** | `UsdGeomXform` (local & world matrices) | Initial spawn transforms | Native USD composition engine handles nested coordinate hierarchies cleanly. |
| **Rigid Bodies** | `UsdPhysicsRigidBodyAPI` (mass, COM, inertia) | `PhysicsBodyDef` | Direct 1:1 mapping between USD Physics schema and Web/Unreal physics. |
| **Colliders** | `UsdPhysicsCollisionAPI`, `UsdPhysicsMeshCollisionAPI` | `ColliderDef` | Standard primitive and trimesh representations map directly. |
| **Constraints & Joints** | `UsdPhysicsRevoluteJoint`, `UsdPhysicsSphericalJoint` | `ConstraintDef` | Direct translation for classical rigid joint types. |
| **XPBD Deformables** | ❌ *Not standardized in core USD* | ✅ `DeformableRegions` (tet mesh, compliance, bending) | Standard USD lacks generalized XPBD constraint compliance definitions. Forcing solver parameters into generic attributes creates schema bloat. |
| **Semantic Rigging** | `UsdSkel` (Bones & Skin Weights) | ✅ `BoneSemantics` (Hips, Chest, Head roles, Aim stable roll) | `UsdSkel` stores bones, but semantic game roles and roll-stable aim logic belong in simulation metadata. |
| **Secondary Dynamics** | ❌ *Not standardized in core USD* | ✅ `SecondaryMotionRegions` (Jiggle, Muscle, Spring chain) | Game-specific runtime dynamics should not pollute USD asset libraries. |
| **Benchmark Scenarios** | ❌ *Not standardized* | ✅ `BenchmarkScenarioDef` (Target FPS, step timings, metrics) | Verification metrics are execution-specific and belong in the project file. |

---

## 3. Mapping UsdPhysics to SimulationProject

OpenUSD's official `UsdPhysics` schema defines standardized schemas that map directly into our `SimulationProject`:

1. **Rigid Bodies**:
   - `UsdPhysicsRigidBodyAPI` on a prim $\rightarrow$ `PhysicsBodyDef`
   - Attributes:
     - `physics:rigidBodyEnabled`: boolean
     - `physics:kinematicEnabled`: boolean $\rightarrow$ maps to `bodyType: 'KINEMATIC' | 'DYNAMIC'`
     - `physics:mass`: float $\rightarrow$ maps to `mass`
     - `physics:velocity`: float3 $\rightarrow$ maps to initial linear velocity
     - `physics:angularVelocity`: float3 $\rightarrow$ maps to initial angular velocity

2. **Collisions & Shapes**:
   - `UsdPhysicsCollisionAPI` on `UsdGeomCube` $\rightarrow$ `shapeType: 'BOX'`
   - `UsdPhysicsCollisionAPI` on `UsdGeomSphere` $\rightarrow$ `shapeType: 'SPHERE'`
   - `UsdPhysicsCollisionAPI` on `UsdGeomCapsule` $\rightarrow$ `shapeType: 'CAPSULE'`
   - `UsdPhysicsMeshCollisionAPI` on `UsdGeomMesh` with `physics:approximation = "convexHull"` $\rightarrow$ `shapeType: 'CONVEX_HULL'`
   - `UsdPhysicsMeshCollisionAPI` with `physics:approximation = "none"` $\rightarrow$ `shapeType: 'BVH_MESH'`

3. **Joints & Constraints**:
   - `UsdPhysicsRevoluteJoint` $\rightarrow$ `type: 'REVOLUTE_HINGE'`
   - `UsdPhysicsSphericalJoint` $\rightarrow$ `type: 'SPHERICAL_BALL_SOCKET'`
   - `UsdPhysicsPrismaticJoint` $\rightarrow$ `type: 'PRISMATIC_SLIDER'`
   - `UsdPhysicsFixedJoint` $\rightarrow$ `type: 'FIXED'`
   - Attributes `physics:body0`, `physics:body1`, `physics:localPos0`, `physics:localPos1` map directly to `bodyAId`, `bodyBId`, `pivotA`, `pivotB`.

---

## 4. Integration Workflow

```
[Blender / Maya / Omniverse]
           │
           ├──────────────────────────────┐
           ▼                              ▼
     scene.usda (USD)             scene.glb (Binary)
     (Scene & UsdPhysics)         (Web Render Pipeline)
           │                              │
           ▼                              ▼
 ┌───────────────────┐          ┌───────────────────┐
 │   USDAdapter.ts   │          │  GLTF/GLB Loader  │
 └─────────┬─────────┘          └─────────┬─────────┘
           │                              │
           └──────────────┬───────────────┘
                          │
                          ▼
            SimulationProject (.simproj)
                          │
           ┌──────────────┴──────────────┐
           ▼                             ▼
   Web Physics Runtime         Unreal Engine 5 Bridge
   (Rapier / Jolt / XPBD)     (PhysicsSandboxBridge / Chaos)
```
