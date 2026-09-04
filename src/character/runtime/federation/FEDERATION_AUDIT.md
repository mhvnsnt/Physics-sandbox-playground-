# Character Runtime OS: Open-Source Federation Audit

This document audits the prioritized open-source foundations for federating our engine-neutral Character Operating System.

---

## Candidate 1: PositionBasedDynamics (InteractiveComputerGraphics)

- **License**: MIT License
- **Active Maintenance**: Stable reference benchmark / academic standard
- **Architecture**: Extended Position-Based Dynamics (XPBD) simulation loop, distance, isometric bending, volume conservation, shape matching, tetrahedral FEM, fluid PBD.
- **Direct Reusable Modules**: Distance constraint, isometric bending formulation, volume conservation equations, shape matching quaternion solver.
- **Concepts Worth Adapting**:
  - Constraint compliance ($\alpha / \Delta t^2$) handling for time-step independent stiffness.
  - Sub-stepping constraint solver loop.
  - Generalized inverse mass and inertia tensor formulations.
- **Dependency Conflicts**: Native C++ / Eigen / OpenGL. Cannot be included directly as an npm/browser JS dependency.
- **Browser Compatibility**: High via pure TypeScript algorithm ports (already ported in our XPBD runtime: `DistanceConstraint`, `BendConstraint`, `VolumeConstraint`).
- **Unreal Compatibility**: High (compatible with Chaos constraint extensions or native C++ modules).
- **Classification**: **ALGORITHM PORT**

---

## Candidate 2: Orange Duck Motion Matching (Holden et al.)

- **License**: MIT License
- **Active Maintenance**: Stable standard reference for modern character locomotion.
- **Architecture**: Database-driven motion selection comparing current character intent + trajectory with sampled animation pose database; inertialization blender for discontinuity smoothing.
- **Direct Reusable Modules**:
  - Second-order critically damped inertializer spring equations.
  - Trajectory prediction polynomials ($200\text{ms}, 400\text{ms}, 600\text{ms}$ future positions & directions).
  - Feature normalization and KD-Tree query formulation.
- **Concepts Worth Adapting**:
  - Decoupling intent query from discrete animation state machines.
  - Inertialization decay to eliminate popping when switching poses without cross-fade cost.
- **Dependency Conflicts**: Pure C / C++ math functions; easily ported to TypeScript.
- **Browser Compatibility**: High via pure TypeScript `PoseBuffer` and `Inertializer`.
- **Unreal Compatibility**: 100% native (mirrors UE5 Motion Matching / Pose Search plugin architecture).
- **Classification**: **ALGORITHM PORT**

---

## Candidate 3: SOFA Framework (Simulation Open Framework Architecture)

- **License**: LGPL-2.1 / GPL
- **Active Maintenance**: Very active international consortium, medical and soft-tissue biomechanics standard.
- **Architecture**: Component-based multi-physics graph separating mechanical degrees of freedom, mass, topology, constitutive force fields, and linear solvers (CG, LDLT, Newton-Raphson).
- **Direct Reusable Modules**: None directly in browser due to licensing and massive native C++ footprint.
- **Concepts Worth Adapting**:
  - Multi-representation mapping: mechanical simulation model driving high-detail visual surface geometry (our `RenderMesh` $\leftrightarrow$ `SimulationMesh` $\leftrightarrow$ `DeformationMapping` pattern).
  - Constitutive laws for passive muscle and soft-tissue elasticity.
- **Dependency Conflicts**: Heavy C++, Boost, CUDA, Eigen.
- **Browser Compatibility**: Poor for direct in-browser real-time execution. Best suited for offline processing or native backend worker services.
- **Unreal Compatibility**: Feasible via native shared library IPC bridge.
- **Classification**: **REFERENCE ONLY**

---

## Candidate 4: ARKit-52 / FACS Character Facial Systems

- **License**: MIT / Apache 2.0
- **Active Maintenance**: Universal industry standard across Apple ARKit, GLTF extensions, and MetaHuman.
- **Architecture**: 52 standardized FACS blendshape channels (eye, brow, cheek, jaw, mouth, tongue) normalized $0.0 - 1.0$; procedural blink/eye tracking controllers.
- **Direct Reusable Modules**:
  - Canonical 52 channel names enum.
  - Viseme mapping lookup tables.
  - Asymmetric expression weights.
- **Concepts Worth Adapting**:
  - Decoupling emotional state / intent from blendshape targets.
  - Normalizing non-standard model morph target names onto canonical ARKit-52 channels.
- **Dependency Conflicts**: None (pure data schema and float channels).
- **Browser Compatibility**: 100% native (Three.js `morphTargetInfluences`).
- **Unreal Compatibility**: 100% native (compatible with Live Link Face, Control Rig, and MetaHuman curves).
- **Classification**: **ADAPTER**

---

## Candidate 5: LimboAI (Behavior Trees & State Machines)

- **License**: MIT License
- **Active Maintenance**: Very active in modern game development.
- **Architecture**: Hybrid Hierarchical FSM + Behavior Tree with shared Blackboard, composite/decorator/action tasks.
- **Direct Reusable Modules**:
  - Blackboard key-value observer pattern.
  - State machine transition table schema.
  - Task execution lifecycle (`enter`, `tick`, `exit`, status `SUCCESS`/`FAILURE`/`RUNNING`).
- **Concepts Worth Adapting**:
  - Decoupled brain core emitting normalized `CharacterIntent` commands rather than mutating bone transforms directly.
- **Dependency Conflicts**: Godot C++ engine API; the architecture itself is engine-agnostic.
- **Browser Compatibility**: 100% when ported to pure TypeScript.
- **Unreal Compatibility**: High (mirrors Unreal Gameplay Tasks / State Tree / Behavior Tree).
- **Classification**: **ALGORITHM PORT**

---

## Candidate 6: Utility-Based Character Life Simulation

- **License**: MIT License
- **Active Maintenance**: Open reference implementations.
- **Architecture**: Dynamic internal needs (energy, comfort, safety, curiosity, social) decaying over time; utility curves evaluating candidate actions to pick maximum payoff.
- **Direct Reusable Modules**:
  - Utility evaluation curve mathematical formulas (linear, quadratic, logistic, sigmoid response curves).
- **Concepts Worth Adapting**:
  - Continuous need decay driving goal prioritization.
  - Intent generation flowing downward into motion and expression controllers.
- **Dependency Conflicts**: None.
- **Browser Compatibility**: 100% pure TypeScript.
- **Unreal Compatibility**: High (Utility AI framework / Mass AI).
- **Classification**: **DIRECT INTEGRATION**

---

## Summary Matrix

| Candidate | Primary Domain | License | Browser Strategy | Target Classification |
|---|---|---|---|---|
| **PositionBasedDynamics** | Physics / Secondary Motion | MIT | Pure TS XPBD solver | **ALGORITHM PORT** |
| **Orange Duck Motion Matching** | Locomotion / Inertialization | MIT | Pure TS PoseBuffer & Inertializer | **ALGORITHM PORT** |
| **SOFA Framework** | Advanced Biomechanics | LGPL/GPL | Offline / Architectural reference | **REFERENCE ONLY** |
| **ARKit-52 / FACS** | Facial Expression / Life | MIT/Apache | Morph Target Adapter | **ADAPTER** |
| **LimboAI** | Behavior Trees & FSM | MIT | Engine-neutral Behavior Core | **ALGORITHM PORT** |
| **Utility Life Simulator** | Needs, Drives & Decision | MIT | Utility need evaluation core | **DIRECT INTEGRATION** |
