import { DeformableAperture } from './apertures/DeformableAperture';
import { InteractionTool } from './tools/InteractionTool';

/**
 * InteractionRuntime coordinates the physics-based contacts between tools and deformable regions.
 * It sits underneath the SceneRuntime and AssetLibrary, listening to Rapier physics events
 * and dispatching morphological changes to active CharacterRuntimes.
 */
export class InteractionRuntime {
  public activeTools: Map<string, any> = new Map();
  public activeApertures: Map<string, any> = new Map();

  // Future integration point for resolving multi-contact physics states
  public resolveContacts(delta: number) {
    // 1. Gather sensor events from Apertures
    // 2. Query nearest ToolSegments
    // 3. Dispatch radial deformation forces
  }
}
