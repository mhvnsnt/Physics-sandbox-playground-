import React, { Component, ErrorInfo, ReactNode } from 'react';
import { PhysicsResourceRegistry } from '../../physics/runtime/PhysicsResourceRegistry';

interface SubsystemErrorBoundaryProps {
  subsystemName: string;
  assetId?: string;
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface SubsystemErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * SubsystemErrorBoundary: Isolates optional subsystems (Physics, Secondary Motion,
 * Deformable Apertures, Mesh Simulation) from crashing the parent model or canvas.
 *
 * Enforces Phase 3 Crash Cleanup:
 * When an error occurs, it automatically notifies PhysicsResourceRegistry to dispose
 * all resources allocated by this subsystem for this asset, preventing resource leaks
 * while ensuring the canonical render model remains visible and interactive.
 */
export class SubsystemErrorBoundary extends Component<
  SubsystemErrorBoundaryProps,
  SubsystemErrorBoundaryState
> {
  constructor(props: SubsystemErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: null,
    };
  }

  static getDerivedStateFromError(error: Error): SubsystemErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unknown subsystem error',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    const isWasmError =
      error?.message?.includes('unreachable') ||
      error?.message?.includes('RuntimeError') ||
      error?.name === 'RuntimeError';

    console.warn(
      `[SubsystemErrorBoundary: ${this.props.subsystemName}] Subsystem failure caught and isolated. Canonical model will remain functional.\n` +
      `Asset ID: ${this.props.assetId || 'unspecified'}\n` +
      `Error: ${error?.message || error}\n` +
      (isWasmError ? `[Diagnostic] WASM runtime error detected in ${this.props.subsystemName}. Verify collider dimensions and memory state.\n` : '') +
      `Component Stack: ${errorInfo?.componentStack || 'n/a'}`
    );

    // Phase 3: Cleanup all physics resources belonging to the failed optional subsystem
    if (this.props.assetId) {
      try {
        PhysicsResourceRegistry.getInstance().disposeSubsystem(
          this.props.assetId,
          this.props.subsystemName
        );
        console.debug(
          `[SubsystemErrorBoundary] Cleaned up resources for ${this.props.assetId}:${this.props.subsystemName}`
        );
      } catch (cleanupErr) {
        console.error(
          `[SubsystemErrorBoundary] Error during resource cleanup for ${this.props.assetId}:${this.props.subsystemName}:`,
          cleanupErr
        );
      }
    }

    this.props.onError?.(error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback !== undefined ? this.props.fallback : null;
    }
    return this.props.children;
  }
}
