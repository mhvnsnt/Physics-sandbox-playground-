import React from 'react';
import { useLabStore } from './labStore';

/** AI Dummy panel (yuka) — enable, pick steering behavior, move target, set speed. */
export default function YukaDummyPanel() {
  const yukaEnabled = useLabStore((s) => s.yukaEnabled);
  const setYukaEnabled = useLabStore((s) => s.setYukaEnabled);
  const yukaBehavior = useLabStore((s) => s.yukaBehavior);
  const setYukaBehavior = useLabStore((s) => s.setYukaBehavior);
  const yukaTarget = useLabStore((s) => s.yukaTarget);
  const setYukaTarget = useLabStore((s) => s.setYukaTarget);
  const yukaSpeed = useLabStore((s) => s.yukaSpeed);
  const setYukaSpeed = useLabStore((s) => s.setYukaSpeed);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <div className="text-[10px] text-slate-400 font-medium">
          AI Dummy <span className="text-slate-600">(yuka steering)</span>
        </div>
        <button
          onClick={() => setYukaEnabled(!yukaEnabled)}
          className={`text-[9px] py-0.5 px-2 rounded border ${yukaEnabled ? 'bg-sky-500/30 text-sky-200 border-sky-500/40' : 'bg-slate-700/60 text-slate-400 border-slate-600/50'}`}
        >
          {yukaEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
      {yukaEnabled && (
        <>
          <div className="flex gap-1 mb-1">
            {(['seek', 'wander', 'flee'] as const).map((b) => (
              <button
                key={b}
                onClick={() => setYukaBehavior(b)}
                className={`flex-1 text-[9px] py-1 rounded border capitalize ${yukaBehavior === b ? 'bg-sky-500/30 text-sky-200 border-sky-500/40' : 'bg-slate-700/60 text-slate-400 border-slate-600/50'}`}
              >
                {b}
              </button>
            ))}
          </div>
          {yukaBehavior === 'seek' && (
            <>
              {(['X', 'Z'] as const).map((axis, i) => (
                <div key={axis} className="flex items-center gap-1">
                  <label className="text-[9px] text-slate-500 w-14">Target {axis}:</label>
                  <input
                    type="range" min={-12} max={12} step={0.5}
                    value={i === 0 ? yukaTarget[0] : yukaTarget[2]}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setYukaTarget(i === 0 ? [v, yukaTarget[1], yukaTarget[2]] : [yukaTarget[0], yukaTarget[1], v]);
                    }}
                    className="flex-1 h-1 bg-slate-700 appearance-none accent-sky-500"
                  />
                  <span className="text-[9px] text-slate-500 w-8 text-right">
                    {(i === 0 ? yukaTarget[0] : yukaTarget[2]).toFixed(1)}
                  </span>
                </div>
              ))}
            </>
          )}
          <div className="flex items-center gap-1">
            <label className="text-[9px] text-slate-500 w-14">Speed:</label>
            <input
              type="range" min={0.5} max={8} step={0.5} value={yukaSpeed}
              onChange={(e) => setYukaSpeed(parseFloat(e.target.value))}
              className="flex-1 h-1 bg-slate-700 appearance-none accent-sky-500"
            />
            <span className="text-[9px] text-slate-500 w-8 text-right">{yukaSpeed.toFixed(1)}</span>
          </div>
        </>
      )}
    </div>
  );
}
