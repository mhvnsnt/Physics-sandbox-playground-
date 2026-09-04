import * as THREE from 'three';

/**
 * Validated configuration for DeformableAperture physics collider.
 * Internal representation clearly distinguishes radius and halfHeight.
 */
export interface ApertureConfig {
  id: string;
  radius: number;       // Cylindrical cross-section radius (> 1e-4)
  halfHeight: number;   // Cylindrical half-height (> 1e-4)
  position: [number, number, number];
  rotation: [number, number, number];
  boneUuid?: string;
  restRadius: number;
  maxRadius: number;
  elasticity: number;
}

export type ValidationResult<T> =
  | { valid: true; config: T; reason?: undefined }
  | { valid: false; reason: string; config?: undefined };

export interface ValidatedContactParameters {
  restitution: number;
  friction: number;
}

export interface ValidatedStiffnessDamping {
  stiffness: number;
  damping: number;
}

export interface ValidatedRigidBodyProps {
  position: [number, number, number];
  type: 'dynamic' | 'fixed' | 'kinematicPosition' | 'kinematicVelocity';
  mass: number;
  restitution: number;
  friction: number;
  linearDamping: number;
  angularDamping: number;
  enabledRotations: [boolean, boolean, boolean];
}

/**
 * Strict validator and normalization boundary for Rapier and Jolt WASM runtimes.
 *
 * WASM SAFETY RULE:
 * No raw, model-derived or user-input value may directly enter Rapier or Jolt.
 * All values crossing into WASM must pass through this single centralized validation boundary.
 */
export class ColliderValidator {
  /**
   * Returns true if value is a finite number greater than or equal to a minimum threshold.
   */
  static isPositiveFinite(val: unknown, min: number = 1e-4): val is number {
    return typeof val === 'number' && Number.isFinite(val) && val >= min;
  }

  /**
   * Returns true if value is a finite number.
   */
  static isFiniteNumber(val: unknown): val is number {
    return typeof val === 'number' && Number.isFinite(val);
  }

  /**
   * Validates and clamps a scale factor.
   */
  static validateScale(scale: unknown, fallback: number = 1.0): number {
    if (!this.isFiniteNumber(scale) || scale <= 1e-4) {
      return fallback;
    }
    return Math.max(1e-4, Math.min(1e3, scale));
  }

  /**
   * Validates and clamps a mass value.
   */
  static validateMass(mass: unknown, fallback: number = 1.0): number {
    if (!this.isFiniteNumber(mass) || mass <= 1e-4) {
      return fallback;
    }
    return Math.max(1e-4, Math.min(1e5, mass));
  }

  /**
   * Validates a 3-component position or vector.
   */
  static validateVector3(
    v: unknown,
    fallback: [number, number, number] = [0, 0, 0]
  ): [number, number, number] {
    if (!v) return fallback;
    if (Array.isArray(v) && v.length >= 3) {
      const x = this.isFiniteNumber(v[0]) ? v[0] : fallback[0];
      const y = this.isFiniteNumber(v[1]) ? v[1] : fallback[1];
      const z = this.isFiniteNumber(v[2]) ? v[2] : fallback[2];
      return [
        Math.max(-1e4, Math.min(1e4, x)),
        Math.max(-1e4, Math.min(1e4, y)),
        Math.max(-1e4, Math.min(1e4, z)),
      ];
    }
    if (typeof v === 'object' && 'x' in (v as any) && 'y' in (v as any) && 'z' in (v as any)) {
      const obj = v as { x: unknown; y: unknown; z: unknown };
      const x = this.isFiniteNumber(obj.x) ? (obj.x as number) : fallback[0];
      const y = this.isFiniteNumber(obj.y) ? (obj.y as number) : fallback[1];
      const z = this.isFiniteNumber(obj.z) ? (obj.z as number) : fallback[2];
      return [
        Math.max(-1e4, Math.min(1e4, x)),
        Math.max(-1e4, Math.min(1e4, y)),
        Math.max(-1e4, Math.min(1e4, z)),
      ];
    }
    return fallback;
  }

  /**
   * Validates and normalizes a quaternion.
   */
  static validateQuaternion(
    q: unknown,
    fallback: [number, number, number, number] = [0, 0, 0, 1]
  ): [number, number, number, number] {
    if (!q || typeof q !== 'object') return fallback;
    const { x, y, z, w } = q as any;
    if (
      !this.isFiniteNumber(x) ||
      !this.isFiniteNumber(y) ||
      !this.isFiniteNumber(z) ||
      !this.isFiniteNumber(w)
    ) {
      return fallback;
    }
    const lenSq = x * x + y * y + z * z + w * w;
    if (lenSq < 1e-6 || !Number.isFinite(lenSq)) {
      return fallback;
    }
    const invLen = 1.0 / Math.sqrt(lenSq);
    return [x * invLen, y * invLen, z * invLen, w * invLen];
  }

  /**
   * Validates linear or angular velocity.
   */
  static validateVelocity(
    vel: unknown,
    fallback: [number, number, number] = [0, 0, 0]
  ): [number, number, number] {
    return this.validateVector3(vel, fallback);
  }

  /**
   * Validates stiffness and damping for spring/PBD constraints.
   */
  static validateStiffnessDamping(
    stiffness: unknown,
    damping: unknown,
    defaultStiffness: number = 100,
    defaultDamping: number = 10
  ): ValidatedStiffnessDamping {
    const s = this.isFiniteNumber(stiffness) && (stiffness as number) >= 0
      ? Math.min(1e6, stiffness as number)
      : defaultStiffness;
    const d = this.isFiniteNumber(damping) && (damping as number) >= 0
      ? Math.min(1e4, damping as number)
      : defaultDamping;
    return { stiffness: s, damping: d };
  }

  /**
   * Validates joint limits ensuring min <= max and values are finite.
   */
  static validateJointLimits(
    min: unknown,
    max: unknown,
    defaultMin: number = -Math.PI / 4,
    defaultMax: number = Math.PI / 4
  ): [min: number, max: number] {
    const valMin = this.isFiniteNumber(min) ? (min as number) : defaultMin;
    const valMax = this.isFiniteNumber(max) ? (max as number) : defaultMax;
    return [Math.min(valMin, valMax), Math.max(valMin, valMax)];
  }

  /**
   * Validates contact parameters (restitution and friction).
   */
  static validateContactParameters(
    restitution: unknown,
    friction: unknown
  ): ValidatedContactParameters {
    const r = this.isFiniteNumber(restitution)
      ? Math.max(0, Math.min(1.0, restitution as number))
      : 0.2;
    const f = this.isFiniteNumber(friction)
      ? Math.max(0, Math.min(10.0, friction as number))
      : 0.7;
    return { restitution: r, friction: f };
  }

  /**
   * Normalizes and validates capsule collider arguments.
   * Rapier capsule contract: [halfHeight: number, radius: number]
   */
  static toCapsuleColliderArgs(
    rawHalfHeight: unknown,
    rawRadius: unknown,
    scale: number = 1.0
  ): [halfHeight: number, radius: number] {
    const safeScale = this.validateScale(scale, 1.0);
    const halfHeight = this.isPositiveFinite(rawHalfHeight, 1e-4)
      ? (rawHalfHeight as number) * safeScale
      : 0.5 * safeScale;
    const radius = this.isPositiveFinite(rawRadius, 1e-4)
      ? (rawRadius as number) * safeScale
      : 0.2 * safeScale;

    return [
      Math.max(1e-3, Math.min(1e3, halfHeight)),
      Math.max(1e-3, Math.min(1e3, radius)),
    ];
  }

  /**
   * Normalizes and validates cuboid (box) collider arguments.
   * Rapier cuboid contract: [halfExtentsX: number, halfExtentsY: number, halfExtentsZ: number]
   */
  static toCuboidColliderArgs(
    rawHx: unknown,
    rawHy: unknown,
    rawHz: unknown,
    scale: number = 1.0
  ): [hx: number, hy: number, hz: number] {
    const safeScale = this.validateScale(scale, 1.0);
    const hx = this.isPositiveFinite(rawHx, 1e-4) ? (rawHx as number) * safeScale : 0.5 * safeScale;
    const hy = this.isPositiveFinite(rawHy, 1e-4) ? (rawHy as number) * safeScale : 0.5 * safeScale;
    const hz = this.isPositiveFinite(rawHz, 1e-4) ? (rawHz as number) * safeScale : 0.5 * safeScale;

    return [
      Math.max(1e-3, Math.min(1e3, hx)),
      Math.max(1e-3, Math.min(1e3, hy)),
      Math.max(1e-3, Math.min(1e3, hz)),
    ];
  }

  /**
   * Normalizes and validates ball (sphere) collider arguments.
   */
  static toBallColliderArgs(rawRadius: unknown, scale: number = 1.0): [radius: number] {
    const safeScale = this.validateScale(scale, 1.0);
    const radius = this.isPositiveFinite(rawRadius, 1e-4)
      ? (rawRadius as number) * safeScale
      : 0.5 * safeScale;
    return [Math.max(1e-3, Math.min(1e3, radius))];
  }

  /**
   * Validates full ApertureConfig input before creating Rapier RigidBody or CylinderCollider.
   */
  static validateApertureConfig(input: Partial<ApertureConfig>): ValidationResult<ApertureConfig> {
    if (!input) {
      return { valid: false, reason: 'Input configuration is null or undefined' };
    }

    if (!input.id || typeof input.id !== 'string') {
      return { valid: false, reason: `Invalid aperture id: "${input.id}"` };
    }

    // 1. Validate Radius
    const rawRadius = input.radius !== undefined ? input.radius : input.restRadius;
    if (!this.isPositiveFinite(rawRadius, 1e-4)) {
      return {
        valid: false,
        reason: `Aperture radius must be a finite positive number > 0. Received: ${rawRadius}`,
      };
    }

    // 2. Validate Half-Height
    const rawHalfHeight = input.halfHeight !== undefined ? input.halfHeight : 0.05;
    if (!this.isPositiveFinite(rawHalfHeight, 1e-4)) {
      return {
        valid: false,
        reason: `Aperture halfHeight must be a finite positive number > 0. Received: ${rawHalfHeight}`,
      };
    }

    // 3. Validate Position
    if (input.position !== undefined) {
      if (
        !Array.isArray(input.position) ||
        input.position.length < 3 ||
        !input.position.every((n) => typeof n === 'number' && Number.isFinite(n))
      ) {
        return {
          valid: false,
          reason: `Aperture position contains non-finite or invalid coordinates: ${JSON.stringify(input.position)}`,
        };
      }
    }
    const pos = (input.position as [number, number, number]) || [0, 0, 0];

    // 4. Validate Rotation
    if (input.rotation !== undefined) {
      if (
        !Array.isArray(input.rotation) ||
        input.rotation.length < 3 ||
        !input.rotation.every((n) => typeof n === 'number' && Number.isFinite(n))
      ) {
        return {
          valid: false,
          reason: `Aperture rotation contains non-finite or invalid coordinates: ${JSON.stringify(input.rotation)}`,
        };
      }
    }
    const rot = (input.rotation as [number, number, number]) || [0, 0, 0];

    // 5. Validate rest/max radius bounds
    const rest = this.isPositiveFinite(input.restRadius) ? input.restRadius : rawRadius;
    const max = this.isPositiveFinite(input.maxRadius)
      ? Math.max(input.maxRadius, rest)
      : Math.max(0.6, rest);
    const elasticity = this.isPositiveFinite(input.elasticity) ? input.elasticity : 50;

    const validatedConfig: ApertureConfig = {
      id: input.id,
      radius: rawRadius,
      halfHeight: rawHalfHeight,
      position: pos,
      rotation: rot,
      boneUuid: input.boneUuid,
      restRadius: rest,
      maxRadius: max,
      elasticity,
    };

    return { valid: true, config: validatedConfig };
  }

  /**
   * Adapter for @react-three/rapier CylinderCollider.
   * Rapier contract: [halfHeight: number, radius: number]
   */
  static toCylinderColliderArgs(config: ApertureConfig): [halfHeight: number, radius: number] {
    const halfHeight = Math.max(1e-3, config.halfHeight);
    const radius = Math.max(1e-3, config.radius);
    return [halfHeight, radius];
  }
}

/**
 * Universal alias ensuring consistent terminology across WASM validation boundaries.
 */
export const WasmBoundaryValidator = ColliderValidator;
