import * as THREE from 'three';

export interface ClosestPointQueryResult {
  point: THREE.Vector3;
  distance: number;
  faceIndex: number;
  normal: THREE.Vector3;
}

export interface RayQueryResult {
  point: THREE.Vector3;
  distance: number;
  faceIndex: number;
  faceNormal: THREE.Vector3;
}

export interface NearestTriangleQueryResult {
  faceIndex: number;
  a: THREE.Vector3;
  b: THREE.Vector3;
  c: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
}

export interface SurfaceNormalQueryResult {
  normal: THREE.Vector3;
  faceIndex: number;
}

export interface TriangleIntersectionResult {
  intersects: boolean;
  point?: THREE.Vector3;
  normal?: THREE.Vector3;
  depth?: number;
}

export interface SweptSphereQueryResult {
  hit: boolean;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  fraction: number;
  distance: number;
}

export interface BVHStats {
  meshes: number;
  triangles: number;
  buildTimeMs: number;
  queryCount: number;
  averageQueryTimeMs: number;
  cacheHits: number;
  cacheMisses: number;
}
