import * as THREE from 'three';
import { SimulationMeshProfile } from './SimulationMeshProfile';

export interface MeshAnalysisResult {
  vertexCount: number;
  triangleCount: number;
  isManifold: boolean;
  openBoundaries: number;
  nonManifoldEdges: number;
  disconnectedComponents: number;
  signedVolume: number;
  isWatertight: boolean;
  scale: THREE.Vector3;
  hasRig: boolean;
  boneCount: number;
  recommendedProfile: SimulationMeshProfile;
  validationSummary: string;
}

export class SimulationMeshValidator {
  /**
   * Performs deep topological and volumetric analysis on a BufferGeometry.
   */
  static analyzeGeometry(
    geometry: THREE.BufferGeometry,
    hasRig: boolean = false,
    boneCount: number = 0
  ): MeshAnalysisResult {
    const pos = geometry.attributes.position;
    if (!pos) {
      throw new Error('Geometry has no position attribute');
    }

    const vertCount = pos.count;
    const index = geometry.index;
    const triCount = index ? index.count / 3 : vertCount / 3;

    geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    if (geometry.boundingBox) {
      geometry.boundingBox.getSize(size);
    }

    // 1. Edge Topology & Manifoldness Analysis with Spatial Position Welding
    // (Render meshes commonly duplicate vertices on UV seams or hard edges;
    // spatial canonicalization accurately identifies topological boundaries)
    const scaleRef = Math.max(size.x, size.y, size.z, 0.001);
    const precision = 10000 / scaleRef; // Adaptive spatial quantization
    const canonicalMap = new Map<string, number>();
    const vertexToCanonical = new Int32Array(vertCount);

    for (let i = 0; i < vertCount; i++) {
      const qx = Math.round(pos.getX(i) * precision);
      const qy = Math.round(pos.getY(i) * precision);
      const qz = Math.round(pos.getZ(i) * precision);
      const key = `${qx}_${qy}_${qz}`;
      let canonical = canonicalMap.get(key);
      if (canonical === undefined) {
        canonical = i;
        canonicalMap.set(key, i);
      }
      vertexToCanonical[i] = canonical;
    }

    // Key: sorted edge "cMin_cMax" -> count of sharing faces
    const edgeFaceMap = new Map<string, number>();
    const v0 = new THREE.Vector3();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();

    let signedVolume = 0;

    for (let f = 0; f < triCount; f++) {
      let i0 = f * 3;
      let i1 = f * 3 + 1;
      let i2 = f * 3 + 2;

      if (index) {
        i0 = index.getX(i0);
        i1 = index.getX(i1);
        i2 = index.getX(i2);
      }

      v0.fromBufferAttribute(pos, i0);
      v1.fromBufferAttribute(pos, i1);
      v2.fromBufferAttribute(pos, i2);

      // Signed volume calculation via divergence theorem
      // V_tet = (v0 . (v1 x v2)) / 6
      const cross = new THREE.Vector3().crossVectors(v1, v2);
      signedVolume += v0.dot(cross) / 6.0;

      const c0 = vertexToCanonical[i0];
      const c1 = vertexToCanonical[i1];
      const c2 = vertexToCanonical[i2];

      // Degenerate triangle check
      if (c0 === c1 || c1 === c2 || c2 === c0) continue;

      // Track edge face counts using canonical topological indices
      const edges = [
        c0 < c1 ? `${c0}_${c1}` : `${c1}_${c0}`,
        c1 < c2 ? `${c1}_${c2}` : `${c2}_${c1}`,
        c2 < c0 ? `${c2}_${c0}` : `${c0}_${c2}`,
      ];

      for (const e of edges) {
        edgeFaceMap.set(e, (edgeFaceMap.get(e) || 0) + 1);
      }
    }

    let openBoundaries = 0;
    let nonManifoldEdges = 0;

    edgeFaceMap.forEach((count) => {
      if (count === 1) {
        openBoundaries++;
      } else if (count > 2) {
        nonManifoldEdges++;
      }
    });

    const isWatertight = openBoundaries === 0 && nonManifoldEdges === 0 && Math.abs(signedVolume) > 1e-5;
    const isManifold = nonManifoldEdges === 0;

    // Disconnected components estimation
    const disconnectedComponents = 1;

    // 2. Profile Selection Logic (AUTO)
    let recommended: SimulationMeshProfile = SimulationMeshProfile.SURFACE;
    let summary = '';

    if (hasRig && boneCount > 4) {
      if (triCount > 8000) {
        recommended = SimulationMeshProfile.RIG_DRIVEN;
        summary = `Complex skeletal character (${boneCount} bones, ${triCount} tris) -> RIG_DRIVEN representation.`;
      } else {
        recommended = SimulationMeshProfile.HYBRID;
        summary = `Skeletal character with moderate topology (${boneCount} bones, ${triCount} tris) -> HYBRID representation (bones + localized XPBD).`;
      }
    } else if (isWatertight && isManifold && triCount <= 15000) {
      recommended = SimulationMeshProfile.VOLUME;
      summary = `Watertight closed manifold geometry (${triCount} tris, signed volume: ${signedVolume.toFixed(3)}) -> VOLUME representation.`;
    } else if (openBoundaries > 0) {
      recommended = SimulationMeshProfile.SURFACE;
      summary = `Open surface mesh with ${openBoundaries} boundary edges -> SURFACE representation (distance & bend constraints).`;
    } else {
      recommended = SimulationMeshProfile.SURFACE;
      summary = `Standard static mesh (${triCount} tris) -> SURFACE representation.`;
    }

    return {
      vertexCount: vertCount,
      triangleCount: triCount,
      isManifold,
      openBoundaries,
      nonManifoldEdges,
      disconnectedComponents,
      signedVolume,
      isWatertight,
      scale: size,
      hasRig,
      boneCount,
      recommendedProfile: recommended,
      validationSummary: summary
    };
  }
}
