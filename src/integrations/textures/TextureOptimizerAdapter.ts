import { WebIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, textureCompress } from '@gltf-transform/functions';
import { OptimizationSettings } from '../../assets/pipeline/OptimizationProfiles';

export class TextureOptimizerAdapter {
  private static io = new WebIO().registerExtensions(KHRONOS_EXTENSIONS);

  static async optimizeBuffer(buffer: ArrayBuffer, settings: OptimizationSettings): Promise<ArrayBuffer> {
    if (!settings.compressTextures) {
      return buffer;
    }

    try {
      const document = await this.io.readBinary(new Uint8Array(buffer));
      
      const transforms = [];

      // 1. Deduplicate textures (and other data)
      transforms.push(dedup());
      
      // 2. Resize oversized textures
      // A common mobile/web target is max 2048x2048
      const maxTexSize = settings.maxTextureSize || 2048;
      
      // We can compress and resize simultaneously using textureCompress.
      // In the browser (without an encoder like sharp), it uses the native Image/Canvas API.
      transforms.push(textureCompress({ 
        resize: [maxTexSize, maxTexSize],
        targetFormat: 'webp' // converts textures to WebP using the browser's native capabilities
      }));

      // 3. (Future) KTX2 / BasisU compression
      // To compress textures to KTX2 in the browser, we would use an encoder:
      // transforms.push(textureCompress({ encoder: basisuEncoder, targetFormat: 'ktx2' }));
      
      await document.transform(...transforms);
      
      const optimized = await this.io.writeBinary(document);
      return optimized.buffer;
    } catch (e) {
      console.warn("TextureOptimizerAdapter failed to optimize textures, returning original buffer.", e);
      return buffer; // Safe fallback
    }
  }
}
