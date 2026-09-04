import { MaterialImpactEvent } from './MaterialImpactEvent';
import { MaterialImpactResolver } from './MaterialImpactResolver';
import { WaterDropletSystem } from '../water/WaterDropletSystem';
import { SurfaceWetnessSystem } from '../surface/SurfaceWetnessSystem';

export class MaterialRuntime {
  private static instance: MaterialRuntime;
  
  public impactResolver = new MaterialImpactResolver();
  public waterDropletSystem = new WaterDropletSystem();
  public surfaceWetnessSystem = new SurfaceWetnessSystem();

  private constructor() {}

  static getInstance(): MaterialRuntime {
    if (!this.instance) {
      this.instance = new MaterialRuntime();
    }
    return this.instance;
  }

  handleImpact(event: MaterialImpactEvent) {
    this.impactResolver.resolve(event);
  }

  update(dt: number) {
    this.waterDropletSystem.update(dt);
    this.surfaceWetnessSystem.update(dt);
  }
}
