# Web Physics Playground ⇄ Unreal Engine 5 System Mapping Matrix

## 1. Architectural Principles
1. **Separation of Concerns**: Render Mesh $\neq$ Collision Mesh $\neq$ Simulation Mesh.
2. **Native Superiority**: Do not emulate browser workarounds in Unreal. Use native Unreal systems (Chaos, Control Rig, Physical Animation, Chaos Cloth) where they provide hardware-accelerated, high-fidelity native capabilities.
3. **Single Source of Truth**: The engine-neutral `SimulationProject` schema (`.simproj`) specifies topological, semantic, and dynamic properties without coupling to engine-specific memory models.

---

## 2. Comprehensive System Mapping Table

| Web System (Sandbox) | Primary Web Implementation | Unreal Engine 5 Equivalent | Data Interface | Native Advantage in Unreal |
| :--- | :--- | :--- | :--- | :--- |
| **RigAnalyzer** | `RigAnalyzer.ts` (15-bone semantic heuristic, parent-child graph traversal, limb classification) | `USkeleton`, `USkeletalMesh`, `UIKRigDefinition` | `RigGraphDef` & `BoneSemantics` | Native bone hierarchy evaluation, hardware-accelerated dual-quaternion skinning, LOD hierarchies. |
| **PhysicsRigGenerator** | `PhysicsRigGenerator.ts` (Capsule generation, joint limits, Rapier/Jolt ball/hinge constraints) | `UPhysicsAsset`, `FPhysicsAssetSimulationOptions`, `UPhysicsControlComponent` | `PhysicsBodyDef`, `ColliderDef`, `ConstraintDef` | Chaos constraint solver with multi-body Featherstone articulators, motor drives, breaking thresholds. |
| **InteractionRuntime** | `InteractionRuntime.ts` / Three.js raycasting, mouse drag spring, impulse projectile spawner | `AActor`, `UPrimitiveComponent`, `UPhysicsHandleComponent` | `InteractionConfigDef`, `ScenarioObjectDef` | Sub-stepped physics handles, spatial acceleration, network prediction, physical audio triggers. |
| **CollisionMesh + BVH** | `three-mesh-bvh` (`BVHManager.ts`, `RayQuery`, `MeshContactQuery`) | `UBodySetup`, `FBodyInstance`, Chaos Trimesh / KD-Tree Spatial Acceleration | `AssetMetadataDef` (`bvhOptimized`, `recommendedProfile`) | Chaos AABB-tree spatial query acceleration integrated with hardware physics threads. |
| **SimulationMesh** | `SimulationMeshGenerator.ts`, `DeformableSolver.ts` (XPBD Tet/Surface compliance) | Chaos Cloth, Chaos Flesh / Deformable Mesh, `UGeometryCache` | `DeformableRegionDef` (`ConstraintConfigDef`, `DeformationParametersDef`) | SIMD/GPU-accelerated non-linear elasticity, tetrahedral FEM, volumetric muscle simulation. |
| **Secondary Motion** | XPBD Jiggle/Verlet dynamics attached to bone transforms | `AnimNode_RigidBody`, `UPhysicsControlComponent`, KawaiiPhysics | `SecondaryMotionRegionDef` (`stiffness`, `damping`, `mass`) | Evaluated directly in Animation Blueprint execution pipeline with inertial blending. |
| **CharacterPoseResolver** | `CharacterPoseResolver.ts` / `rollStableAim` deterministic roll | `UControlRig` ("Aim" unit with stable up-vector), `UFullBodyIK` | `RestPoseTransforms`, `rollStableAim` math | Visual node-based rig programming, bidirectional FK/IK solve, pose-space deformers. |

---

## 3. Deep-Dive Subsystem Specifications

### 3.1 Rig Analysis & Bone Semantics
- **Web**: Analyzes imported GLTF bone nodes via regex and geometric direction vectors to identify canonical roles (`hips`, `spine`, `chest`, `neck`, `head`, `leftArm`, etc.).
- **Unreal**: Imported into `USkeleton`. The `FSimProjectMetadata` provides bone semantic tags that automatically configure **IK Rig Definition** chains (`IKChain_LeftArm`, `IKChain_RightLeg`) without manual bone retarget re-mapping.
- **Roll-Stable Aim**: The shared algorithm `rollStableAim(restFwd, targetDir)` from `native/include/bannon_anim_bridge.h` is mapped directly to a Control Rig **Aim** unit node with a fixed coordinate pole vector, eliminating helical leg twisting during extreme ground-game poses.

### 3.2 Rigid Body & Collision Representation
- **Web**: Uses Rapier3D or Jolt Physics. Static geometry utilizes `three-mesh-bvh` for fast contact manifolds. Dynamic shapes use oriented bounding boxes or sphere/capsule primitives.
- **Unreal**: Generated as `UBodySetup` with `ECollisionTraceFlag::CTF_UseDefault` (simple primitives for dynamic actors, complex trimesh for static environment). Collision profiles map to `BlockAll` for static geometry and `PhysicsActor` for dynamic bodies.

### 3.3 Deformable Simulation & Secondary Motion
- **Web**: XPBD position-based dynamics with distance, bending, and tetrahedron volume constraints stepped on CPU/Worker.
- **Unreal**:
  - For **Surface Profiles** (cloth, cloaks, hair): Routed to **Chaos Cloth** via clothing asset binding.
  - For **Volume Profiles** (flesh, organs, squishy props): Routed to **Chaos Flesh / Deformable Mesh** or `UGeometryCache`.
  - For **Jiggle/Muscle Bulge**: Routed to **AnimNode_RigidBody** in the character's AnimBP.

### 3.4 Cross-Runtime Transform Matrix

$$\mathbf{T}_{\text{Unreal}} = \begin{bmatrix} 0 & 0 & 100 & 0 \\ 100 & 0 & 0 & 0 \\ 0 & 100 & 0 & 0 \\ 0 & 0 & 0 & 1 \end{bmatrix} \mathbf{T}_{\text{Web}}$$
- Scale factor: $100.0$ ($\text{m} \rightarrow \text{cm}$)
- Axis permutation: Web $+X \rightarrow$ UE $+Y$, Web $+Y \rightarrow$ UE $+Z$, Web $+Z \rightarrow$ UE $+X$.
