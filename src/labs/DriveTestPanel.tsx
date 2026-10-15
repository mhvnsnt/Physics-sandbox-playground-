import React from 'react';
import { useLabStore } from './labStore';

/** Drive Test panel (ecctrl) — toggle the WASD-drivable character rig. */
export default function DriveTestPanel() {
  const driveEnabled = useLabStore((s) => s.driveEnabled);
  const setDriveEnabled = useLabStore((s) => s.setDriveEnabled);
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <div className="text-[10px] text-slate-400 font-medium">
          Drive Test <span className="text-slate-600">(ecctrl)</span>
        </div>
        <button
          onClick={() => setDriveEnabled(!driveEnabled)}
          className={`text-[9px] py-0.5 px-2 rounded border ${driveEnabled ? 'bg-amber-500/30 text-amber-200 border-amber-500/40' : 'bg-slate-700/60 text-slate-400 border-slate-600/50'}`}
        >
          {driveEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
      {driveEnabled && (
        <div className="text-[9px] text-slate-500 leading-relaxed">
          WASD / arrows to move, Space to jump, Shift to run.
          Switch the canvas to <span className="text-slate-300">grab mode</span> so orbit
          controls don't fight the character.
        </div>
      )}
    </div>
  );
}
