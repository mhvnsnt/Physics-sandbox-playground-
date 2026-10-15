import React from 'react';
import * as THREE from 'three';
import { init, getNavMeshPositionsAndIndices } from 'recast-navigation';
import { generateSoloNavMesh } from 'recast-navigation/generators';
import { useLabStore } from './labStore';
import { useSandboxStore } from '../store';

let recastReady = false;
async function ensureRecast() {
  if (!recastReady) {
    await init();
    recastReady = true;
  }
}

/**
 * Navmesh Lab (recast-navigation) — bakes a solo navmesh from a test
 * ground slab on demand and visualizes it as a wireframe overlay.
 * This is the navmesh half of the AI-movement story (yuka consumes paths).
 */
export default function NavLabPanel() {
  const navBaking = useLabStore((s) => s.navBaking);
  const navStatus = useLabStore((s) => s.navStatus);
  const navmeshGeometry = useLabStore((s) => s.navmeshGeometry);

  const handleBake = async () => {
    const lab = useLabStore.getState();
    lab.setNavBaking(true);
    lab.setNavStatus('initializing WASM…');
    try {
      await ensureRecast();
      lab.setNavStatus('baking navmesh…');
      // Test slab matching the sandbox ground top (y=0), 24x24 area
      const geom = new THREE.BoxGeometry(24, 1, 24);
      geom.translate(0, -0.5, 0);
      const positions = geom.attributes.position.array as ArrayLike<number>;
      const indices = (geom.index ? geom.index.array : []) as ArrayLike<number>;
      const result = generateSoloNavMesh(positions, indices, { cs: 0.3, ch: 0.2 });
      geom.dispose();
      if (!result.success) {
        const detail =
          'error' in result && typeof result.error === 'string'
            ? result.error
            : 'navmesh generation failed';
        throw new Error(detail);
      }
      const [nmPos, nmIdx] = getNavMeshPositionsAndIndices(result.navMesh);
      const viz = new THREE.BufferGeometry();
      viz.setAttribute('position', new THREE.Float32BufferAttribute(nmPos, 3));
      viz.setIndex(nmIdx);
      viz.computeVertexNormals();
      lab.setNavmeshGeometry(viz);
      const tris = Math.round(nmIdx.length / 3);
      lab.setNavStatus(`baked — ${tris} nav tris`);
      useSandboxStore.getState().showToast(`Navmesh baked: ${tris} tris`, 'success');
    } catch (e: any) {
      lab.setNavStatus(`failed: ${e?.message || e}`);
      useSandboxStore.getState().showToast(`Navmesh bake failed: ${e?.message || e}`, 'error');
    } finally {
      lab.setNavBaking(false);
    }
  };

  return (
    <div>
      <div className="text-[10px] text-slate-400 font-medium mb-1">
        Navmesh Lab <span className="text-slate-600">(recast-navigation)</span>
      </div>
      <button
        onClick={handleBake}
        disabled={navBaking}
        className="w-full text-[10px] bg-teal-500/20 hover:bg-teal-500/30 disabled:opacity-40 text-teal-300 py-1.5 px-2 rounded border border-teal-500/30"
      >
        {navBaking ? 'Baking…' : '🧭 Bake navmesh (24×24 slab)'}
      </button>
      <div className="text-[9px] text-slate-500 mt-1">Status: {navStatus}</div>
      {navmeshGeometry && (
        <button
          onClick={() => useLabStore.getState().setNavmeshGeometry(null)}
          className="mt-1 text-[9px] text-red-400 hover:text-red-300"
        >
          Clear visualization
        </button>
      )}
    </div>
  );
}
