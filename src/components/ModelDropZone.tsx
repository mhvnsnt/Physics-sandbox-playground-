import React, { useEffect, useRef, useState } from 'react';
import { GLTFLoader } from 'three-stdlib';
import { useSandboxStore } from '../store';
import { AssetValidation } from '../assets/pipeline/AssetValidation';

const MODEL_EXTENSIONS = ['.glb', '.gltf'];

function isModelFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return MODEL_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/**
 * Window-level drag-and-drop for GLB/GLTF test dummies.
 * Dropped models run through AssetValidation, then spawn as ragdoll
 * test dummies via the existing RigAnalyzer + joint setup.
 */
export default function ModelDropZone() {
  const [dragging, setDragging] = useState(false);
  const dragCounter = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.types.includes('Files')) {
        dragCounter.current += 1;
        setDragging(true);
      }
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current = Math.max(0, dragCounter.current - 1);
      if (dragCounter.current === 0) setDragging(false);
    };
    const onDrop = async (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current = 0;
      setDragging(false);
      const files = Array.from(e.dataTransfer?.files || []).filter(isModelFile);
      if (files.length === 0 || busy.current) return;
      busy.current = true;
      const store = useSandboxStore.getState();
      for (const file of files) {
        try {
          const buffer = await file.arrayBuffer();
          // 1. Parse so we can run the existing AssetValidation pipeline
          const loader = new GLTFLoader();
          const gltf = await loader.parseAsync(buffer, '');
          const result = AssetValidation.validate(gltf as any);
          if (!result.valid) {
            store.showToast(
              `Rejected ${file.name}: ${result.errors[0] || 'validation failed'}`,
              'error'
            );
            continue;
          }
          // 2. Valid → persist via asset pipeline, spawn as ragdoll test dummy
          const modelId = await store.addSavedModelFromBuffer(file.name, buffer);
          store.spawnModel(modelId, 'ragdoll');
          const warnSuffix =
            result.warnings.length > 0 ? ` (warning: ${result.warnings[0]})` : '';
          store.showToast(
            `Spawned ${file.name} as ragdoll test dummy${warnSuffix}`,
            'success'
          );
        } catch (err: any) {
          useSandboxStore
            .getState()
            .showToast(`Could not load ${file.name}: ${err?.message || err}`, 'error');
        }
      }
      busy.current = false;
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  if (!dragging) return null;
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
      <div className="border-2 border-dashed border-cyan-400 bg-cyan-950/60 rounded-2xl px-10 py-8 text-center">
        <div className="text-cyan-200 text-lg font-semibold">Drop .glb / .gltf to spawn ragdoll test dummy</div>
        <div className="text-cyan-400/70 text-xs mt-1">Runs through AssetValidation first</div>
      </div>
    </div>
  );
}
