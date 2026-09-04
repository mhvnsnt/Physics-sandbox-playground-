import { GLTFLoader, GLTF } from 'three-stdlib';
import { AssetValidation, ValidationResult } from './AssetValidation';
import { AssetAnalysis, AssetMetrics } from './AssetAnalysis';
import { OptimizationProfile, OptimizationSettings, Profiles } from './OptimizationProfiles';
import { MeshOptimizerAdapter } from '../../integrations/meshoptimizer/MeshOptimizerAdapter';

import { TextureOptimizerAdapter } from '../../integrations/textures/TextureOptimizerAdapter';

export interface ProcessedAsset {
  id: string;
  originalBuffer: ArrayBuffer;
  optimizedBuffer: ArrayBuffer;
  gltf: GLTF;
  metrics: AssetMetrics;
  validation: ValidationResult;
}

export class AssetPipeline {
  private static loader = new GLTFLoader();

  static async process(
    id: string,
    buffer: ArrayBuffer, 
    profile: OptimizationProfile = 'web'
  ): Promise<ProcessedAsset> {
    
    const settings = Profiles[profile];
    
    // 1. Optimize the ArrayBuffer (using gltf-transform + meshoptimizer adapter)
    let optimizedBuffer = await MeshOptimizerAdapter.optimizeBuffer(buffer, settings);

    // 1.5 Optimize textures
    optimizedBuffer = await TextureOptimizerAdapter.optimizeBuffer(optimizedBuffer, settings);

    // 2. Parse the optimized GLB
    const gltf = await this.parseBuffer(optimizedBuffer);

    // 3. Analyze
    const metrics = AssetAnalysis.analyzeGLTF(gltf);

    // 4. Validate
    const validation = AssetValidation.validate(gltf);

    if (!validation.valid) {
      // Fallback: If optimization broke the asset, try parsing the original
      console.warn(`[AssetPipeline] Optimization broke asset ${id}. Falling back to original.`, validation.errors);
      const originalGltf = await this.parseBuffer(buffer);
      const originalValidation = AssetValidation.validate(originalGltf);
      
      if (!originalValidation.valid) {
        throw new Error(`Asset ${id} failed validation even without optimization: ${originalValidation.errors.join(', ')}`);
      }
      
      return {
        id,
        originalBuffer: buffer,
        optimizedBuffer: buffer,
        gltf: originalGltf,
        metrics: AssetAnalysis.analyzeGLTF(originalGltf),
        validation: originalValidation
      };
    }

    return {
      id,
      originalBuffer: buffer,
      optimizedBuffer,
      gltf,
      metrics,
      validation
    };
  }

  private static parseBuffer(buffer: ArrayBuffer): Promise<GLTF> {
    return new Promise((resolve, reject) => {
      this.loader.parse(buffer, '', resolve, (e) => reject(new Error(e.message || 'GLTFLoader error')));
    });
  }
}
