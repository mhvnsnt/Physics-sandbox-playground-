import { MaterialImpactEvent } from './MaterialImpactEvent';
import { WaterImpactResolver } from '../water/WaterImpactResolver';

export class MaterialImpactResolver {
  private waterResolver = new WaterImpactResolver();
  
  resolve(event: MaterialImpactEvent) {
    switch (event.materialType) {
      case 'WATER':
        return this.waterResolver.resolve(event);
      case 'MUD':
        // return this.mudResolver.resolve(event);
        break;
      case 'SNOW':
        // return this.snowResolver.resolve(event);
        break;
      case 'SLIME':
        // return this.slimeResolver.resolve(event);
        break;
      default:
        break;
    }
  }
}
