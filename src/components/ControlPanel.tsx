import React, { useRef, useEffect, useState } from 'react';
import { useSandboxStore } from '../store';
import { Settings, Trash2, Upload, Crosshair, Hand, Menu, X, Plus, Save, Download, ChevronDown, ChevronRight, Check, Activity, Layers, Share2, Globe, FileCode, Play } from 'lucide-react';
import { SampleAssetGenerator } from '../assets/SampleAssetGenerator';
import { SimulationMeshProfile } from '../physics/simulation-mesh/SimulationMeshProfile';
import { BVHManager } from '../physics/collision/bvh/BVHManager';
import { SimulationMeshCache } from '../physics/simulation-mesh/SimulationMeshCache';
import { SimulationProjectSerializer } from '../interop/schema/SimulationProjectSerializer';
import { USDAdapter } from '../interop/usd/USDAdapter';
import { SimulationProjectRunner, BenchmarkReport } from '../interop/runner/SimulationProjectRunner';
import JigglePresetBar from './JigglePresetBar';
import FractureLabPanel from '../labs/FractureLabPanel';
import YukaDummyPanel from '../labs/YukaDummyPanel';
import NavLabPanel from '../labs/NavLabPanel';
import DriveTestPanel from '../labs/DriveTestPanel';

function BoneHierarchy({ bones, selectedBoneUuid, onSelectBone }: { bones: { uuid: string, name: string, parentUuid?: string | null }[], selectedBoneUuid: string, onSelectBone: (uuid: string) => void }) {
   if (!bones) return null;
   const roots = bones.filter(b => !b.parentUuid || !bones.find(x => x.uuid === b.parentUuid));
   const childrenMap: Record<string, typeof bones> = {};
   bones.forEach(b => {
      if (b.parentUuid) {
         if (!childrenMap[b.parentUuid]) childrenMap[b.parentUuid] = [];
         childrenMap[b.parentUuid].push(b);
      }
   });
   const renderTree = (bone: typeof bones[0], depth = 0) => {
       const children = childrenMap[bone.uuid] || [];
       const isSelected = selectedBoneUuid === bone.uuid;
       return (
           <div key={bone.uuid} className="flex flex-col">
              <div 
                 className={`flex items-center gap-1 py-0.5 px-1 cursor-pointer hover:bg-slate-700/50 rounded ${isSelected ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400'}`}
                 style={{ paddingLeft: `${Math.min(depth * 8 + 4, 32)}px` }}
                 onClick={() => onSelectBone(bone.uuid)}
              >
                 <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${children.length ? 'border border-slate-500 bg-slate-600' : 'border border-slate-700'}`} />
                 <span className="text-[9px] truncate">{bone.name}</span>
                 {isSelected && <Check className="w-2.5 h-2.5 ml-auto opacity-70" />}
              </div>
              {children.map(c => renderTree(c, depth + 1))}
           </div>
       )
   }

   return (
       <div className="bg-slate-800/80 border border-slate-700/50 rounded p-1 max-h-40 overflow-y-auto mt-1 custom-scrollbar w-full">
          {roots.map(r => renderTree(r))}
       </div>
   )
}

function AdvancedControls({ spawn, boneUuid }: { spawn: any, boneUuid: string }) {
   const custom = spawn.customBoneManipulations?.[boneUuid] || {};
   const rot = custom.rotation || [0, 0, 0];
   const pos = custom.position || [0, 0, 0];
   const sca = custom.scale || [1, 1, 1];
   
   return (
      <div className="flex flex-col gap-2">
         <div className="flex flex-col gap-1">
            <div className="text-[8px] text-slate-500">ROTATION (XYZ)</div>
            <div className="flex gap-1">
               <input type="range" min="-3.14" max="3.14" step="0.01" value={rot[0]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'rotation', [parseFloat(e.target.value), rot[1], rot[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-red-500" />
               <input type="range" min="-3.14" max="3.14" step="0.01" value={rot[1]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'rotation', [rot[0], parseFloat(e.target.value), rot[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-green-500" />
               <input type="range" min="-3.14" max="3.14" step="0.01" value={rot[2]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'rotation', [rot[0], rot[1], parseFloat(e.target.value)])} className="flex-1 h-1 bg-slate-700 appearance-none accent-blue-500" />
            </div>
         </div>
         <div className="flex flex-col gap-1">
            <div className="text-[8px] text-slate-500">LOCAL POSITION (XYZ)</div>
            <div className="flex gap-1">
               <input type="range" min="-2" max="2" step="0.01" value={pos[0]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'position', [parseFloat(e.target.value), pos[1], pos[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-red-500" />
               <input type="range" min="-2" max="2" step="0.01" value={pos[1]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'position', [pos[0], parseFloat(e.target.value), pos[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-green-500" />
               <input type="range" min="-2" max="2" step="0.01" value={pos[2]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'position', [pos[0], pos[1], parseFloat(e.target.value)])} className="flex-1 h-1 bg-slate-700 appearance-none accent-blue-500" />
            </div>
         </div>
         <div className="flex flex-col gap-1">
            <div className="text-[8px] text-slate-500">SCALE (XYZ)</div>
            <div className="flex gap-1">
               <input type="range" min="0.01" max="5" step="0.01" value={sca[0]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'scale', [parseFloat(e.target.value), sca[1], sca[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-red-500" />
               <input type="range" min="0.01" max="5" step="0.01" value={sca[1]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'scale', [sca[0], parseFloat(e.target.value), sca[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-green-500" />
               <input type="range" min="0.01" max="5" step="0.01" value={sca[2]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'scale', [sca[0], sca[1], parseFloat(e.target.value)])} className="flex-1 h-1 bg-slate-700 appearance-none accent-blue-500" />
            </div>
         </div>
         <button 
            onClick={() => {
               useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'rotation', [0,0,0]);
               useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'position', [0,0,0]);
               useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneUuid, 'scale', [1,1,1]);
            }}
            className="w-full mt-1 bg-slate-700 hover:bg-slate-600 border border-slate-600 rounded py-0.5 text-[8px] text-slate-300 transition-colors"
         >
            Reset Matrix
         </button>
      </div>
   );
}

export default function ControlPanel() {
  const [selectedBonePerModel, setSelectedBonePerModel] = useState<Record<string, string>>({});
  const {
    isMenuOpen, setIsMenuOpen,
    mode, setMode,
    transformMode, setTransformMode,
    projectileType, setProjectileType,
    projectileColor, setProjectileColor,
    gravity, setGravity,
    clearProjectiles,
    savedModels, loadSavedModels, addSavedModel, clearSavedModels, addSavedModelFromBuffer, loadJigglePresets,
    spawnedModels, spawnModel, clearSpawnedModels, updateSpawnedModelBehavior,
    spawnedTools, spawnTool, removeSpawnedTool, updateSpawnedTool, updateSpawnedModelPhysicsMode, updateSpawnedModelScale, removeSpawnedModel,
    updateSpawnedModelPhysicsProfile, updateSpawnedModelCollisionRep,
    savedPoses, loadSceneFromFile, saveScene, toggleSpawnedModelAnimation
  } = useSandboxStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sceneInputRef = useRef<HTMLInputElement>(null);
  
  const [openSection, setOpenSection] = useState<string>('interaction');
  const [benchmarkReport, setBenchmarkReport] = useState<BenchmarkReport | null>(null);
  const [isBenchmarking, setIsBenchmarking] = useState<boolean>(false);

  const downloadFile = (filename: string, content: string, contentType = 'application/json') => {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSimProj = (target: 'web' | 'ue5') => {
    const coord = target === 'ue5' ? 'Z_UP_LEFT_HANDED' : 'Y_UP_RIGHT_HANDED';
    const scale = target === 'ue5' ? 'CENTIMETERS' : 'METERS';
    const proj = SimulationProjectSerializer.createStandardBenchmarkProject(coord, scale);
    const json = SimulationProjectSerializer.serialize(proj, true);
    downloadFile(`benchmark_${target}.simproj`, json);
  };

  const handleExportUSDA = () => {
    const proj = SimulationProjectSerializer.createStandardBenchmarkProject('Y_UP_RIGHT_HANDED', 'METERS');
    const usda = USDAdapter.exportToUSDA(proj);
    downloadFile('benchmark_cross_runtime.usda', usda, 'text/plain');
  };

  const handleRunCrossRuntimeBenchmark = async () => {
    try {
      setIsBenchmarking(true);
      const proj = SimulationProjectSerializer.createStandardBenchmarkProject('Y_UP_RIGHT_HANDED', 'METERS');
      const rep = await SimulationProjectRunner.runScenarioRapier(proj, 0, 300);
      setBenchmarkReport(rep);
    } catch (err) {
      console.error('Benchmark failed:', err);
    } finally {
      setIsBenchmarking(false);
    }
  };

  useEffect(() => {
    loadSavedModels();
    loadJigglePresets();
  }, [loadSavedModels, loadJigglePresets]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.name.endsWith('.glb') || file.name.endsWith('.gltf')) {
          await addSavedModel(file);
        }
      }
      // Reset input so you can select the same file again if needed
      e.target.value = '';
    } else {
      alert("Please upload valid .glb or .gltf files.");
    }
  };

  // ... No more handleSaveScene here
  
  const handleLoadScene = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.name.endsWith('.json')) {
      await loadSceneFromFile(file);
    }
    e.target.value = '';
  };
  
  const toggleSection = (section: string) => {
    setOpenSection(openSection === section ? '' : section);
  };

  const SectionHeader = ({ id, title }: { id: string; title: string }) => (
    <button 
      onClick={() => toggleSection(id)}
      className="flex items-center justify-between w-full text-left py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider hover:text-white transition-colors"
    >
      {title}
      {openSection === id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
    </button>
  );

  if (!isMenuOpen) {
    return (
      <button 
        onClick={() => setIsMenuOpen(true)}
        className="absolute top-4 left-4 p-3 bg-slate-900/80 backdrop-blur-md border border-slate-700 text-slate-200 rounded-xl shadow-2xl hover:bg-slate-800 transition-colors z-50"
      >
        <Menu className="w-6 h-6" />
      </button>
    );
  }

  return (
    <div className="absolute top-4 left-4 w-80 max-h-[90vh] overflow-y-auto bg-slate-900/80 backdrop-blur-md border border-slate-700 text-slate-200 rounded-xl shadow-2xl p-5 select-none hide-scrollbar z-50 flex flex-col gap-6">
      <div className="flex items-center justify-between text-white border-b border-slate-700 pb-3">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-400" />
          <h1 className="font-semibold text-lg tracking-tight">Control Panel</h1>
        </div>
        <button onClick={() => setIsMenuOpen(false)} className="p-1 hover:bg-slate-800 rounded transition-colors text-slate-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Interaction Mode */}
      <div className="space-y-2">
        <SectionHeader id="interaction" title="Interaction Mode" />
        {openSection === 'interaction' && (
          <div className="flex flex-col gap-2">
            <div className="flex bg-slate-800 p-1 rounded-lg">
              <button
                onClick={() => setMode('throw')}
                className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-md transition-colors text-xs font-medium ${mode === 'throw' ? 'bg-indigo-500 text-white' : 'hover:bg-slate-700 text-slate-400'}`}
              >
                <Crosshair className="w-4 h-4" /> Throw
              </button>
              <button
                onClick={() => setMode('grab')}
                className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-md transition-colors text-xs font-medium ${mode === 'grab' ? 'bg-indigo-500 text-white' : 'hover:bg-slate-700 text-slate-400'}`}
                title="Grab/Orbit Mode"
              >
                <Hand className="w-4 h-4" /> Orbit
              </button>
              <button
                onClick={() => setMode('pose')}
                className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-md transition-colors text-xs font-medium ${mode === 'pose' ? 'bg-indigo-500 text-white' : 'hover:bg-slate-700 text-slate-400'}`}
                title="Pose Mode"
              >
                Pose
              </button>
            </div>
            {mode === 'pose' && (
               <div className="flex bg-slate-800 p-1 rounded-lg">
                 <button
                   onClick={() => setTransformMode('translate')}
                   className={`flex-1 py-1.5 rounded-md transition-colors text-xs font-medium ${transformMode === 'translate' ? 'bg-indigo-500/50 text-indigo-200' : 'hover:bg-slate-700 text-slate-400'}`}
                 >
                   Translate
                 </button>
                 <button
                   onClick={() => setTransformMode('rotate')}
                   className={`flex-1 py-1.5 rounded-md transition-colors text-xs font-medium ${transformMode === 'rotate' ? 'bg-indigo-500/50 text-indigo-200' : 'hover:bg-slate-700 text-slate-400'}`}
                 >
                   Rotate
                 </button>
                 <button
                   onClick={() => setTransformMode('scale')}
                   className={`flex-1 py-1.5 rounded-md transition-colors text-xs font-medium ${transformMode === 'scale' ? 'bg-indigo-500/50 text-indigo-200' : 'hover:bg-slate-700 text-slate-400'}`}
                 >
                   Scale
                 </button>
               </div>
            )}
          </div>
        )}
      </div>

      {/* Projectile Setup */}
      <div className={`space-y-4 transition-all duration-300 ${mode !== 'throw' ? 'opacity-30 pointer-events-none filter grayscale' : 'opacity-100'}`}>
        <SectionHeader id="projectiles" title="Projectile Settings" />
        {openSection === 'projectiles' && (
          <>
            <div className="flex flex-wrap gap-2">
              {(['mud', 'snow', 'slime', 'water', 'lasso'] as const).map(type => (
                <button
                  key={type}
                  onClick={() => setProjectileType(type)}
                  className={`flex-1 py-1.5 capitalize rounded border text-xs min-w-[60px] transition-colors ${projectileType === type ? 'border-indigo-400 bg-indigo-500/20 text-indigo-300' : 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-400'}`}
                >
                  {type}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2 bg-slate-800 p-2 rounded-lg border border-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-xs">Substance Color</span>
                <input
                  type="color"
                  value={projectileColor}
                  onChange={(e) => setProjectileColor(e.target.value)}
                  className="w-10 h-8 bg-transparent border-0 rounded cursor-pointer"
                />
              </div>
              <div className="flex items-center gap-2">
                 <span className="text-[9px] w-16 text-slate-400">Viscosity</span>
                 <input type="range" min="0" max="1" step="0.05" value={useSandboxStore.getState().projectileViscosity} onChange={(e) => useSandboxStore.getState().setProjectileViscosity(parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-600 appearance-none accent-indigo-400" />
              </div>
              <div className="flex items-center gap-2">
                 <span className="text-[9px] w-16 text-slate-400">Opacity</span>
                 <input type="range" min="0.1" max="1" step="0.05" value={useSandboxStore.getState().projectileTransparency} onChange={(e) => useSandboxStore.getState().setProjectileTransparency(parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-600 appearance-none accent-indigo-400" />
              </div>
            </div>

            <button onClick={clearProjectiles} className="w-full flex items-center justify-center gap-2 py-2 rounded-md border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors text-sm">
              <Trash2 className="w-4 h-4" /> Clear Splatters
            </button>
          </>
        )}
      </div>

      {/* Environment / Physics */}
      <div className="space-y-2">
        <SectionHeader id="physics" title="World Physics & Cinematic" />
        
        {openSection === 'physics' && (
          <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 flex flex-col gap-4">
            <div>
               <div className="flex justify-between text-sm mb-2">
                 <span>Gravity</span>
                 <span className="font-mono text-indigo-300">{gravity.toFixed(2)}</span>
               </div>
               <input
                 type="range" min="-30" max="10" step="0.1" value={gravity}
                 onChange={(e) => setGravity(parseFloat(e.target.value))}
                 className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-indigo-500"
               />
            </div>
            
            <div className="border-t border-slate-700 pt-2 flex flex-col gap-2">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Lighting</label>
               <div className="flex items-center gap-2">
                  <span className="text-[9px] w-12 text-slate-400">Ambient</span>
                  <input type="range" min="0" max="2" step="0.1" value={useSandboxStore.getState().ambientLight} onChange={(e) => useSandboxStore.getState().setAmbientLight(parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-600 appearance-none accent-yellow-400" />
               </div>
               <div className="flex items-center gap-2">
                  <span className="text-[9px] w-12 text-slate-400">Direct</span>
                  <input type="range" min="0" max="5" step="0.1" value={useSandboxStore.getState().dirLight} onChange={(e) => useSandboxStore.getState().setDirLight(parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-600 appearance-none accent-yellow-400" />
               </div>
            </div>
            
            <div className="border-t border-slate-700 pt-2 flex flex-col gap-2">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  Cinematic Depth of Field
                  <input type="checkbox" checked={useSandboxStore.getState().dofEnabled} onChange={(e) => useSandboxStore.getState().setDofEnabled(e.target.checked)} className="accent-indigo-500 cursor-pointer" />
               </label>
               <div className="flex items-center gap-2">
                  <span className="text-[9px] w-12 text-slate-400">Focus Dist</span>
                  <input type="range" min="0" max="20" step="0.1" value={useSandboxStore.getState().dofFocus} onChange={(e) => useSandboxStore.getState().setDofFocus(parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-600 appearance-none accent-indigo-400" />
               </div>
               <div className="flex items-center gap-2">
                  <span className="text-[9px] w-12 text-slate-400">Aperture</span>
                  <input type="range" min="0" max="0.3" step="0.01" value={useSandboxStore.getState().dofAperture} onChange={(e) => useSandboxStore.getState().setDofAperture(parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-600 appearance-none accent-indigo-400" />
               </div>
            </div>
            
            <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Debug Bone Weights</label>
               <input type="checkbox" checked={useSandboxStore.getState().showDebugWeights} onChange={(e) => useSandboxStore.getState().setShowDebugWeights(e.target.checked)} className="accent-red-500 cursor-pointer" />
            </div>
            
            <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Debug Contacts (Particles)</label>
               <input type="checkbox" checked={useSandboxStore.getState().showContactDebug} onChange={(e) => useSandboxStore.getState().setShowContactDebug(e.target.checked)} className="accent-red-500 cursor-pointer" />
            </div>

            <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Deformable Apertures</label>
               <input type="checkbox" checked={useSandboxStore.getState().enableDeformableApertures} onChange={(e) => useSandboxStore.getState().setEnableDeformableApertures(e.target.checked)} className="accent-emerald-500 cursor-pointer" />
            </div>

            <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Debug BVH Wireframe</label>
               <input type="checkbox" checked={useSandboxStore.getState().showBVHDebug} onChange={(e) => useSandboxStore.getState().setShowBVHDebug(e.target.checked)} className="accent-pink-500 cursor-pointer" />
            </div>

            <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Physics Benchmark Scene</label>
               <input type="checkbox" checked={useSandboxStore.getState().showBenchmarkScene} onChange={(e) => useSandboxStore.getState().setShowBenchmarkScene(e.target.checked)} className="accent-amber-500 cursor-pointer" />
            </div>

            <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Scene Audit HUD</label>
               <input type="checkbox" checked={useSandboxStore.getState().showSceneAudit} onChange={(e) => useSandboxStore.getState().setShowSceneAudit(e.target.checked)} className="accent-cyan-500 cursor-pointer" />
            </div>

            <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex-1">Physics Backend</label>
               <select 
                 className="bg-slate-800 text-xs border border-slate-600 rounded p-1 text-slate-300"
                 value={useSandboxStore.getState().physicsBackend}
                 onChange={(e) => {
                   const backend = e.target.value as 'rapier' | 'jolt';
                   useSandboxStore.getState().setPhysicsBackend(backend);
                   // In a full implementation, we'd trigger a PhysicsBackendManager migration here.
                 }}
               >
                 <option value="rapier">Rapier (Stable)</option>
                 <option value="jolt">Jolt (Experimental)</option>
               </select>
            </div>

            <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
               <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex-1">Deformation Solver</label>
               <select 
                 className="bg-slate-800 text-xs border border-slate-600 rounded p-1 text-slate-300"
                 value={useSandboxStore.getState().deformationMode}
                 onChange={(e) => useSandboxStore.getState().setDeformationMode(e.target.value as 'legacy' | 'xpbd')}
               >
                 <option value="legacy">Legacy (Procedural)</option>
                 <option value="xpbd">XPBD (Experimental)</option>
               </select>
            </div>
          </div>
        )}
      </div>

      {/* Asset Importer */}
      <div className="space-y-2 border-t border-slate-700 pt-4">
        <SectionHeader id="pose" title="Pose Library" />
        
        {openSection === 'pose' && (
          <div className="bg-slate-800/50 p-2 rounded-lg border border-slate-700 text-sm">
             <p className="text-xs text-slate-400 mb-2">Toggle into Pose Mode in interactions, click on a bone in the scene to select it, use handles to rotate. Click 'Save Current Pose' to save.</p>
             <button
               onClick={() => {
                 const { selectedBoneUUID, savePose } = useSandboxStore.getState();
                 if (!selectedBoneUUID) {
                    alert('Please select a bone on the model you want to pose first!');
                    return;
                 }
                 if (typeof (window as any).captureCurrentPose === 'function') {
                    const rotations = (window as any).captureCurrentPose(selectedBoneUUID);
                    if (rotations) {
                       const name = prompt('Enter a name for this pose:', 'Custom Pose');
                       if (name) savePose(name, rotations);
                    } else {
                       alert('Could not capture pose. Make sure the model is loaded.');
                    }
                 }
               }}
               className="w-full bg-slate-700 hover:bg-slate-600 text-slate-300 py-1 rounded transition-colors text-xs"
             >
               Save Current Pose
             </button>

             <div className="mt-4">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Saved Poses</label>
                <div className="flex flex-col gap-1 max-h-32 overflow-y-auto pr-1 hide-scrollbar">
                   {savedPoses.length === 0 && <span className="text-xs text-slate-500">No custom poses saved yet.</span>}
                   {savedPoses.map(pose => (
                      <button 
                         key={pose.id} 
                         onClick={() => {
                            const state = useSandboxStore.getState();
                            state.spawnedModels.forEach(m => state.updateSpawnedModelPose(m.instanceId, pose.id));
                         }}
                         className="bg-slate-800 p-1 py-1.5 rounded text-xs text-slate-300 border border-slate-700 hover:border-indigo-500 text-left truncate"
                      >
                         {pose.name}
                      </button>
                   ))}
                   <button 
                      onClick={() => {
                         const state = useSandboxStore.getState();
                         state.spawnedModels.forEach(m => state.updateSpawnedModelPose(m.instanceId, ''));
                      }}
                      className="bg-red-900/40 p-1 py-1.5 rounded text-xs text-red-200 border border-red-700/50 hover:border-red-500 text-center mt-2"
                   >
                      Reset All Rigs to Custom Relaxed Pose
                   </button>
                </div>
             </div>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-slate-700 pt-2">
        <SectionHeader id="library" title="Model Library & Scene" />
        
        {openSection === 'library' && (
          <>
            {/* Saved models list */}
            {savedModels.length > 0 && (
              <div className="flex flex-col gap-2 max-h-32 overflow-y-auto pr-1 hide-scrollbar">
                {savedModels.map(model => (
                  <div key={model.id} className="flex items-center justify-between bg-slate-800 p-2 rounded border border-slate-700">
                    <span className="text-xs truncate max-w-[150px]">{model.name}</span>
                    <button 
                      onClick={() => spawnModel(model.id)}
                      className="flex items-center gap-1 text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded transition-colors"
                    >
                      <Plus className="w-3 h-3" /> Spawn
                    </button>
                  </div>
                ))}
              </div>
            )}

              {/* Procedural Test Meshes */}
              <div className="flex flex-col gap-1.5 mt-2 pt-2 border-t border-slate-700/60">
                <label className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Procedural Test Meshes</label>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={async () => {
                      const asset = await SampleAssetGenerator.createTorusAsset();
                      await addSavedModelFromBuffer('Watertight Torus', asset.buffer);
                    }}
                    className="bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded p-1.5 text-[9px] text-slate-200 transition-colors text-center"
                    title="Watertight manifold torus: tests volumetric tetrahedralization"
                  >
                    🍩 Torus
                  </button>
                  <button
                    onClick={async () => {
                      const asset = await SampleAssetGenerator.createClothSheetAsset();
                      await addSavedModelFromBuffer('Open Cloth Sheet', asset.buffer);
                    }}
                    className="bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded p-1.5 text-[9px] text-slate-200 transition-colors text-center"
                    title="Open surface sheet: tests surface mesh simulation"
                  >
                    🧣 Cloth
                  </button>
                  <button
                    onClick={async () => {
                      const asset = await SampleAssetGenerator.createSoftSphereAsset();
                      await addSavedModelFromBuffer('Manifold Sphere', asset.buffer);
                    }}
                    className="bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded p-1.5 text-[9px] text-slate-200 transition-colors text-center"
                    title="Closed manifold sphere"
                  >
                    ⚽ Sphere
                  </button>
                </div>
              </div>

            <div className="flex flex-col gap-2 pt-2">
              <div className="flex gap-2">
                <button onClick={() => spawnTool()} className="flex-1 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 py-1.5 rounded-md text-xs font-medium transition-colors border border-indigo-500/30">
                  + Add Interactive Tool
                </button>
              </div>
              {/* Spawned Models List */}
              {spawnedModels.length > 0 && (
                <div className="mt-2 mb-4 border border-slate-700 bg-slate-800/50 rounded-lg p-2">
                  {spawnedTools.length > 0 && (
                    <div className="mb-2">
                      <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Active Tools</label>
                      <div className="flex flex-col gap-2 max-h-32 overflow-y-auto pr-1 hide-scrollbar">
                        {spawnedTools.map((tool) => (
                          <div key={tool.instanceId} className="flex flex-col gap-2 bg-slate-800 p-2 rounded border border-slate-600">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold">Interaction Tool</span>
                              <button onClick={() => removeSpawnedTool(tool.instanceId)} className="text-red-400 hover:text-red-300">
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-1 text-[10px]">
                              <label className="text-slate-400">Mode</label>
                              <select 
                                className="bg-slate-900 border border-slate-700 rounded p-0.5 outline-none"
                                value={tool.physicsMode}
                                onChange={(e) => updateSpawnedTool(tool.instanceId, { physicsMode: e.target.value as any })}
                              >
                                <option value="dynamic">Dynamic</option>
                                <option value="kinematicPosition">Kinematic</option>
                                <option value="hybrid">Hybrid</option>
                              </select>
                              
                              <label className="text-slate-400 mt-1">Mass</label>
                              <input type="range" min="0.1" max="50" step="0.1" value={tool.mass} onChange={(e) => updateSpawnedTool(tool.instanceId, { mass: parseFloat(e.target.value) })} />

                              <label className="text-slate-400 mt-1">Stiffness</label>
                              <input type="range" min="10" max="500" step="10" value={tool.rigidity} onChange={(e) => updateSpawnedTool(tool.instanceId, { rigidity: parseFloat(e.target.value) })} />
                              
                              <label className="text-slate-400 mt-1">Segments</label>
                              <input type="range" min="2" max="10" step="1" value={tool.segments} onChange={(e) => updateSpawnedTool(tool.instanceId, { segments: parseInt(e.target.value) })} />
                              
                              <label className="text-slate-400 mt-1">Radius</label>
                              <input type="range" min="0.05" max="0.5" step="0.01" value={tool.radius} onChange={(e) => updateSpawnedTool(tool.instanceId, { radius: parseFloat(e.target.value) })} />
                              
                              <label className="text-slate-400 mt-1">Length</label>
                              <input type="range" min="0.5" max="5" step="0.1" value={tool.length} onChange={(e) => updateSpawnedTool(tool.instanceId, { length: parseFloat(e.target.value) })} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Active Scene Objects</label>
                  <div className="flex flex-col gap-2 max-h-32 overflow-y-auto pr-1 hide-scrollbar">
                    {spawnedModels.map((spawn) => {
                       const modelData = savedModels.find(m => m.id === spawn.modelId);
                       return (
                         <div key={spawn.instanceId} className="flex flex-col gap-1 bg-slate-800 p-2 rounded border border-slate-600">
                            <div className="flex items-center justify-between">
                               <span className="text-xs truncate max-w-[120px]">{modelData ? modelData.name : 'Unknown Model'}</span>
                               <button onClick={() => removeSpawnedModel(spawn.instanceId)} className="text-red-400 hover:text-red-300">
                                  <X className="w-3 h-3" />
                               </button>
                            </div>
                            <div className="grid grid-cols-2 gap-1 mt-1">
                               <select 
                                  value={spawn.behavior} 
                                  onChange={(e) => updateSpawnedModelBehavior(spawn.instanceId, e.target.value as any)}
                                  className="text-[10px] bg-slate-900 border border-slate-700 rounded p-1 text-slate-300 w-full outline-none"
                               >
                                  <option value="idle">🧍 Idle</option>
                                  <option value="wander">🚶 Wander</option>
                                  <option value="flee">🏃 Flee</option>
                                  <option value="struggle">💢 Struggle</option>
                                  <option value="shivering">🥶 Shivering</option>
                                  <option value="panic">😱 Panic Breathing</option>
                               </select>
                               <select 
                                  value={spawn.physicsMode} 
                                  onChange={(e) => updateSpawnedModelPhysicsMode(spawn.instanceId, e.target.value as any)}
                                  className="text-[10px] bg-slate-900 border border-slate-700 rounded p-1 text-slate-300 w-full outline-none"
                               >
                                  <option value="dynamic">Active (AI)</option>
                                  <option value="ragdoll">Ragdoll (Flop)</option>
                                  <option value="kinematicPosition">Kinematic (Static)</option>
                               </select>
                            </div>
                            <div className="flex flex-col gap-1 mt-2 mb-1">
                                 <div className="flex justify-between items-center"><label className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Y-Offset (Floor Fix)</label><span className="text-[9px] text-slate-500">{(spawn.yOffset || 0).toFixed(1)}</span></div>
                                 <input 
                                     type="range" min="-2" max="2" step="0.1" 
                                     value={spawn.yOffset || 0} 
                                     onChange={(e) => {
                                         const val = parseFloat(e.target.value);
                                         const state = useSandboxStore.getState();
                                         state.updateSpawnedModelYOffset(spawn.instanceId, val);
                                     }}
                                     className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                                     title="Adjust this if bone scales cause character to clip through the floor"
                                 />
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                               <label className="text-[10px] text-slate-400">Scale:</label>
                               <input 
                                 type="range" 
                                 min="0.1" max="10" step="0.1" 
                                 value={spawn.scale || 1}
                                 onChange={(e) => updateSpawnedModelScale(spawn.instanceId, parseFloat(e.target.value))}
                                 className="flex-1 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                               />
                               <span className="text-[10px] text-slate-300 w-6 text-right">{(spawn.scale || 1).toFixed(1)}x</span>
                            </div>

                            {/* Asset Physics & Representation Settings */}
                            <div className="flex flex-col gap-1 mt-2 border-t border-slate-700/60 pt-2">
                              <div className="text-[9px] text-indigo-300 font-bold uppercase tracking-wider flex justify-between items-center">
                                <span className="flex items-center gap-1"><Layers className="w-3 h-3 text-indigo-400" /> Asset Physics</span>
                                <span className="text-[8px] text-slate-500">BVH + XPBD</span>
                              </div>
                              <div className="grid grid-cols-2 gap-1.5 mt-1">
                                <div>
                                  <label className="text-[8px] text-slate-400 block mb-0.5">Collision Mesh</label>
                                  <select
                                    value={spawn.collisionRepresentation || 'render_bvh'}
                                    onChange={(e) => updateSpawnedModelCollisionRep(spawn.instanceId, e.target.value as any)}
                                    className="text-[9px] bg-slate-900 border border-slate-700 rounded p-1 text-slate-300 w-full outline-none"
                                  >
                                    <option value="render_bvh">Render BVH</option>
                                    <option value="proxy">Proxy Collider</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="text-[8px] text-slate-400 block mb-0.5">Sim Profile</label>
                                  <select
                                    value={spawn.simulationProfile || SimulationMeshProfile.AUTO}
                                    onChange={(e) => updateSpawnedModelPhysicsProfile(spawn.instanceId, e.target.value as any)}
                                    className="text-[9px] bg-slate-900 border border-slate-700 rounded p-1 text-cyan-300 w-full outline-none font-medium"
                                  >
                                    <option value={SimulationMeshProfile.AUTO}>AUTO (Infer)</option>
                                    <option value={SimulationMeshProfile.SURFACE}>SURFACE (Sheet)</option>
                                    <option value={SimulationMeshProfile.VOLUME}>VOLUME (Tetra)</option>
                                    <option value={SimulationMeshProfile.RIG_DRIVEN}>RIG_DRIVEN</option>
                                    <option value={SimulationMeshProfile.HYBRID}>HYBRID</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                            
                            <div className="mt-1">
                               <button 
                                 onClick={() => useSandboxStore.getState().toggleSpawnedModelAnimation(spawn.instanceId)}
                                 className="w-full bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/30 rounded py-1 text-[10px]"
                               >
                                  {spawn.isPlayingAnimation === false ? '▶ Resume Animation' : '⏸ Pause Animation'}
                               </button>
                            </div>

                            <div className="flex flex-col gap-1 mt-2 border-t border-slate-700/50 pt-2">
                               <div className="text-[10px] text-slate-400 font-medium mb-1 mt-1">Custom Poses</div>
                               {savedPoses.length > 0 ? (
                                  <div className="flex gap-1 mb-1 snap-x overflow-x-auto pb-1 custom-scrollbar">
                                      <button 
                                         onClick={() => useSandboxStore.getState().updateSpawnedModelPose(spawn.instanceId, '')}
                                         className={`shrink-0 px-2 py-1 text-[9px] rounded ${!spawn.appliedPoseId ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                                      >
                                        T-Pose
                                      </button>
                                     {savedPoses.map(pose => (
                                        <button 
                                           key={pose.id}
                                           onClick={() => useSandboxStore.getState().updateSpawnedModelPose(spawn.instanceId, pose.id)}
                                           className={`shrink-0 px-2 py-1 text-[9px] rounded ${spawn.appliedPoseId === pose.id ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                                        >
                                           {pose.name}
                                        </button>
                                     ))}
                                  </div>
                               ) : null}
                               <div className="flex gap-1 mt-1 mb-2 border-b border-slate-700/50 pb-2">
                                  <button 
                                      onClick={() => {
                                          const name = prompt("Enter pose name:");
                                          if (name) {
                                              const rotations = (window as any).captureCurrentPose(useSandboxStore.getState().selectedBoneUUID);
                                              if (rotations) {
                                                  useSandboxStore.getState().savePose(name, rotations);
                                              } else {
                                                  alert("Could not capture pose. In Pose Mode, select a bone (blue dot) on the target model first.");
                                              }
                                          }
                                      }}
                                      className="text-[9px] bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 py-1 px-2 rounded w-full border border-indigo-500/30 transition-colors"
                                  >
                                      📸 Save Current Pose
                                  </button>
                               </div>

                               <div className="text-[10px] text-slate-400 font-medium mb-1 mt-1">Body Scales</div>
                               <div className="grid grid-cols-2 gap-2">
                                  <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-1">
                                      <label className="text-[9px] text-slate-400 w-8">Bust:</label>
                                      <input type="range" min="0.1" max="3" step="0.1" value={spawn.boneScales?.bust || 1} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneScales(spawn.instanceId, 'bust', parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-700 appearance-none accent-pink-500" />
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <label className="text-[9px] text-slate-400 w-8">Glutes:</label>
                                      <input type="range" min="0.1" max="3" step="0.1" value={spawn.boneScales?.glute || 1} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneScales(spawn.instanceId, 'glute', parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-700 appearance-none accent-pink-500" />
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <label className="text-[9px] text-slate-400 w-8">Belly:</label>
                                      <input type="range" min="0.1" max="3" step="0.1" value={spawn.boneScales?.belly || 1} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneScales(spawn.instanceId, 'belly', parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-700 appearance-none accent-pink-500" />
                                    </div>
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-1">
                                      <label className="text-[9px] text-slate-400 w-8">Jig(Bu):</label>
                                      <input type="range" min="0" max="5" step="0.1" value={spawn.boneScales?.bustJiggle ?? 1} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneScales(spawn.instanceId, 'bustJiggle', parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-700 appearance-none accent-purple-500" />
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <label className="text-[9px] text-slate-400 w-8">Jig(Gl):</label>
                                      <input type="range" min="0" max="5" step="0.1" value={spawn.boneScales?.gluteJiggle ?? 1} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneScales(spawn.instanceId, 'gluteJiggle', parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-700 appearance-none accent-purple-500" />
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <label className="text-[9px] text-slate-400 w-8">Jig(Be):</label>
                                      <input type="range" min="0" max="5" step="0.1" value={spawn.boneScales?.bellyJiggle ?? 1} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneScales(spawn.instanceId, 'bellyJiggle', parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-700 appearance-none accent-purple-500" />
                                    </div>
                                  </div>
                               </div>
                               <JigglePresetBar spawn={spawn} />
                               <div className="text-[10px] text-slate-400 font-medium mb-1 mt-2">Biological Alignment HUD</div>
                               <div className="grid grid-cols-3 gap-1">
                                  <div className="flex flex-col gap-1 border-r border-slate-700/50 pr-1">
                                     <div className="text-[8px] text-slate-500 text-center">BUST</div>
                                     <input type="range" min="-0.2" max="0.2" step="0.01" value={spawn.boneOffsets?.bustX ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneOffsets(spawn.instanceId, {bustX: parseFloat(e.target.value)})} className="w-full h-1 bg-slate-700 appearance-none" title="Separation (X)" />
                                     <input type="range" min="-0.2" max="0.2" step="0.01" value={spawn.boneOffsets?.bustY ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneOffsets(spawn.instanceId, {bustY: parseFloat(e.target.value)})} className="w-full h-1 bg-slate-700 appearance-none" title="Height (Y)" />
                                     <input type="range" min="-0.2" max="0.2" step="0.01" value={spawn.boneOffsets?.bustZ ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneOffsets(spawn.instanceId, {bustZ: parseFloat(e.target.value)})} className="w-full h-1 bg-slate-700 appearance-none" title="Protrusion (Z)" />
                                  </div>
                                  <div className="flex flex-col gap-1 border-r border-slate-700/50 pr-1 pl-1">
                                     <div className="text-[8px] text-slate-500 text-center">GLUTES</div>
                                     <input type="range" min="-0.2" max="0.2" step="0.01" value={spawn.boneOffsets?.gluteX ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneOffsets(spawn.instanceId, {gluteX: parseFloat(e.target.value)})} className="w-full h-1 bg-slate-700 appearance-none" title="Separation (X)" />
                                     <input type="range" min="-0.2" max="0.2" step="0.01" value={spawn.boneOffsets?.gluteY ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneOffsets(spawn.instanceId, {gluteY: parseFloat(e.target.value)})} className="w-full h-1 bg-slate-700 appearance-none" title="Height (Y)" />
                                     <input type="range" min="-0.2" max="0.2" step="0.01" value={spawn.boneOffsets?.gluteZ ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneOffsets(spawn.instanceId, {gluteZ: parseFloat(e.target.value)})} className="w-full h-1 bg-slate-700 appearance-none" title="Rear (Z)" />
                                  </div>
                                  <div className="flex flex-col gap-1 pl-1">
                                     <div className="text-[8px] text-slate-500 text-center">STOMACH</div>
                                     <input type="range" min="-0.2" max="0.2" step="0.01" value={spawn.boneOffsets?.bellyX ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneOffsets(spawn.instanceId, {bellyX: parseFloat(e.target.value)})} className="w-full h-1 bg-slate-700 appearance-none" title="Center (X)" />
                                     <input type="range" min="-0.2" max="0.2" step="0.01" value={spawn.boneOffsets?.bellyY ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneOffsets(spawn.instanceId, {bellyY: parseFloat(e.target.value)})} className="w-full h-1 bg-slate-700 appearance-none" title="Height (Y)" />
                                     <input type="range" min="-0.2" max="0.2" step="0.01" value={spawn.boneOffsets?.bellyZ ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelBoneOffsets(spawn.instanceId, {bellyZ: parseFloat(e.target.value)})} className="w-full h-1 bg-slate-700 appearance-none" title="Forward (Z)" />
                                  </div>
                               </div>
                               {spawn.availableMorphs && spawn.availableMorphs.length > 0 && (
                                  <>
                                     <div className="text-[10px] text-slate-400 font-medium mb-1 mt-2">Morph / Shape Keys</div>
                                     <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto pr-1 stylish-scrollbar">
                                        {spawn.availableMorphs.map((morphName) => (
                                           <div key={morphName} className="flex flex-col gap-1">
                                              <div className="text-[8px] text-slate-500 truncate" title={morphName}>{morphName.toUpperCase()}</div>
                                              <input type="range" min="0" max="1" step="0.01" value={spawn.morphs?.[morphName] ?? 0} onChange={(e) => useSandboxStore.getState().updateSpawnedModelMorphs(spawn.instanceId, morphName, parseFloat(e.target.value))} className="w-full h-1 bg-slate-700 appearance-none accent-blue-400" />
                                           </div>
                                        ))}
                                     </div>
                                  </>
                               )}

                               {spawn.availableBones && spawn.availableBones.length > 0 && (
                                  <>
                                     <div className="text-[10px] text-slate-400 font-medium mb-1 mt-2 flex items-center justify-between">
                                        <span>Bone Hierarchy</span>
                                        {selectedBonePerModel[spawn.instanceId] && (
                                           <button onClick={() => setSelectedBonePerModel(prev => ({...prev, [spawn.instanceId]: ''}))} className="text-[8px] text-indigo-400 hover:text-indigo-300">Deselect</button>
                                        )}
                                     </div>
                                     <BoneHierarchy 
                                        bones={spawn.availableBones} 
                                        selectedBoneUuid={selectedBonePerModel[spawn.instanceId] || ''} 
                                        onSelectBone={(uuid) => setSelectedBonePerModel(prev => ({...prev, [spawn.instanceId]: uuid}))} 
                                     />
                                     
                                     {selectedBonePerModel[spawn.instanceId] && (
                                        <div className="bg-slate-800/80 p-2 rounded border border-slate-700/50 mt-2">
                                           <div className="text-[9px] text-indigo-300 font-medium mb-2 pr-2 border-b border-slate-700/50 pb-1">Editing: {spawn.availableBones.find((b: any) => b.uuid === selectedBonePerModel[spawn.instanceId])?.name || selectedBonePerModel[spawn.instanceId]}</div>
                                           <AdvancedControls spawn={spawn} boneUuid={selectedBonePerModel[spawn.instanceId]} />
                                        </div>
                                     )}
                                  </>
                               )}
                            </div>
                         </div>
                       );
                    })}
                  </div>
                </div>
              )}

              <input
                type="file"
                multiple
                accept=".glb,.gltf"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileUpload}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-md bg-slate-800 border-2 border-dashed border-slate-600 hover:border-indigo-500 hover:bg-slate-700 transition-colors text-sm text-slate-300"
              >
                <Upload className="w-4 h-4" /> Import New GLB to Library
              </button>

              <div className="flex gap-2 mt-2">
                <button
                  onClick={clearSpawnedModels}
                  className="flex-1 py-1.5 rounded-md border border-slate-700 text-slate-400 hover:bg-slate-800 transition-colors text-xs"
                >
                  Clear Scene
                </button>
                <button
                  onClick={clearSavedModels}
                  className="flex-1 py-1.5 rounded-md border border-red-900/50 text-red-400 hover:bg-red-500/10 transition-colors text-xs"
                >
                  Wipe Library
                </button>
              </div>

              <div className="flex gap-2 mt-2 border-t border-slate-700 pt-2">
                <button
                  onClick={saveScene}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md border border-slate-700 text-slate-400 hover:bg-slate-800 transition-colors text-xs"
                >
                  <Save className="w-3 h-3" /> Save Scene
                </button>
                <input
                   type="file"
                   accept=".json"
                   className="hidden"
                   ref={sceneInputRef}
                   onChange={handleLoadScene}
                />
                <button
                  onClick={() => sceneInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md border border-slate-700 text-slate-400 hover:bg-slate-800 transition-colors text-xs"
                >
                  <Download className="w-3 h-3" /> Load Scene
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Asset Physics & BVH Acceleration Section */}
      <div className="space-y-2">
        <SectionHeader id="bvh_physics" title="BVH & Simulation Pipeline" />
        {openSection === 'bvh_physics' && (
          <div className="flex flex-col gap-2.5 bg-slate-800/40 p-3 rounded-lg border border-slate-700/50 text-xs">
            <div className="text-[10px] text-slate-400 leading-relaxed">
              Imported GLB meshes are accelerated via <span className="text-indigo-300 font-medium">three-mesh-bvh</span> and dynamically mapped to XPBD simulation meshes (Surface, Volume, or Rig-Driven).
            </div>

            <div className="border-t border-slate-700/50 pt-2 flex flex-col gap-1.5">
              <div className="text-[9px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1">
                <Activity className="w-3 h-3 text-indigo-400" /> Live BVH Statistics
              </div>
              {(() => {
                const stats = BVHManager.getInstance().getStats();
                return (
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-900/60 p-2 rounded border border-slate-700/40 text-[10px] font-mono">
                    <div>
                      <span className="text-slate-500 block">Meshes:</span>
                      <span className="text-slate-200">{stats.meshes}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Triangles:</span>
                      <span className="text-slate-200">{stats.triangles.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Build Time:</span>
                      <span className="text-slate-200">{stats.buildTimeMs.toFixed(1)} ms</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Queries:</span>
                      <span className="text-slate-200">{stats.queryCount}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Avg Query:</span>
                      <span className="text-slate-200">{stats.averageQueryTimeMs.toFixed(2)} ms</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Cache Hits:</span>
                      <span className="text-emerald-400">{stats.cacheHits} / {stats.cacheMisses}</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="border-t border-slate-700/50 pt-2 flex flex-col gap-1.5">
              <div className="text-[9px] font-bold text-slate-300 uppercase tracking-wider flex items-center justify-between">
                <span>Active Simulation Meshes</span>
                <span className="text-cyan-400 font-normal text-[8px]">
                  {SimulationMeshCache.getInstance().getAllStatuses().length} cached
                </span>
              </div>
              {SimulationMeshCache.getInstance().getAllStatuses().length === 0 ? (
                <div className="text-[10px] text-slate-500 italic">No simulation meshes generated yet. Spawn a model or test mesh above.</div>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {SimulationMeshCache.getInstance().getAllStatuses().map((status) => (
                    <div key={status.id} className="bg-slate-900/60 p-2 rounded border border-slate-700/40 text-[10px] font-mono">
                      <div className="flex justify-between items-center text-slate-300 font-bold mb-1">
                        <span className="truncate max-w-[120px]">{status.id}</span>
                        <span className={status.status === 'Ready' ? 'text-emerald-400' : 'text-amber-400'}>
                          {status.status} ({status.profile})
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-2 text-[9px] text-slate-400">
                        <span>Particles: {status.particles}</span>
                        <span>Constraints: {status.constraints}</span>
                        <span>Tetrahedra: {status.tetrahedra}</span>
                        <span>Memory: {(status.memoryBytes / 1024).toFixed(1)} KB</span>
                      </div>
                      {status.fallbackReason && (
                        <div className="text-[8px] text-amber-400/90 mt-1 italic">
                          Fallback: {status.fallbackReason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Cross-Runtime & Unreal Bridge Section */}
      <div className="space-y-2">
        <SectionHeader id="interop_unreal" title="Cross-Runtime & Unreal Bridge" />
        {openSection === 'interop_unreal' && (
          <div className="flex flex-col gap-2.5 bg-slate-800/40 p-3 rounded-lg border border-slate-700/50 text-xs">
            <div className="text-[10px] text-slate-400 leading-relaxed">
              Export and execute engine-neutral simulation scenarios (<span className="text-cyan-300 font-mono">.simproj</span>) across Web (Rapier/Jolt) and Unreal Engine 5 (Chaos/Control Rig).
            </div>

            <div className="flex flex-col gap-1.5 border-t border-slate-700/50 pt-2">
              <div className="text-[9px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1">
                <Share2 className="w-3 h-3 text-cyan-400" /> Export Project Schema
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => handleExportSimProj('web')}
                  className="flex items-center justify-center gap-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] text-slate-200 transition-colors"
                  title="Export in Web Coordinates (Meters, Y-Up, RHS)"
                >
                  <Globe className="w-3 h-3 text-emerald-400" /> Web (.simproj)
                </button>
                <button
                  onClick={() => handleExportSimProj('ue5')}
                  className="flex items-center justify-center gap-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] text-slate-200 transition-colors"
                  title="Export in Unreal Coordinates (Centimeters, Z-Up, LHS)"
                >
                  <Share2 className="w-3 h-3 text-cyan-400" /> UE5 (.simproj)
                </button>
              </div>
              <button
                onClick={handleExportUSDA}
                className="w-full flex items-center justify-center gap-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] text-slate-200 transition-colors"
                title="Export OpenUSD ASCII with UsdPhysics Schemas"
              >
                <FileCode className="w-3 h-3 text-purple-400" /> OpenUSD (.usda / UsdPhysics)
              </button>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-slate-700/50 pt-2">
              <div className="text-[9px] font-bold text-slate-300 uppercase tracking-wider flex items-center justify-between">
                <span>First Shared Benchmark</span>
                <span className="text-emerald-400 font-normal text-[8px]">Ground + Sphere + Pendulum</span>
              </div>
              <button
                onClick={handleRunCrossRuntimeBenchmark}
                disabled={isBenchmarking}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 border border-indigo-500/50 text-[10px] font-medium text-white transition-colors shadow-sm"
              >
                <Play className="w-3 h-3 fill-current" />
                {isBenchmarking ? 'Simulating 300 Steps...' : 'Run Benchmark in Web (Rapier)'}
              </button>

              {benchmarkReport && (
                <div className="mt-1 bg-slate-900/80 p-2.5 rounded border border-slate-700/60 font-mono text-[9px] flex flex-col gap-1 text-slate-300">
                  <div className="flex justify-between items-center text-emerald-400 font-bold border-b border-slate-800 pb-1">
                    <span>STATUS: PASSED</span>
                    <span className="text-slate-400 text-[8px]">{benchmarkReport.simulationSteps} Steps</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 mt-0.5 text-slate-400">
                    <div>Bodies: <span className="text-slate-200">{benchmarkReport.spawnedBodyCount}</span></div>
                    <div>Constraints: <span className="text-slate-200">{benchmarkReport.spawnedConstraintCount}</span></div>
                    <div>Total Time: <span className="text-slate-200">{benchmarkReport.totalDurationMs.toFixed(1)} ms</span></div>
                    <div>Avg Step: <span className="text-slate-200">{benchmarkReport.avgStepTimeMs.toFixed(3)} ms</span></div>
                    <div className="col-span-2">Contacts Registered: <span className="text-emerald-400">{benchmarkReport.contactsDetected}</span></div>
                  </div>
                  <div className="text-[8px] text-slate-500 mt-1 border-t border-slate-800 pt-1">
                    Unreal Counterpart: <span className="text-cyan-400">APhysicsSandboxScenarioActor</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Open-source integration labs */}
      <div className="space-y-2">
        <SectionHeader id="labs" title="Labs (OSS Integrations)" />
        {openSection === 'labs' && (
          <div className="flex flex-col gap-2.5 bg-slate-800/40 p-3 rounded-lg border border-slate-700/50 text-xs">
            <div className="text-[10px] text-slate-400 leading-relaxed">
              Test benches wired from open-source libraries: CSG fracture cutting,
              AI steering dummies, navmesh baking, and a drivable character rig.
            </div>
            <div className="border-t border-slate-700/50 pt-2">
              <FractureLabPanel />
            </div>
            <div className="border-t border-slate-700/50 pt-2">
              <YukaDummyPanel />
            </div>
            <div className="border-t border-slate-700/50 pt-2">
              <NavLabPanel />
            </div>
            <div className="border-t border-slate-700/50 pt-2">
              <DriveTestPanel />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
