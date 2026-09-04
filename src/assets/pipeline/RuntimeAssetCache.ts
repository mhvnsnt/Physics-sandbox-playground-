import { GLTF } from 'three-stdlib';

export class RuntimeAssetCache {
  private static cache = new Map<string, GLTF>();

  static set(id: string, gltf: GLTF) {
    this.cache.set(id, gltf);
  }

  static get(id: string): GLTF | undefined {
    return this.cache.get(id);
  }

  static has(id: string): boolean {
    return this.cache.has(id);
  }

  static remove(id: string) {
    this.cache.delete(id);
  }

  static clear() {
    this.cache.clear();
  }
}
