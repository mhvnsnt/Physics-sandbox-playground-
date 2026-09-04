import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { MeshBVHHelper } from 'three-mesh-bvh';
import { useSandboxStore } from '../../../store';
import { AssetRuntimeRegistry } from '../../runtime/AssetRuntimeRegistry';

/**
 * Opt-in BVH Visualizer.
 * Only active when `showBVHDebug` is enabled in store.
 * Disposes cleanly upon toggle off or component unmount.
 * Tags helper objects with `isBVHDebug = true` for SceneAudit accounting.
 */
export function BVHVisualizer() {
  const showBVHDebug = useSandboxStore((state) => state.showBVHDebug);
  const { scene } = useThree();
  const helpersRef = useRef<MeshBVHHelper[]>([]);

  useEffect(() => {
    // Clear any existing helpers
    helpersRef.current.forEach((helper) => {
      scene.remove(helper);
      helper.dispose();
    });
    helpersRef.current = [];

    if (!showBVHDebug) return;

    const newHelpers: MeshBVHHelper[] = [];

    // Find all meshes from active asset runtimes
    const runtimes = AssetRuntimeRegistry.getInstance().getAll();
    runtimes.forEach((runtime) => {
      runtime.renderMeshes.forEach((mesh) => {
        if ((mesh.geometry as any).boundsTree) {
          try {
            const helper = new MeshBVHHelper(mesh, 10);
            helper.name = `BVHHelper_${mesh.uuid}`;
            helper.userData.isBVHDebug = true;
            (helper as any).isBVHHelper = true;
            helper.depth = 10;
            helper.update();
            scene.add(helper);
            newHelpers.push(helper);
          } catch (err) {
            console.warn('[BVHVisualizer] Failed to create helper for mesh:', mesh.uuid, err);
          }
        }
      });
    });

    helpersRef.current = newHelpers;

    return () => {
      newHelpers.forEach((helper) => {
        scene.remove(helper);
        helper.dispose();
      });
      helpersRef.current = [];
    };
  }, [showBVHDebug, scene]);

  return null;
}
