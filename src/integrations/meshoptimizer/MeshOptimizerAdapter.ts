import { WebIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import { simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { OptimizationSettings } from '../../assets/pipeline/OptimizationProfiles';

export class MeshOptimizerAdapter {
  private static ready = false;
  private static io = new WebIO().registerExtensions(KHRONOS_EXTENSIONS);

  static async initialize() {
    if (this.ready) return;
    await MeshoptSimplifier.ready;
    this.ready = true;
  }

  static async optimizeBuffer(buffer: ArrayBuffer, settings: OptimizationSettings): Promise<ArrayBuffer> {
    if (!settings.simplify && !settings.weld) {
      return buffer;
    }

    await this.initialize();
    
    try {
      const document = await this.io.readBinary(new Uint8Array(buffer));
      
      const transforms = [];

      if (settings.weld) {
        transforms.push(weld());
      }
      
      if (settings.simplify) {
        transforms.push(simplify({ 
          simplifier: MeshoptSimplifier, 
          ratio: settings.simplifyRatio,
          error: settings.simplifyError
        }));
      }

      await document.transform(...transforms);
      
      const optimized = await this.io.writeBinary(document);
      return optimized.buffer;
    } catch (e) {
      console.warn("MeshOptimizerAdapter failed to optimize, returning original buffer.", e);
      return buffer; // Safe fallback
    }
  }
}
