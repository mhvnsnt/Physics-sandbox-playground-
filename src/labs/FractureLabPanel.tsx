import React, { useState } from 'react';
import * as THREE from 'three';
import { Brush, Evaluator, SUBTRACTION, ADDITION, INTERSECTION } from 'three-bvh-csg';
import { useLabStore } from './labStore';
import { useSandboxStore } from '../store';

/**
 * Fracture Lab (three-bvh-csg) — CSG boolean test tool.
 * Cuts a procedural target mesh with a positioned cutter brush on demand.
 * The original target is never modified; results are new meshes.
 */

export const FRACTURE_TARGET_POS: [number, number, number] = [7, 2.5, 0];

function makeTargetGeometry(kind: string): THREE.BufferGeometry {
  switch (kind) {
    case 'sphere':
      return new THREE.SphereGeometry(1.2, 48, 32);
    case 'torus':
      return new THREE.TorusGeometry(1, 0.42, 32, 72);
    default:
      return new THREE.BoxGeometry(2, 2, 2);
  }
}

function makeCutterGeometry(kind: string): THREE.BufferGeometry {
  switch (kind) {
    case 'sphere':
      return new THREE.SphereGeometry(0.9, 32, 24);
    default:
      return new THREE.BoxGeometry(1.6, 1.6, 1.6);
  }
}

const OPERATIONS = { SUBTRACTION, INTERSECTION, ADDITION } as const;

export function runFractureCut(
  targetKind: string,
  cutterKind: string,
  cutterOffset: [number, number, number],
  operation: keyof typeof OPERATIONS
): THREE.BufferGeometry {
  const target = new Brush(makeTargetGeometry(targetKind));
  target.position.set(...FRACTURE_TARGET_POS);
  target.updateMatrixWorld();

  const cutter = new Brush(makeCutterGeometry(cutterKind));
  cutter.position.set(
    FRACTURE_TARGET_POS[0] + cutterOffset[0],
    FRACTURE_TARGET_POS[1] + cutterOffset[1],
    FRACTURE_TARGET_POS[2] + cutterOffset[2]
  );
  cutter.updateMatrixWorld();

  const evaluator = new Evaluator();
  const result = evaluator.evaluate(target, cutter, OPERATIONS[operation]);
  const geometry = (result.geometry as THREE.BufferGeometry).clone();

  target.geometry.dispose();
  cutter.geometry.dispose();
  (result.geometry as THREE.BufferGeometry).dispose();
  return geometry;
}

export default function FractureLabPanel() {
  const [targetKind, setTargetKind] = useState('box');
  const [cutterKind, setCutterKind] = useState('box');
  const [cutterOffset, setCutterOffset] = useState<[number, number, number]>([0.6, 0.4, 0]);
  const [operation, setOperation] = useState<keyof typeof OPERATIONS>('SUBTRACTION');
  const [busy, setBusy] = useState(false);
  const fractureResults = useLabStore((s) => s.fractureResults);

  const handleCut = () => {
    setBusy(true);
    // Let the UI paint the busy state before the (possibly slow) CSG eval
    setTimeout(() => {
      try {
        const t0 = performance.now();
        const geometry = runFractureCut(targetKind, cutterKind, cutterOffset, operation);
        const ms = Math.round(performance.now() - t0);
        const tris = Math.round((geometry.attributes.position.count || 0) / 3);
        useLabStore.getState().addFractureResult(geometry, `${operation} ${targetKind}−${cutterKind}`);
        useSandboxStore
          .getState()
          .showToast(`CSG ${operation}: ${tris} tris in ${ms}ms`, 'success');
      } catch (e: any) {
        useSandboxStore.getState().showToast(`CSG cut failed: ${e?.message || e}`, 'error');
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  const setOffset = (i: 0 | 1 | 2, v: number) =>
    setCutterOffset(([x, y, z]) => (i === 0 ? [v, y, z] : i === 1 ? [x, v, z] : [x, y, v]));

  return (
    <div>
      <div className="text-[10px] text-slate-400 font-medium mb-1">
        Fracture Lab <span className="text-slate-600">(three-bvh-csg, experimental)</span>
      </div>
      <div className="grid grid-cols-2 gap-1 mb-1">
        <label className="text-[9px] text-slate-500">
          Target
          <select value={targetKind} onChange={(e) => setTargetKind(e.target.value)} className="w-full bg-slate-800 text-slate-200 text-[10px] rounded px-1 py-1 border border-slate-700 mt-0.5">
            <option value="box">Box</option>
            <option value="sphere">Sphere</option>
            <option value="torus">Torus</option>
          </select>
        </label>
        <label className="text-[9px] text-slate-500">
          Cutter
          <select value={cutterKind} onChange={(e) => setCutterKind(e.target.value)} className="w-full bg-slate-800 text-slate-200 text-[10px] rounded px-1 py-1 border border-slate-700 mt-0.5">
            <option value="box">Box</option>
            <option value="sphere">Sphere</option>
          </select>
        </label>
      </div>
      <label className="text-[9px] text-slate-500">
        Operation
        <select value={operation} onChange={(e) => setOperation(e.target.value as keyof typeof OPERATIONS)} className="w-full bg-slate-800 text-slate-200 text-[10px] rounded px-1 py-1 border border-slate-700 mt-0.5 mb-1">
          <option value="SUBTRACTION">Subtraction (cut)</option>
          <option value="INTERSECTION">Intersection</option>
          <option value="ADDITION">Addition (merge)</option>
        </select>
      </label>
      {(['X', 'Y', 'Z'] as const).map((axis, i) => (
        <div key={axis} className="flex items-center gap-1">
          <label className="text-[9px] text-slate-500 w-14">Cutter {axis}:</label>
          <input type="range" min={-3} max={3} step={0.1} value={cutterOffset[i]} onChange={(e) => setOffset(i as 0 | 1 | 2, parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-700 appearance-none accent-orange-500" />
          <span className="text-[9px] text-slate-500 w-8 text-right">{cutterOffset[i].toFixed(1)}</span>
        </div>
      ))}
      <button onClick={handleCut} disabled={busy} className="w-full mt-1 text-[10px] bg-orange-500/20 hover:bg-orange-500/30 disabled:opacity-40 text-orange-300 py-1.5 px-2 rounded border border-orange-500/30">
        {busy ? 'Cutting…' : '✂ Run CSG Cut'}
      </button>
      {fractureResults.length > 0 && (
        <div className="mt-1">
          <div className="flex items-center justify-between">
            <span className="text-[9px] text-slate-500">Results ({fractureResults.length})</span>
            <button onClick={() => useLabStore.getState().clearFractureResults()} className="text-[9px] text-red-400 hover:text-red-300">Clear all</button>
          </div>
          {fractureResults.map((r) => (
            <div key={r.id} className="flex items-center justify-between text-[9px] text-slate-400 py-0.5">
              <span className="truncate">{r.label}</span>
              <button onClick={() => useLabStore.getState().removeFractureResult(r.id)} className="text-red-400 hover:text-red-300 ml-2">✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
