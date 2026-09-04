import React, { useEffect, useState } from 'react';
import { useSandboxStore } from '../store';

export function DeformationDebugPanel() {
  const { showContactDebug, deformationMode } = useSandboxStore();
  
  const [debugInfo, setDebugInfo] = useState<any>(null);
  const [bvhInfo, setBvhInfo] = useState<any>(null);
  const [simMeshInfo, setSimMeshInfo] = useState<any>(null);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!showContactDebug) return;

    const interval = setInterval(() => {
      const info = (window as any).__deformationDebugInfo;
      const active = (window as any).__deformationSignalActive;
      const bvh = (window as any).__bvhDebugInfo;
      const sim = (window as any).__simulationMeshDebugInfo;

      setDebugInfo(info ? { ...info } : null);
      setBvhInfo(bvh ? { ...bvh } : null);
      setSimMeshInfo(sim ? { ...sim } : null);
      setIsActive(!!active);

      // Reset active pulse after read
      if (active) {
        setTimeout(() => {
          (window as any).__deformationSignalActive = false;
        }, 300);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [showContactDebug]);

  if (!showContactDebug) return null;

  return (
    <div className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-slate-900/90 backdrop-blur-md border border-slate-700 p-4 rounded-lg shadow-xl w-72 text-white text-xs font-mono pointer-events-none z-50 max-h-[85vh] overflow-y-auto">
      <div className="font-bold text-slate-300 border-b border-slate-700 pb-2 mb-2 uppercase tracking-widest text-[10px] flex justify-between items-center">
        <span>Deformation & BVH Debug</span>
        <span className={isActive ? "w-2 h-2 rounded-full bg-emerald-400 animate-ping" : "w-2 h-2 rounded-full bg-slate-600"} />
      </div>
      
      <div className="space-y-2">
        <div className="flex justify-between">
          <span className="text-slate-500">Mode:</span>
          <span className={deformationMode === 'xpbd' ? "text-cyan-400 font-bold" : "text-amber-400 font-bold"}>
            {deformationMode.toUpperCase()}
          </span>
        </div>

        {deformationMode === 'xpbd' && (
          <>
            <div className="flex justify-between">
              <span className="text-slate-500">Solver:</span>
              <span className="text-slate-300">XPBD Extended</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Solver Particles:</span>
              <span className="text-slate-300">{debugInfo?.xpbd?.particles || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Solver Constraints:</span>
              <span className="text-slate-300">{debugInfo?.xpbd?.constraints || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Active Contacts:</span>
              <span className="text-slate-300">{debugInfo?.xpbd?.contacts || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Max Displacement:</span>
              <span className="text-slate-300">{debugInfo?.xpbd?.maxDisplacement?.toFixed(3) || '0.000'}</span>
            </div>
          </>
        )}

        <div className="flex justify-between">
          <span className="text-slate-500">Contact Pulse:</span>
          <span className={isActive ? "text-green-400 font-bold" : "text-slate-600"}>
            {isActive ? "ACTIVE" : "INACTIVE"}
          </span>
        </div>

        {/* BVH Spatial Acceleration Debug */}
        <div className="border-t border-slate-800 pt-2 mt-2">
          <div className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider mb-1">
            BVH Acceleration
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Meshes:</span>
            <span className="text-slate-300">{bvhInfo?.meshes || 0}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Triangles:</span>
            <span className="text-slate-300">{(bvhInfo?.triangles || 0).toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Build Time:</span>
            <span className="text-slate-300">{(bvhInfo?.buildTimeMs || 0).toFixed(1)} ms</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Query Count:</span>
            <span className="text-slate-300">{bvhInfo?.queryCount || 0}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Avg Query:</span>
            <span className="text-slate-300">{(bvhInfo?.averageQueryTimeMs || 0).toFixed(2)} ms</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Cache Hits / Misses:</span>
            <span className="text-slate-300">{bvhInfo?.cacheHits || 0} / {bvhInfo?.cacheMisses || 0}</span>
          </div>
        </div>

        {/* Simulation Mesh Status */}
        {simMeshInfo && (
          <div className="border-t border-slate-800 pt-2 mt-2">
            <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-1 flex justify-between">
              <span>Simulation Mesh</span>
              <span className="text-cyan-400">{simMeshInfo.profile}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Status:</span>
              <span className={
                simMeshInfo.status === 'Ready'
                  ? 'text-emerald-400 font-bold'
                  : simMeshInfo.status === 'Fallback'
                  ? 'text-amber-400 font-bold'
                  : 'text-cyan-400'
              }>
                {simMeshInfo.status}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Particles:</span>
              <span className="text-slate-300">{simMeshInfo.particles}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Constraints:</span>
              <span className="text-slate-300">{simMeshInfo.constraints}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tetrahedra:</span>
              <span className="text-slate-300">{simMeshInfo.tetrahedra}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Memory:</span>
              <span className="text-slate-300">{(simMeshInfo.memoryBytes / 1024).toFixed(1)} KB</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Gen Time:</span>
              <span className="text-slate-300">{simMeshInfo.generationTimeMs.toFixed(1)} ms</span>
            </div>
            {simMeshInfo.fallbackReason && (
              <div className="text-[9px] text-amber-400/90 mt-1 italic border-l-2 border-amber-500/50 pl-1">
                {simMeshInfo.fallbackReason}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
