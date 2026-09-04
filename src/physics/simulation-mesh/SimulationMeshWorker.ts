import { SimulationMeshProfile } from './SimulationMeshProfile';

export interface WorkerGeneratePayload {
  type: 'GENERATE';
  id: string;
  profile: SimulationMeshProfile;
  positions: Float32Array;
  indices?: Uint32Array;
  isWatertight?: boolean;
}

export interface WorkerCancelPayload {
  type: 'CANCEL';
  id: string;
}

export interface SerializedParticle {
  id: number;
  position: [number, number, number];
  restPosition: [number, number, number];
  mass: number;
  invMass: number;
  bindId?: string;
}

export interface SerializedDistanceConstraint {
  type: 'distance';
  p1: number;
  p2: number;
  restLength: number;
  compliance: number;
}

export interface SerializedBendConstraint {
  type: 'bend';
  p1: number;
  p2: number;
  p3: number;
  p4: number;
  restAngle: number;
  compliance: number;
}

export interface SerializedVolumeConstraint {
  type: 'volume';
  p1: number;
  p2: number;
  p3: number;
  p4: number;
  restVolume: number;
  compliance: number;
}

export interface WorkerProgressMessage {
  type: 'PROGRESS';
  id: string;
  progress: number;
  message: string;
}

export interface WorkerSuccessMessage {
  type: 'SUCCESS';
  id: string;
  profile: SimulationMeshProfile;
  particles: SerializedParticle[];
  distanceConstraints: SerializedDistanceConstraint[];
  bendConstraints: SerializedBendConstraint[];
  volumeConstraints: SerializedVolumeConstraint[];
  tetrahedraCount: number;
  memoryBytes: number;
  fallbackReason?: string;
}

export interface WorkerErrorMessage {
  type: 'ERROR';
  id: string;
  error: string;
}

let activeJobs = new Set<string>();

export function processSimulationMesh(
  id: string,
  profile: SimulationMeshProfile,
  positions: Float32Array,
  indices?: Uint32Array,
  isWatertight: boolean = false,
  onProgress?: (progress: number, msg: string) => void
): WorkerSuccessMessage {
  const vertCount = positions.length / 3;
  const triCount = indices ? indices.length / 3 : vertCount / 3;

  onProgress?.(0.15, 'Analyzing surface topology...');

  // 1. Particle Generation (with vertex decimation / max particle cap for XPBD real-time stability)
  const MAX_XPBD_PARTICLES = 350;
  const step = Math.max(1, Math.floor(vertCount / MAX_XPBD_PARTICLES));

  const particles: SerializedParticle[] = [];
  const oldIndexToNewIndex = new Map<number, number>();

  for (let i = 0; i < vertCount; i += step) {
    const newIdx = particles.length;
    oldIndexToNewIndex.set(i, newIdx);

    const x = positions[i * 3 + 0];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];

    particles.push({
      id: newIdx,
      position: [x, y, z],
      restPosition: [x, y, z],
      mass: 1.0,
      invMass: 1.0
    });
  }

  // Also map remaining vertices to nearest sampled particle
  for (let i = 0; i < vertCount; i++) {
    if (!oldIndexToNewIndex.has(i)) {
      const nearest = Math.min(particles.length - 1, Math.floor(i / step));
      oldIndexToNewIndex.set(i, nearest);
    }
  }

  onProgress?.(0.40, `Generated ${particles.length} simulation particles...`);

  // 2. Constraints Extraction
  const distanceConstraints: SerializedDistanceConstraint[] = [];
  const bendConstraints: SerializedBendConstraint[] = [];
  const volumeConstraints: SerializedVolumeConstraint[] = [];

  const uniqueEdges = new Set<string>();
  const edgeToFaces = new Map<string, { f1: number; f2?: number; v2?: number; v3?: number }>();

  for (let f = 0; f < triCount; f++) {
    let raw0 = f * 3;
    let raw1 = f * 3 + 1;
    let raw2 = f * 3 + 2;

    if (indices) {
      raw0 = indices[raw0];
      raw1 = indices[raw1];
      raw2 = indices[raw2];
    }

    const p0 = oldIndexToNewIndex.get(raw0) ?? 0;
    const p1 = oldIndexToNewIndex.get(raw1) ?? 0;
    const p2 = oldIndexToNewIndex.get(raw2) ?? 0;

    const triEdges: [number, number, number][] = [
      [p0, p1, p2],
      [p1, p2, p0],
      [p2, p0, p1]
    ];

    for (const [ea, eb, opposite] of triEdges) {
      if (ea === eb) continue;
      const minE = Math.min(ea, eb);
      const maxE = Math.max(ea, eb);
      const edgeKey = `${minE}_${maxE}`;

      if (!uniqueEdges.has(edgeKey)) {
        uniqueEdges.add(edgeKey);

        const pa = particles[minE].position;
        const pb = particles[maxE].position;
        const dx = pa[0] - pb[0];
        const dy = pa[1] - pb[1];
        const dz = pa[2] - pb[2];
        const restLen = Math.sqrt(dx * dx + dy * dy + dz * dz);

        if (restLen > 1e-6) {
          distanceConstraints.push({
            type: 'distance',
            p1: minE,
            p2: maxE,
            restLength: restLen,
            compliance: 0.001
          });
        }
      }

      // Track adjacent faces for bend constraints
      if (!edgeToFaces.has(edgeKey)) {
        edgeToFaces.set(edgeKey, { f1: f, v2: opposite });
      } else {
        const entry = edgeToFaces.get(edgeKey)!;
        if (entry.f2 === undefined) {
          entry.f2 = f;
          entry.v3 = opposite;

          if (entry.v2 !== undefined && entry.v3 !== undefined && entry.v2 !== entry.v3) {
            // Distance between opposite vertices acts as a stable bend spring
            const pOpp1 = particles[entry.v2].position;
            const pOpp2 = particles[entry.v3].position;
            const bdx = pOpp1[0] - pOpp2[0];
            const bdy = pOpp1[1] - pOpp2[1];
            const bdz = pOpp1[2] - pOpp2[2];
            const bendRest = Math.sqrt(bdx * bdx + bdy * bdy + bdz * bdz);

            if (bendRest > 1e-6) {
              bendConstraints.push({
                type: 'bend',
                p1: minE,
                p2: maxE,
                p3: entry.v2,
                p4: entry.v3,
                restAngle: bendRest,
                compliance: 0.05
              });
            }
          }
        }
      }
    }
  }

  onProgress?.(0.70, `Extracted ${distanceConstraints.length} distance & ${bendConstraints.length} bend constraints...`);

  // 3. Volumetric Constraints if VOLUME profile requested
  let activeProfile = profile;
  let fallbackReason: string | undefined;
  let tetCount = 0;

  if (profile === SimulationMeshProfile.VOLUME) {
    if (!isWatertight) {
      activeProfile = SimulationMeshProfile.SURFACE;
      fallbackReason = 'Mesh is not watertight/manifold. Fallback to SURFACE representation.';
    } else {
      // Add central centroid particle and tetrahedral elements
      let cx = 0, cy = 0, cz = 0;
      for (const p of particles) {
        cx += p.position[0];
        cy += p.position[1];
        cz += p.position[2];
      }
      cx /= particles.length;
      cy /= particles.length;
      cz /= particles.length;

      const centroidIdx = particles.length;
      particles.push({
        id: centroidIdx,
        position: [cx, cy, cz],
        restPosition: [cx, cy, cz],
        mass: 2.0,
        invMass: 0.5
      });

      // Internal distance constraints from surface to centroid
      for (let i = 0; i < centroidIdx; i += Math.max(1, Math.floor(centroidIdx / 40))) {
        const pi = particles[i].position;
        const dx = pi[0] - cx;
        const dy = pi[1] - cy;
        const dz = pi[2] - cz;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        distanceConstraints.push({
          type: 'distance',
          p1: i,
          p2: centroidIdx,
          restLength: dist,
          compliance: 0.005
        });
      }

      // Generate volume constraints for face-centroid tetrahedra
      for (let f = 0; f < Math.min(triCount, 120); f += 2) {
        let raw0 = f * 3;
        let raw1 = f * 3 + 1;
        let raw2 = f * 3 + 2;

        if (indices) {
          raw0 = indices[raw0];
          raw1 = indices[raw1];
          raw2 = indices[raw2];
        }

        const p0 = oldIndexToNewIndex.get(raw0) ?? 0;
        const p1 = oldIndexToNewIndex.get(raw1) ?? 0;
        const p2 = oldIndexToNewIndex.get(raw2) ?? 0;

        if (p0 !== p1 && p1 !== p2 && p2 !== p0) {
          // Volume V = ((p1 - p0) x (p2 - p0)) . (centroid - p0) / 6
          const v0 = particles[p0].position;
          const v1 = particles[p1].position;
          const v2 = particles[p2].position;

          const d1x = v1[0] - v0[0], d1y = v1[1] - v0[1], d1z = v1[2] - v0[2];
          const d2x = v2[0] - v0[0], d2y = v2[1] - v0[1], d2z = v2[2] - v0[2];
          const cx_ = cx - v0[0], cy_ = cy - v0[1], cz_ = cz - v0[2];

          const crossX = d1y * d2z - d1z * d2y;
          const crossY = d1z * d2x - d1x * d2z;
          const crossZ = d1x * d2y - d1y * d2x;

          const vol = Math.abs((crossX * cx_ + crossY * cy_ + crossZ * cz_) / 6.0);

          if (vol > 1e-6) {
            volumeConstraints.push({
              type: 'volume',
              p1: p0,
              p2: p1,
              p3: p2,
              p4: centroidIdx,
              restVolume: vol,
              compliance: 0.001
            });
            tetCount++;
          }
        }
      }
    }
  }

  onProgress?.(1.0, 'Simulation mesh ready.');

  const memoryBytes =
    particles.length * 64 +
    distanceConstraints.length * 32 +
    bendConstraints.length * 48 +
    volumeConstraints.length * 48;

  return {
    type: 'SUCCESS',
    id,
    profile: activeProfile,
    particles,
    distanceConstraints,
    bendConstraints,
    volumeConstraints,
    tetrahedraCount: tetCount,
    memoryBytes,
    fallbackReason
  };
}

// Self-registration if running inside a Web Worker
if (typeof self !== 'undefined' && typeof (self as any).postMessage === 'function') {
  self.onmessage = (e: MessageEvent<WorkerGeneratePayload | WorkerCancelPayload>) => {
    const data = e.data;

    if (data.type === 'CANCEL') {
      activeJobs.delete(data.id);
      return;
    }

    if (data.type === 'GENERATE') {
      activeJobs.add(data.id);
      try {
        const result = processSimulationMesh(
          data.id,
          data.profile,
          data.positions,
          data.indices,
          data.isWatertight,
          (progress, message) => {
            if (activeJobs.has(data.id)) {
              (self as any).postMessage({
                type: 'PROGRESS',
                id: data.id,
                progress,
                message
              });
            }
          }
        );

        if (activeJobs.has(data.id)) {
          (self as any).postMessage(result);
          activeJobs.delete(data.id);
        }
      } catch (err: any) {
        (self as any).postMessage({
          type: 'ERROR',
          id: data.id,
          error: err.message || 'Worker processing failed'
        });
        activeJobs.delete(data.id);
      }
    }
  };
}
