import { Vector3 } from 'three';

export type MaterialType = 'WATER' | 'MUD' | 'SNOW' | 'SLIME' | 'LASSO';

export interface MaterialImpactEvent {
  materialId: string;
  materialType: MaterialType;

  position: Vector3;
  normal: Vector3;

  incomingVelocity: Vector3;
  impactSpeed: number;

  mass: number;
  contactArea: number;

  targetAssetId?: string;
  targetSurfaceId?: string;
}
