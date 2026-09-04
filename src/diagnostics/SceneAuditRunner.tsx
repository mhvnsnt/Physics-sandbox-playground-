import React, { useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { useSandboxStore } from '../store';
import { SceneAuditManager } from './SceneAuditManager';

/**
 * SceneAuditRunner executes inside Canvas to audit the Three.js scene graph.
 */
export function SceneAuditRunner() {
  const { scene } = useThree();
  const showSceneAudit = useSandboxStore((state) => state.showSceneAudit);
  const showContactDebug = useSandboxStore((state) => state.showContactDebug);
  const showBVHDebug = useSandboxStore((state) => state.showBVHDebug);
  const showBenchmarkScene = useSandboxStore((state) => state.showBenchmarkScene);
  const showDebugWeights = useSandboxStore((state) => state.showDebugWeights);

  const lastAuditTime = useRef(0);

  useFrame(() => {
    if (!showSceneAudit) return;

    const now = performance.now();
    // Audit every 1000ms to avoid overhead while maintaining live diagnostics
    if (now - lastAuditTime.current > 1000) {
      lastAuditTime.current = now;
      SceneAuditManager.getInstance().auditScene(scene, {
        showContactDebug,
        showBVHDebug,
        showBenchmarkScene,
        showDebugWeights
      });
    }
  });

  // Also run immediate audit on mount or when flags change
  useEffect(() => {
    if (showSceneAudit) {
      const report = SceneAuditManager.getInstance().auditScene(scene, {
        showContactDebug,
        showBVHDebug,
        showBenchmarkScene,
        showDebugWeights
      });
      // Expose to window for testing / automated inspection
      (window as any).__sceneAuditReport = report;
    }
  }, [showSceneAudit, showContactDebug, showBVHDebug, showBenchmarkScene, showDebugWeights, scene]);

  return null;
}
