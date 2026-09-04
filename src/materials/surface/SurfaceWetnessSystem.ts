import { Vector3 } from 'three';

export interface WetNode {
  position: Vector3;
  normal: Vector3;
  surfaceId: string;
  intensity: number; // 0.0 to 1.0
  radius: number;
}

export class SurfaceWetnessSystem {
  private wetNodes: WetNode[] = [];

  addWetness(position: Vector3, normal: Vector3, surfaceId: string, amount: number) {
    // See if we can merge with an existing node
    let merged = false;
    for (const node of this.wetNodes) {
      if (node.surfaceId === surfaceId && node.position.distanceToSquared(position) < 0.04) {
        node.intensity = Math.min(1.0, node.intensity + amount);
        merged = true;
        break;
      }
    }
    
    if (!merged) {
      if (this.wetNodes.length < 1900) this.wetNodes.push({
        position: position.clone(),
        normal: normal.clone(),
        surfaceId,
        intensity: amount,
        radius: 0.1
      });
    }
  }
  
  getNodes(): WetNode[] {
    return this.wetNodes;
  }

  update(dt: number) {
    // Evaporate wetness over time
    const evaporationRate = 0.02 * dt;
    for (let i = this.wetNodes.length - 1; i >= 0; i--) {
      this.wetNodes[i].intensity -= evaporationRate;
      if (this.wetNodes[i].intensity <= 0) {
        this.wetNodes.splice(i, 1);
      }
    }
  }
}
