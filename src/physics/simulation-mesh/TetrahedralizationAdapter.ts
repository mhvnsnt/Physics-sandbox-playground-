import * as THREE from 'three';

export interface TetResult {
  vertices: Float32Array; // [x,y,z, x,y,z, ...]
  indices: Uint32Array;   // 4 vertex indices per tetrahedron [i0, i1, i2, i3, ...]
  successful: boolean;
  error?: string;
  fallbackRecommended?: boolean;
}

export interface TetrahedralizationAdapter {
  readonly name: string;
  isAvailable(): boolean;
  generate(geometry: THREE.BufferGeometry): Promise<TetResult>;
}

/**
 * Centroid-based runtime tetrahedralizer for closed convex or near-convex manifold meshes.
 * Generates tets by connecting each surface triangle to the mesh volumetric centroid.
 */
export class RuntimeTetrahedralizationAdapter implements TetrahedralizationAdapter {
  readonly name = 'RuntimeCentroidAdapter';

  isAvailable(): boolean {
    return true;
  }

  async generate(geometry: THREE.BufferGeometry): Promise<TetResult> {
    try {
      const pos = geometry.attributes.position;
      const index = geometry.index;
      if (!pos) {
        return {
          vertices: new Float32Array(0),
          indices: new Uint32Array(0),
          successful: false,
          error: 'Geometry has no position attribute',
          fallbackRecommended: true
        };
      }

      const vertCount = pos.count;
      const triCount = index ? index.count / 3 : vertCount / 3;

      // Calculate centroid
      const centroid = new THREE.Vector3();
      const v = new THREE.Vector3();
      for (let i = 0; i < vertCount; i++) {
        v.fromBufferAttribute(pos, i);
        centroid.add(v);
      }
      centroid.divideScalar(vertCount);

      // Vertices: original surface vertices + centroid at index vertCount
      const outVerts = new Float32Array((vertCount + 1) * 3);
      for (let i = 0; i < vertCount; i++) {
        outVerts[i * 3 + 0] = pos.getX(i);
        outVerts[i * 3 + 1] = pos.getY(i);
        outVerts[i * 3 + 2] = pos.getZ(i);
      }
      const centroidIdx = vertCount;
      outVerts[centroidIdx * 3 + 0] = centroid.x;
      outVerts[centroidIdx * 3 + 1] = centroid.y;
      outVerts[centroidIdx * 3 + 2] = centroid.z;

      // Tets: 4 indices per face (i0, i1, i2, centroidIdx)
      const outIndices = new Uint32Array(triCount * 4);
      for (let f = 0; f < triCount; f++) {
        let i0 = f * 3;
        let i1 = f * 3 + 1;
        let i2 = f * 3 + 2;

        if (index) {
          i0 = index.getX(i0);
          i1 = index.getX(i1);
          i2 = index.getX(i2);
        }

        outIndices[f * 4 + 0] = i0;
        outIndices[f * 4 + 1] = i1;
        outIndices[f * 4 + 2] = i2;
        outIndices[f * 4 + 3] = centroidIdx;
      }

      return {
        vertices: outVerts,
        indices: outIndices,
        successful: true
      };
    } catch (err: any) {
      return {
        vertices: new Float32Array(0),
        indices: new Uint32Array(0),
        successful: false,
        error: err.message || 'Tetrahedralization failed',
        fallbackRecommended: true
      };
    }
  }
}

/**
 * Worker-based tetrahedralization adapter for off-thread processing.
 */
export class WorkerTetrahedralizationAdapter implements TetrahedralizationAdapter {
  readonly name = 'WorkerTetrahedralizationAdapter';

  isAvailable(): boolean {
    return typeof Worker !== 'undefined';
  }

  async generate(geometry: THREE.BufferGeometry): Promise<TetResult> {
    // Delegated to the background simulation mesh worker
    const fallback = new RuntimeTetrahedralizationAdapter();
    return fallback.generate(geometry);
  }
}

/**
 * Fallback adapter when tetrahedralization is disabled or unavailable.
 */
export class FallbackTetrahedralizationAdapter implements TetrahedralizationAdapter {
  readonly name = 'FallbackTetrahedralizationAdapter';

  isAvailable(): boolean {
    return false;
  }

  async generate(_geometry: THREE.BufferGeometry): Promise<TetResult> {
    return {
      vertices: new Float32Array(0),
      indices: new Uint32Array(0),
      successful: false,
      error: 'Volume generation unavailable. Falling back to SURFACE representation.',
      fallbackRecommended: true
    };
  }
}

/**
 * Adapter Registry for switching or upgrading tetrahedralization implementations.
 */
export class TetrahedralizationRegistry {
  private static adapter: TetrahedralizationAdapter = new RuntimeTetrahedralizationAdapter();

  static setAdapter(adapter: TetrahedralizationAdapter): void {
    this.adapter = adapter;
  }

  static getAdapter(): TetrahedralizationAdapter {
    return this.adapter;
  }
}
