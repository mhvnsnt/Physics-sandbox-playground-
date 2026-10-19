import React from 'react';
import {
  JIGGLE_AREAS, JiggleAreaId, JIGGLE_AREA_IDS, deriveParams,
} from '../physics/jiggle/JiggleAreas';
import { JiggleCharacterProfile } from '../physics/jiggle/JiggleProfiles';

/**
 * JiggleSliders — phone-first per-area jiggle controls.
 * Tap a slider to select it, drag to adjust; big touch targets, no drag-and-drop.
 * Designed to plug into the Creation Suite UI rebuild (menus/sub-menus).
 *
 * Props are render-prop style so the host (Creation Suite) owns the state:
 *   profile  - the character's jiggle profile being edited
 *   onChange - (next: JiggleCharacterProfile) => void
 */
export default function JiggleSliders({
  profile,
  onChange,
}: {
  profile: JiggleCharacterProfile;
  onChange: (next: JiggleCharacterProfile) => void;
}) {
  const setArea = (area: JiggleAreaId, key: 'fat' | 'muscle', v: number) => {
    onChange({
      ...profile,
      areas: { ...profile.areas, [area]: { ...profile.areas[area], [key]: v } },
    });
  };

  return (
    <div className="w-full">
      <div className="text-[11px] text-slate-300 font-semibold mb-1 px-1">
        Jiggle — {profile.displayName}
      </div>

      {/* Global bounce intensity (DOA Yawaraka-style) */}
      <div className="px-2 py-2 mb-1 bg-slate-800/60 rounded-lg border border-slate-700">
        <div className="flex justify-between items-center mb-1">
          <span className="text-[11px] text-slate-200 font-medium">Bounce Intensity</span>
          <span className="text-[11px] text-purple-300 font-mono">
            {profile.intensity.toFixed(2)}x
          </span>
        </div>
        <input
          type="range" min={0} max={2} step={0.05}
          value={profile.intensity}
          onChange={(e) => onChange({ ...profile, intensity: parseFloat(e.target.value) })}
          className="w-full h-8 accent-purple-500"
          aria-label="Global bounce intensity"
        />
      </div>

      {JIGGLE_AREA_IDS.map((area) => {
        const def = JIGGLE_AREAS[area];
        const mass = profile.areas[area];
        const p = deriveParams(def, mass, profile.intensity);
        return (
          <div
            key={area}
            className="px-2 py-2 mb-1 bg-slate-800/60 rounded-lg border border-slate-700"
          >
            <div className="flex justify-between items-center mb-1">
              <span className="text-[11px] text-slate-200 font-medium">{def.label}</span>
              <span className="text-[10px] text-slate-400 font-mono">
                {p.frequencyHz.toFixed(1)} Hz
              </span>
            </div>
            <label className="flex items-center gap-2 mb-1">
              <span className="text-[10px] text-amber-300 w-12 shrink-0">Fat</span>
              <input
                type="range" min={0} max={1} step={0.01}
                value={mass.fat}
                onChange={(e) => setArea(area, 'fat', parseFloat(e.target.value))}
                className="flex-1 h-8 accent-amber-500"
                aria-label={`${def.label} fat mass`}
              />
              <span className="text-[10px] text-slate-400 font-mono w-8 text-right">
                {mass.fat.toFixed(2)}
              </span>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-[10px] text-red-300 w-12 shrink-0">Muscle</span>
              <input
                type="range" min={0} max={1} step={0.01}
                value={mass.muscle}
                onChange={(e) => setArea(area, 'muscle', parseFloat(e.target.value))}
                className="flex-1 h-8 accent-red-500"
                aria-label={`${def.label} muscle mass`}
              />
              <span className="text-[10px] text-slate-400 font-mono w-8 text-right">
                {mass.muscle.toFixed(2)}
              </span>
            </label>
          </div>
        );
      })}
      <div className="text-[9px] text-slate-500 px-2 pb-1">
        Fat softens &amp; enlarges jiggle · Muscle stiffens &amp; tightens it (Tekken 8 style)
      </div>
    </div>
  );
}
