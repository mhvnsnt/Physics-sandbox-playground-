import {
  PhysicsResourceRegistry,
  PhysicsResourceType,
  PhysicsResourceRecord,
} from './PhysicsResourceRegistry';

export type SubsystemMountStage =
  | 'IDLE'
  | 'PREPARE'
  | 'VALIDATE'
  | 'ALLOCATE'
  | 'REGISTER'
  | 'ACTIVATE'
  | 'ACTIVE'
  | 'ROLLBACK'
  | 'FAILED';

export interface MountRegistrationHelper {
  record: (
    resourceType: PhysicsResourceType,
    resourceHandle: any,
    dispose?: () => void,
    metadata?: Record<string, any>,
    resourceIdSuffix?: string
  ) => string;
}

export interface SubsystemMountPlan<TAllocated> {
  assetId: string;
  subsystemId: string;
  /**
   * Stage 1: PREPARE (asynchronous setup, fetching data or configuring buffers)
   */
  prepare?: () => Promise<void> | void;

  /**
   * Stage 2: VALIDATE (strict mathematical/dimension/precondition checks)
   */
  validate: () => { valid: boolean; reason?: string };

  /**
   * Stage 3: ALLOCATE (instantiate objects, geometries, colliders, solver bodies)
   */
  allocate: () => Promise<TAllocated> | TAllocated;

  /**
   * Stage 4: REGISTER (register resources into PhysicsResourceRegistry)
   */
  register: (allocated: TAllocated, helper: MountRegistrationHelper) => void;

  /**
   * Stage 5: ACTIVATE (mount into scene, start solver step, bind render callbacks)
   */
  activate: (allocated: TAllocated) => Promise<void> | void;

  /**
   * Custom rollback hook if external state needs custom reverting.
   */
  onRollback?: (error: Error, allocated?: TAllocated) => Promise<void> | void;
}

export interface MountResult<TAllocated> {
  success: boolean;
  stage: SubsystemMountStage;
  allocated?: TAllocated;
  error?: Error;
  registeredIds: string[];
}

/**
 * TransactionalSubsystemMount enforces atomic mounting for optional physics subsystems.
 * If validation fails or any exception is thrown during allocate/register/activate,
 * all partial resources allocated during the attempt are automatically cleaned up,
 * leaving zero dangling or orphan state.
 */
export class TransactionalSubsystemMount {
  static async execute<TAllocated>(
    plan: SubsystemMountPlan<TAllocated>
  ): Promise<MountResult<TAllocated>> {
    const { assetId, subsystemId } = plan;
    const registry = PhysicsResourceRegistry.getInstance();
    const registeredIds: string[] = [];
    let currentStage: SubsystemMountStage = 'IDLE';
    let allocatedData: TAllocated | undefined;

    // Helper passed to plan.register() that records resources with the registry
    const helper: MountRegistrationHelper = {
      record: (resourceType, resourceHandle, dispose, metadata, resourceIdSuffix) => {
        const uniqueId = `${assetId}::${subsystemId}::${resourceIdSuffix || resourceType}::${Math.random().toString(36).slice(2, 8)}`;
        registry.register({
          id: uniqueId,
          assetId,
          subsystemId,
          resourceType,
          resourceHandle,
          metadata,
          dispose,
        });
        registeredIds.push(uniqueId);
        return uniqueId;
      },
    };

    try {
      // 1. PREPARE
      currentStage = 'PREPARE';
      if (plan.prepare) {
        await plan.prepare();
      }

      // 2. VALIDATE
      currentStage = 'VALIDATE';
      const validation = plan.validate();
      if (!validation.valid) {
        throw new Error(
          `Subsystem [${subsystemId}] validation failed for asset [${assetId}]: ${validation.reason || 'Unknown validation failure'}`
        );
      }

      // 3. ALLOCATE
      currentStage = 'ALLOCATE';
      allocatedData = await plan.allocate();

      // 4. REGISTER
      currentStage = 'REGISTER';
      plan.register(allocatedData, helper);

      // 5. ACTIVATE
      currentStage = 'ACTIVATE';
      await plan.activate(allocatedData);

      currentStage = 'ACTIVE';
      return {
        success: true,
        stage: 'ACTIVE',
        allocated: allocatedData,
        registeredIds,
      };
    } catch (err: any) {
      currentStage = 'ROLLBACK';
      const error = err instanceof Error ? err : new Error(String(err));
      console.warn(
        `[TransactionalSubsystemMount] Mounting failed at stage [${currentStage}] for ${assetId}:${subsystemId}. Rolling back.`,
        error
      );

      // Rollback: Dispose any resources registered during this transaction
      for (const resId of registeredIds) {
        try {
          registry.disposeResource(resId);
        } catch (cleanupErr) {
          console.error(`[TransactionalSubsystemMount] Error rolling back resource ${resId}:`, cleanupErr);
        }
      }

      // Execute custom rollback hook if provided
      if (plan.onRollback) {
        try {
          await plan.onRollback(error, allocatedData);
        } catch (customRollbackErr) {
          console.error(
            `[TransactionalSubsystemMount] Error in custom onRollback for ${assetId}:${subsystemId}:`,
            customRollbackErr
          );
        }
      }

      return {
        success: false,
        stage: 'FAILED',
        error,
        registeredIds: [],
      };
    }
  }
}
