# Unreal Engine Repository Audit & Architectural Map

**Target Repositories:** 
- Engine Reference: `mhvnsnt/UnrealEngine` (Private mirror of EpicGames/UnrealEngine 5.3/5.8)
- Game & Project Reference: `mhvnsnt/Bannon` (`unreal/Bannon.uproject`, `Source/BannonCore`, `Source/BannonEngine`, `native/include/`)

---

## 1. Executive Summary & Repository Findings

1. **Repository Typology**:
   - `mhvnsnt/UnrealEngine` is an Epic Games Unreal Engine source mirror/fork (UE 5.3/5.8) maintained under user `mhvnsnt` to satisfy Unreal licensing (EULA) and GitHub workspace scoping.
   - `mhvnsnt/Bannon` contains the concrete, active Unreal Engine game project and native physics bridge located in the `unreal/` subfolder.
   - The native physics math ("the laws") is designed to be **engine-agnostic**, residing in `native/include/*.h` (using standard C++20 vectors, quaternions, and math) shared between the Web Three.js runtime and the Unreal Engine runtime.

2. **Project Specification (`Bannon.uproject`)**:
   - **Engine Association**: `5.3` / `5.8`
   - **Modules**:
     - `BannonCore` (Runtime module: Core, Engine, PhysicsCore, ChaosVehicles, Chaos, ControlRig)
     - `BannonEngine` (Expanded gameplay and creation suite runtime)
   - **Plugins Enabled**:
     - `LiveLink` & `LiveLinkAnimationBlending` (Mocap and live animation stream integration)
     - `ControlRig` (Procedural IK, bone aim, procedural deformation fixups)
     - `FullBodyIK` (FBIK solvers for inverse kinematics)
     - `ChaosCloth` (Native cloth simulation)
     - `GeometryCache` (Deformable cache playback)
   - **Target Platforms**: `Win64`, `Mac`, `Android`, `IOS`

---

## 2. Reusable Code & Existing Modules Discovered

### A. Seam & Coordinate Bridge (`BannonBridge.h`)
- **Seam Functionality**: Converts between Unreal coordinate space (**centimeters, Z-up, left-handed**) and Web/Native space (**meters, Y-up, right-handed**).
- **Scale Factor**: `UE_M = 100.0f`
- **Mapping Equations**:
  $$\text{Native}(X, Y, Z) = \left(\frac{\text{UE.X}}{100}, \frac{\text{UE.Z}}{100}, \frac{\text{UE.Y}}{100}\right)$$
  $$\text{UE}(X, Y, Z) = (\text{Native.x} \times 100, \text{Native.z} \times 100, \text{Native.y} \times 100)$$
- **Rotation**: Axis swapping $Y \leftrightarrow Z$ while preserving quaternion scalar $w$.

### B. Core Physics Laws & Constraint Solvers (`native/include/`)
- `bannon_core.h`: Canonical simulation constants (`MAX_HP = 10000`, `MAX_BODY_VEL = 3.8` m/s velocity clamp, `MAX_STAMINA = 440`).
- `bannon_ragdoll.h` / `bannon_rig.h`: 15-joint active ragdoll with proportional-derivative (PD) motor targets.
- `bannon_anim_bridge.h`:
  - `rollStableAim(restFwd, targetDir)`: Deterministic roll bone aim algorithm (corresponds to Unreal Control Rig "Aim" node) preventing helical twisting ("spiral leg").
  - `limbFamily()`, `isCrossLimbEdge()`, `seedAllowed()`: Topological A-pose skin separation classifying vertices to prevent skin blending artifacts between adjacent limbs.
- `bannon_jolt.h`: Jolt physics integration patterns matching our web sandbox.

### C. Unreal Game Modules (`unreal/Source/BannonCore/`)
- `UBannonRagdollComponent`: 15-joint PhysicsAsset driver with velocity clamps (`MAX_BODY_VEL`).
- `UBannonFloatingCapsuleMovement`: Damped spring-ride rigid body character controller.
- `UBannonGrappleGrip`: `UPhysicsHandleComponent` constraint linking victim ragdoll bodies to attacker sockets.
- `UBannonCollisionComponent`: Custom mass-driven collision hull generation.
- `UBannonVerletClothComponent`: Procedural Verlet cloth and rope simulation.

---

## 3. Potential Integration Points for the Shared Platform

| Platform Component | Web Sandbox Implementation | Unreal Engine Target System | Integration Mechanism |
| :--- | :--- | :--- | :--- |
| **Coordinate System** | Three.js (meters, Y-up, RHS) | Unreal (centimeters, Z-up, LHS) | `FPhysicsSandboxBridge` coordinate adapter |
| **Rig Semantics** | `RigAnalyzer` (15 semantic bones) | `USkeleton` + `UIKRigDefinition` | Shared `RigGraph` JSON definition |
| **Rigid Physics** | Rapier3D / Jolt Physics | Chaos Physics / `UPhysicsAsset` | Shared `Bodies`, `Colliders`, `Constraints` |
| **Spatial Collision** | `three-mesh-bvh` BVH acceleration | Chaos Trimesh / `UBodySetup` | Shared BVH/Collision representation tag |
| **Deformable Meshes** | XPBD Solver (Tet / Surface) | Chaos Cloth / Deformable Mesh | Shared `DeformableRegions` profile |
| **Character Control** | `CharacterPoseResolver` | Control Rig / Physical Animation | Shared `BoneSemantics` & `RestPose` |
| **Scenario Definition** | Dynamic Spawner / Projectiles | `APhysicsSandboxScenarioActor` | Shared `Scenario` schema (`.simproj`) |
