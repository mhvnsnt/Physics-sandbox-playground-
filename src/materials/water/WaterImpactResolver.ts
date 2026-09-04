import { MaterialImpactEvent } from '../core/MaterialImpactEvent';
import { WaterFragmentGenerator } from './WaterFragmentGenerator';

export class WaterImpactResolver {
  private fragmentGenerator = new WaterFragmentGenerator();
  
  resolve(event: MaterialImpactEvent) {
    // Generate fragments based on impact energy
    this.fragmentGenerator.generateFragments(event);
  }
}
