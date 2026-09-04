import * as THREE from 'three';
import { SimulationMesh, Particle } from '../deformable/SimulationMesh';

export interface VertexBinding {
  particleIndex: number;
  restOffset: THREE.Vector3;
  weight: number;
}

export class DeformationMapping {
  private basePositions: Float32Array;
  private bindings: VertexBinding[] = [];
  public readonly geometry: THREE.BufferGeometry;

  constructor(geometry: THREE.BufferGeometry) {
    this.geometry = geometry;
    const pos = geometry.attributes.position;
    if (!pos) {
      throw new Error('Geometry missing position attribute');
    }
    // Store pristine copy of original base positions
    this.basePositions = new Float32Array(pos.array);
  }

  /**
   * Binds each render vertex to its nearest simulation particle.
   */
  bindNearestParticle(simulationMesh: SimulationMesh): void {
    const pos = this.geometry.attributes.position;
    const vertCount = pos.count;
    this.bindings = new Array(vertCount);

    const particles = simulationMesh.particles;
    if (particles.length === 0) return;

    const vPos = new THREE.Vector3();

    for (let i = 0; i < vertCount; i++) {
      vPos.set(
        this.basePositions[i * 3 + 0],
        this.basePositions[i * 3 + 1],
        this.basePositions[i * 3 + 2]
      );

      let nearestIdx = 0;
      let minDistanceSq = Infinity;

      for (let p = 0; p < particles.length; p++) {
        const distSq = vPos.distanceToSquared(particles[p].restPosition);
        if (distSq < minDistanceSq) {
          minDistanceSq = distSq;
          nearestIdx = p;
        }
      }

      const restOffset = new THREE.Vector3().subVectors(
        vPos,
        particles[nearestIdx].restPosition
      );

      this.bindings[i] = {
        particleIndex: nearestIdx,
        restOffset,
        weight: 1.0
      };
    }
  }

  /**
   * Applies XPBD particle displacements to the render geometry.
   * Modifies buffer attribute with blendWeight without corrupting pristine base geometry.
   */
  applyDeformation(simulationMesh: SimulationMesh, blendWeight: number = 1.0): void {
    const posAttr = this.geometry.attributes.position;
    const currentArray = posAttr.array as Float32Array;
    const particles = simulationMesh.particles;

    for (let i = 0; i < this.bindings.length; i++) {
      const b = this.bindings[i];
      if (!b) continue;

      const p = particles[b.particleIndex];
      if (!p) continue;

      // Particle displacement: delta = p.position - p.restPosition
      const dx = (p.position.x - p.restPosition.x) * blendWeight;
      const dy = (p.position.y - p.restPosition.y) * blendWeight;
      const dz = (p.position.z - p.restPosition.z) * blendWeight;

      currentArray[i * 3 + 0] = this.basePositions[i * 3 + 0] + dx;
      currentArray[i * 3 + 1] = this.basePositions[i * 3 + 1] + dy;
      currentArray[i * 3 + 2] = this.basePositions[i * 3 + 2] + dz;
    }

    posAttr.needsUpdate = true;
  }

  /**
   * Resets render mesh vertices back to base rest positions.
   */
  reset(): void {
    const posAttr = this.geometry.attributes.position;
    const currentArray = posAttr.array as Float32Array;
    currentArray.set(this.basePositions);
    posAttr.needsUpdate = true;
  }

  dispose(): void {
    this.reset();
    this.bindings = [];
  }
}
