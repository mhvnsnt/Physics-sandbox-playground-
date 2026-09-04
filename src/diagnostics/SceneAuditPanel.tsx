import React, { useState, useEffect } from 'react';
import { useSandboxStore } from '../store';
import { SceneAuditManager, SceneAuditReport } from './SceneAuditManager';
import { ShieldAlert, Terminal, Layers, Activity } from 'lucide-react';

export function SceneAuditPanel() {
  const {
    showSceneAudit,
    setShowSceneAudit,
    showContactDebug,
    setShowContactDebug,
    showBVHDebug,
    setShowBVHDebug,
    showBenchmarkScene,
    setShowBenchmarkScene,
  } = useSandboxStore();

  const [report, setReport] = useState<SceneAuditReport | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      const rep = SceneAuditManager.getInstance().getLastReport();
      if (rep) {
        setReport(rep);
      }
    }, 400);
    return () => clearInterval(interval);
  }, []);

  if (!showSceneAudit) {
    return (
      <button
        id="btn-open-scene-audit"
        onClick={() => setShowSceneAudit(true)}
        className="fixed bottom-6 left-6 z-40 bg-slate-900/90 text-slate-200 border border-slate-700/80 px-3 py-1.5 rounded-md text-xs font-mono flex items-center gap-2 hover:bg-slate-800 shadow-lg backdrop-blur-sm"
      >
        <Layers className="w-3.5 h-3.5 text-cyan-400" />
        <span>SCENE AUDIT</span>
      </button>
    );
  }

  const handleLogToConsole = () => {
    if (report) {
      SceneAuditManager.getInstance().logAuditToConsole(report);
    } else {
      console.log('[SceneAudit] No report generated yet.');
    }
  };

  const orphanCount = report?.orphanResources || 0;
  const duplicateBindingsCount = report?.duplicateAssetBindings.length || 0;
  const duplicateGeomCount = report?.duplicateGeometryIds.length || 0;
  const duplicatePhysicsCount = report?.duplicatePhysicsResources || 0;

  const hasCriticalIssues =
    orphanCount > 0 ||
    duplicateBindingsCount > 0 ||
    duplicateGeomCount > 0 ||
    duplicatePhysicsCount > 0;

  return (
    <div
      id="panel-scene-audit"
      className="fixed bottom-6 left-6 z-40 w-84 bg-slate-900/95 text-slate-200 border border-slate-700 rounded-lg shadow-2xl backdrop-blur-md font-mono text-xs overflow-hidden max-h-[85vh] flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-slate-800/80 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-slate-100 tracking-wider">SCENE AUDIT HUD</span>
          {hasCriticalIssues ? (
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-950 text-red-300 border border-red-800">
              VIOLATION
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800">
              OPTIMAL
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            id="btn-minimize-scene-audit"
            onClick={() => setIsMinimized(!isMinimized)}
            className="text-slate-400 hover:text-slate-200 px-1 py-0.5 text-xs"
          >
            {isMinimized ? '+' : '—'}
          </button>
          <button
            id="btn-close-scene-audit"
            onClick={() => setShowSceneAudit(false)}
            className="text-slate-400 hover:text-red-400 px-1 py-0.5 text-xs ml-1"
          >
            ✕
          </button>
        </div>
      </div>

      {!isMinimized && (
        <div className="p-3 space-y-3 overflow-y-auto flex-1">
          {/* Phase 4 & Phase 1 Physics Resource Ownership */}
          <div className="space-y-1.5 border-b border-slate-800 pb-2">
            <div className="text-[10px] font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1">
              <Activity className="w-3 h-3" />
              <span>Physics Resource Ownership</span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] pt-1">
              <div className="flex justify-between text-slate-300">
                <span>Rapier Bodies:</span>
                <span className="font-semibold text-slate-100">{report?.activeRapierBodies ?? 0}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Rapier Colliders:</span>
                <span className="font-semibold text-slate-100">{report?.activeRapierColliders ?? 0}</span>
              </div>

              <div className="flex justify-between text-slate-300">
                <span>Jolt Bodies:</span>
                <span className="font-semibold text-slate-100">{report?.activeJoltBodies ?? 0}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Active BVHs:</span>
                <span className="font-semibold text-pink-300">{report?.activeBVHs ?? 0}</span>
              </div>

              <div className="flex justify-between text-slate-300">
                <span>XPBD Bodies:</span>
                <span className="font-semibold text-cyan-300">{report?.activeXPBDBodies ?? 0}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>XPBD Constraints:</span>
                <span className="font-semibold text-cyan-300">{report?.activeXPBDConstraints ?? 0}</span>
              </div>

              <div className="flex justify-between text-slate-300">
                <span>Worker Jobs:</span>
                <span className="font-semibold text-amber-300">{report?.activeWorkerJobs ?? 0}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Debug Helpers:</span>
                <span className="font-semibold text-slate-400">{report?.activeDebugHelpers ?? 0}</span>
              </div>
            </div>

            {/* Invariant Targets */}
            <div className="mt-2 pt-1.5 border-t border-slate-800/60 space-y-1 text-[10px]">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Orphan Resources (Target: 0):</span>
                <span className={`font-bold px-1.5 py-0.2 rounded ${orphanCount > 0 ? 'bg-red-950 text-red-300 border border-red-800' : 'text-emerald-400'}`}>
                  {orphanCount}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Duplicate Asset Bindings (Target: 0):</span>
                <span className={`font-bold px-1.5 py-0.2 rounded ${duplicateBindingsCount > 0 ? 'bg-red-950 text-red-300 border border-red-800' : 'text-emerald-400'}`}>
                  {duplicateBindingsCount}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Duplicate Physics Resources (Target: 0):</span>
                <span className={`font-bold px-1.5 py-0.2 rounded ${duplicatePhysicsCount > 0 ? 'bg-red-950 text-red-300 border border-red-800' : 'text-emerald-400'}`}>
                  {duplicatePhysicsCount}
                </span>
              </div>
            </div>
          </div>

          {/* Render & Scene Classification Metrics */}
          <div className="space-y-1 border-b border-slate-800 pb-2 text-[11px]">
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Scene Meshes</div>
            <div className="flex justify-between text-slate-300">
              <span>Visible Render:</span>
              <span className="font-semibold text-emerald-400">{report?.visibleRenderMeshes ?? '—'}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Visible Collision:</span>
              <span className={`font-semibold ${report && report.visibleCollisionMeshes > 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                {report?.visibleCollisionMeshes ?? '—'}
              </span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Visible Simulation:</span>
              <span className={`font-semibold ${report && report.visibleSimulationMeshes > 0 ? 'text-cyan-400' : 'text-slate-400'}`}>
                {report?.visibleSimulationMeshes ?? '—'}
              </span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Visible Debug / Proxies:</span>
              <span className={`font-semibold ${report && report.visibleDebugMeshes > 0 ? 'text-pink-400' : 'text-slate-400'}`}>
                {report?.visibleDebugMeshes ?? '—'}
              </span>
            </div>
          </div>

          {/* Warnings & Violations */}
          {report && report.issues.length > 0 && (
            <div className="p-2 bg-amber-950/30 border border-amber-900/60 rounded text-[11px] text-amber-200/90 space-y-1">
              <div className="font-semibold flex items-center gap-1.5 text-amber-300">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Detected Violations:</span>
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[10px]">
                {report.issues.map((iss, i) => (
                  <li key={i}>{iss}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Quick Debug Toggles */}
          <div className="pt-1 flex flex-wrap gap-1.5 text-[10px]">
            <button
              id="btn-toggle-contact-debug"
              onClick={() => setShowContactDebug(!showContactDebug)}
              className={`px-2 py-1 rounded border transition-colors ${showContactDebug ? 'bg-cyan-950/60 border-cyan-700 text-cyan-300' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
            >
              Sim Particles: {showContactDebug ? 'ON' : 'OFF'}
            </button>
            <button
              id="btn-toggle-bvh-debug"
              onClick={() => setShowBVHDebug(!showBVHDebug)}
              className={`px-2 py-1 rounded border transition-colors ${showBVHDebug ? 'bg-pink-950/60 border-pink-700 text-pink-300' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
            >
              BVH: {showBVHDebug ? 'ON' : 'OFF'}
            </button>
            <button
              id="btn-toggle-benchmark-scene"
              onClick={() => setShowBenchmarkScene(!showBenchmarkScene)}
              className={`px-2 py-1 rounded border transition-colors ${showBenchmarkScene ? 'bg-amber-950/60 border-amber-700 text-amber-300' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
            >
              Benchmark: {showBenchmarkScene ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Actions */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <button
              id="btn-log-audit-console"
              onClick={handleLogToConsole}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded flex items-center gap-1.5 border border-slate-700 transition-colors"
            >
              <Terminal className="w-3 h-3 text-cyan-400" />
              <span>console.table(...)</span>
            </button>
            <span className="text-[10px] text-slate-500">Ownership HUD v2</span>
          </div>
        </div>
      )}
    </div>
  );
}
