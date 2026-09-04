import * as THREE from 'three';
import { SimulationMeshProfile } from './SimulationMeshProfile';
import { SimulationMeshValidator, MeshAnalysisResult } from './SimulationMeshValidator';
import { SimulationMeshCache } from './SimulationMeshCache';
import { processSimulationMesh, SerializedParticle } from './SimulationMeshWorker';
import { DeformableBody } from '../deformable/DeformableBody';
import { DistanceConstraint } from '../deformable/constraints/DistanceConstraint';
import { BendConstraint } from '../deformable/constraints/BendConstraint';
import { VolumeConstraint } from '../deformable/constraints/VolumeConstraint';
import { DeformationMapping } from './DeformationMapping';

export interface GenerationResult {
  body: DeformableBody;
  mapping: DeformationMapping;
  analysis: MeshAnalysisResult;
  profile: SimulationMeshProfile;
  fallbackReason?: string;
}

export class JobCancellationError extends Error {
  readonly isCancellation = true;
  constructor(public readonly jobId: string) {
    super(`Job ${jobId} cancelled`);
    this.name = 'JobCancellationError';
  }
}

export class SimulationMeshGenerator {
  private static activeJobs = new Set<string>();

  static cancel(id: string): void {
    this.activeJobs.delete(id);
    SimulationMeshCache.getInstance().markCancelled(id);
  }

  /**
   * Generates a complete XPBD SimulationMesh, constraint graph, and deformation mapping asynchronously.
   */
  static async generate(
    id: string,
    geometry: THREE.BufferGeometry,
    requestedProfile: SimulationMeshProfile = SimulationMeshProfile.AUTO,
    hasRig: boolean = false,
    boneCount: number = 0,
    onProgress?: (progress: number, message: string) => void
  ): Promise<GenerationResult> {
    const startTime = performance.now();
    this.activeJobs.add(id);

    // Initial cache state
    SimulationMeshCache.getInstance().setStatus(id, {
      id,
      profile: requestedProfile,
      requestedProfile,
      particles: 0,
      constraints: 0,
      tetrahedra: 0,
      memoryBytes: 0,
      status: 'Processing',
      progress: 0.05,
      generationTimeMs: 0
    });

    onProgress?.(0.05, 'Analyzing mesh topology...');
    // Yield to keep UI responsive
    await new Promise((resolve) => setTimeout(resolve, 10));

    if (!this.activeJobs.has(id)) {
      throw new JobCancellationError(id);
    }

    // 1. Analyze Geometry
    const analysis = SimulationMeshValidator.analyzeGeometry(geometry, hasRig, boneCount);
    const resolvedProfile =
      requestedProfile === SimulationMeshProfile.AUTO
        ? analysis.recommendedProfile
        : requestedProfile;

    onProgress?.(0.2, `Profile resolved: ${resolvedProfile}. Generating particles...`);
    SimulationMeshCache.getInstance().updateProgress(id, 0.2);
    await new Promise((resolve) => setTimeout(resolve, 10));

    if (!this.activeJobs.has(id)) {
      throw new JobCancellationError(id);
    }

    // 2. Off-thread or chunked worker execution
    const posAttr = geometry.attributes.position;
    const positions = posAttr.array as Float32Array;
    const indices = geometry.index ? (geometry.index.array as Uint32Array) : undefined;

    const workerResult = processSimulationMesh(
      id,
      resolvedProfile,
      positions,
      indices,
      analysis.isWatertight,
      (p, msg) => {
        onProgress?.(0.2 + p * 0.6, msg);
        SimulationMeshCache.getInstance().updateProgress(id, 0.2 + p * 0.6);
      }
    );

    if (!this.activeJobs.has(id)) {
      throw new JobCancellationError(id);
    }

    // 3. Build DeformableBody & SimulationMesh
    const particlePositions: THREE.Vector3[] = [];
    const particleMasses: number[] = [];

    for (const p of workerResult.particles) {
      particlePositions.push(new THREE.Vector3(p.position[0], p.position[1], p.position[2]));
      particleMasses.push(p.mass);
    }

    const body = new DeformableBody(id, particlePositions, particleMasses);

    // 4. Attach Constraints
    for (const dc of workerResult.distanceConstraints) {
      const p1 = body.mesh.getParticle(dc.p1);
      const p2 = body.mesh.getParticle(dc.p2);
      if (p1 && p2) {
        body.constraints.addConstraint(new DistanceConstraint(p1, p2, dc.compliance));
      }
    }

    for (const bc of workerResult.bendConstraints) {
      const p1 = body.mesh.getParticle(bc.p1);
      const p2 = body.mesh.getParticle(bc.p2);
      const p3 = body.mesh.getParticle(bc.p3);
      const p4 = body.mesh.getParticle(bc.p4);
      if (p1 && p2 && p3 && p4) {
        body.constraints.addConstraint(new BendConstraint(p1, p2, p3, p4, bc.compliance));
      }
    }

    for (const vc of workerResult.volumeConstraints) {
      const p1 = body.mesh.getParticle(vc.p1);
      const p2 = body.mesh.getParticle(vc.p2);
      const p3 = body.mesh.getParticle(vc.p3);
      const p4 = body.mesh.getParticle(vc.p4);
      if (p1 && p2 && p3 && p4) {
        body.constraints.addConstraint(new VolumeConstraint(p1, p2, p3, p4, vc.compliance));
      }
    }

    // 5. Build Render Deformation Mapping
    onProgress?.(0.9, 'Building deformation mapping...');
    const mapping = new DeformationMapping(geometry);
    mapping.bindNearestParticle(body.mesh);

    const endTime = performance.now();
    const duration = endTime - startTime;
    this.activeJobs.delete(id);

    const totalConstraints =
      workerResult.distanceConstraints.length +
      workerResult.bendConstraints.length +
      workerResult.volumeConstraints.length;

    const statusType = workerResult.fallbackReason ? 'Fallback' : 'Ready';

    SimulationMeshCache.getInstance().setStatus(id, {
      id,
      profile: workerResult.profile,
      requestedProfile,
      particles: workerResult.particles.length,
      constraints: totalConstraints,
      tetrahedra: workerResult.tetrahedraCount,
      memoryBytes: workerResult.memoryBytes,
      status: statusType,
      progress: 1.0,
      fallbackReason: workerResult.fallbackReason,
      generationTimeMs: duration
    });

    onProgress?.(1.0, `Ready (${workerResult.profile})`);

    return {
      body,
      mapping,
      analysis,
      profile: workerResult.profile,
      fallbackReason: workerResult.fallbackReason
    };
  }
}
