import React, { useRef, useState } from 'react';
import { useSandboxStore, SpawnedModel, JigglePreset } from '../store';

/** Named jiggle preset save/load/delete + JSON export/import, per spawned model. */
export default function JigglePresetBar({ spawn }: { spawn: SpawnedModel }) {
  const jigglePresets = useSandboxStore((s) => s.jigglePresets);
  const [selectedId, setSelectedId] = useState<string>('');
  const importRef = useRef<HTMLInputElement>(null);

  const captureCurrent = (): Pick<JigglePreset, 'offsets' | 'jiggle'> => ({
    offsets: {
      bustX: spawn.boneOffsets?.bustX ?? 0,
      bustY: spawn.boneOffsets?.bustY ?? 0,
      bustZ: spawn.boneOffsets?.bustZ ?? 0,
      gluteX: spawn.boneOffsets?.gluteX ?? 0,
      gluteY: spawn.boneOffsets?.gluteY ?? 0,
      gluteZ: spawn.boneOffsets?.gluteZ ?? 0,
      bellyX: spawn.boneOffsets?.bellyX ?? 0,
      bellyY: spawn.boneOffsets?.bellyY ?? 0,
      bellyZ: spawn.boneOffsets?.bellyZ ?? 0,
    },
    jiggle: {
      bustJiggle: spawn.boneScales?.bustJiggle ?? 1,
      gluteJiggle: spawn.boneScales?.gluteJiggle ?? 1,
      bellyJiggle: spawn.boneScales?.bellyJiggle ?? 1,
    },
  });

  const handleSave = async () => {
    const name = prompt('Preset name:');
    if (!name) return;
    const { offsets, jiggle } = captureCurrent();
    await useSandboxStore.getState().saveJigglePreset(name, offsets, jiggle);
    useSandboxStore.getState().showToast(`Saved jiggle preset "${name}"`, 'success');
  };

  const handleApply = () => {
    if (!selectedId) return;
    useSandboxStore.getState().applyJigglePreset(spawn.instanceId, selectedId);
    const preset = jigglePresets.find((p) => p.id === selectedId);
    useSandboxStore.getState().showToast(`Applied jiggle preset "${preset?.name}"`, 'success');
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    const preset = jigglePresets.find((p) => p.id === selectedId);
    if (!preset) return;
    if (!confirm(`Delete jiggle preset "${preset.name}"?`)) return;
    await useSandboxStore.getState().deleteJigglePreset(selectedId);
    setSelectedId('');
    useSandboxStore.getState().showToast(`Deleted jiggle preset "${preset.name}"`, 'info');
  };

  const handleExport = () => {
    const json = useSandboxStore.getState().exportJigglePresets();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jiggle-presets.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const result = await useSandboxStore.getState().importJigglePresets(text);
    useSandboxStore
      .getState()
      .showToast(
        result.ok ? 'Imported jiggle presets' : `Import failed: ${result.error}`,
        result.ok ? 'success' : 'error'
      );
  };

  return (
    <div className="mb-2">
      <div className="text-[10px] text-slate-400 font-medium mb-1">Jiggle Presets</div>
      <div className="flex gap-1 items-center">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="flex-1 min-w-0 bg-slate-800 text-slate-200 text-[10px] rounded px-1 py-1 border border-slate-700"
        >
          <option value="">Select preset…</option>
          {jigglePresets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <button
          onClick={handleApply}
          disabled={!selectedId}
          className="text-[9px] bg-purple-500/20 hover:bg-purple-500/30 disabled:opacity-40 text-purple-300 py-1 px-2 rounded border border-purple-500/30"
        >
          Apply
        </button>
      </div>
      <div className="flex gap-1 mt-1">
        <button
          onClick={handleSave}
          className="flex-1 text-[9px] bg-slate-700/60 hover:bg-slate-700 text-slate-300 py-1 px-1 rounded border border-slate-600/50"
        >
          💾 Save current
        </button>
        <button
          onClick={handleDelete}
          disabled={!selectedId}
          className="flex-1 text-[9px] bg-slate-700/60 hover:bg-slate-700 disabled:opacity-40 text-slate-300 py-1 px-1 rounded border border-slate-600/50"
        >
          🗑 Delete
        </button>
        <button
          onClick={handleExport}
          className="flex-1 text-[9px] bg-slate-700/60 hover:bg-slate-700 text-slate-300 py-1 px-1 rounded border border-slate-600/50"
        >
          ⬆ Export
        </button>
        <button
          onClick={() => importRef.current?.click()}
          className="flex-1 text-[9px] bg-slate-700/60 hover:bg-slate-700 text-slate-300 py-1 px-1 rounded border border-slate-600/50"
        >
          ⬇ Import
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImportFile}
        />
      </div>
    </div>
  );
}
