import * as THREE from 'three';
import { GLTFExporter } from 'three-stdlib';

export class SampleAssetGenerator {
  private static exporter = new GLTFExporter();

  /**
   * Exports any Three.js Object3D/Mesh into an ArrayBuffer of a binary GLB.
   */
  static exportToGLB(object: THREE.Object3D): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      this.exporter.parse(
        object,
        (gltf) => {
          if (gltf instanceof ArrayBuffer) {
            resolve(gltf);
          } else {
            // Convert JSON object to buffer if somehow returned as JSON
            const str = JSON.stringify(gltf);
            const buffer = new TextEncoder().encode(str).buffer;
            resolve(buffer);
          }
        },
        (error) => reject(error),
        { binary: true }
      );
    });
  }

  /**
   * Generates a closed, watertight 2-manifold Torus asset (Tests VOLUME profile).
   */
  static async createTorusAsset(): Promise<{ name: string; buffer: ArrayBuffer }> {
    const geometry = new THREE.TorusGeometry(0.8, 0.3, 14, 24);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.3,
      metalness: 0.1
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Watertight_Torus';

    const buffer = await this.exportToGLB(mesh);
    return {
      name: 'watertight_torus.glb',
      buffer
    };
  }

  /**
   * Generates an open-boundary surface sheet (Tests SURFACE profile with distance & bend constraints).
   */
  static async createClothSheetAsset(): Promise<{ name: string; buffer: ArrayBuffer }> {
    const geometry = new THREE.PlaneGeometry(1.8, 1.8, 10, 10);
    // Apply wave displacement
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, Math.sin(x * 2) * 0.2 + Math.cos(y * 2) * 0.15);
    }
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      side: THREE.DoubleSide,
      roughness: 0.6
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Open_Cloth_Sheet';

    const buffer = await this.exportToGLB(mesh);
    return {
      name: 'open_cloth_sheet.glb',
      buffer
    };
  }

  /**
   * Generates a soft manifold sphere (Tests VOLUME profile and tetrahedral volume constraints).
   */
  static async createSoftSphereAsset(): Promise<{ name: string; buffer: ArrayBuffer }> {
    const geometry = new THREE.SphereGeometry(0.75, 14, 14);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      roughness: 0.2,
      metalness: 0.05
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Manifold_Sphere';

    const buffer = await this.exportToGLB(mesh);
    return {
      name: 'manifold_sphere.glb',
      buffer
    };
  }
}
