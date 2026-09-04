import * as THREE from 'three';
import { DeformationDriver, DeformationSignal } from './DeformationDriver';

export class BoneScaleDriver implements DeformationDriver {
  regionId: string;
  strength: number;
  falloff: number;
  
  private bone: THREE.Bone;
  private restScale: THREE.Vector3;
  private currentScale: THREE.Vector3;
  
  // Safe limits
  private minScale = 0.5;
  private maxScale = 2.0;
  
  constructor(regionId: string, bone: THREE.Bone, strength: number = 1.0, falloff: number = 1.0) {
    this.regionId = regionId;
    this.bone = bone;
    this.strength = strength;
    this.falloff = falloff;
    
    // Non-cumulative transform handling
    this.restScale = bone.scale.clone();
    this.currentScale = this.restScale.clone();
  }

  update(signal: DeformationSignal): void {
    // Basic scaling prototype based on signal intensity
    // In a real system, distance from contactPoint would factor in (falloff)
    
    const targetScale = this.restScale.clone();
    const scaleFactor = 1.0 + (signal.intensity * this.strength);
    
    // Apply scale (e.g. bulging uniformly)
    targetScale.multiplyScalar(scaleFactor);
    
    // Clamp
    targetScale.x = THREE.MathUtils.clamp(targetScale.x, this.restScale.x * this.minScale, this.restScale.x * this.maxScale);
    targetScale.y = THREE.MathUtils.clamp(targetScale.y, this.restScale.y * this.minScale, this.restScale.y * this.maxScale);
    targetScale.z = THREE.MathUtils.clamp(targetScale.z, this.restScale.z * this.minScale, this.restScale.z * this.maxScale);

    // Lerp towards target to smooth out jitter
    this.currentScale.lerp(targetScale, 0.2);
    
    // Apply non-cumulative
    this.bone.scale.copy(this.currentScale);
  }

  reset(): void {
    // Rest pose recovery
    this.currentScale.lerp(this.restScale, 0.1);
    this.bone.scale.copy(this.currentScale);
  }
  
  getDebugInfo() {
    return {
      restScale: this.restScale,
      currentScale: this.currentScale
    };
  }
}
