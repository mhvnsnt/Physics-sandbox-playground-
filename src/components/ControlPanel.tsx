import React, { useRef, useEffect, useState } from 'react';
import { useSandboxStore } from '../store';
import { Settings, Trash2, Upload, Crosshair, Hand, Menu, X, Plus, Save, Download, ChevronDown, ChevronRight, Check } from 'lucide-react';

function BoneHierarchy({ bones, selectedBone, onSelectBone }: { bones: { uuid: string, name: string, parentUuid?: string | null }[], selectedBone: string, onSelectBone: (name: string) => void }) {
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
       const isSelected = selectedBone === bone.name;
       return (
           <div key={bone.uuid} className="flex flex-col">
              <div 
                 className={`flex items-center gap-1 py-0.5 px-1 cursor-pointer hover:bg-slate-700/50 rounded ${isSelected ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400'}`}
                 style={{ paddingLeft: `${Math.min(depth * 8 + 4, 32)}px` }}
                 onClick={() => onSelectBone(bone.name)}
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

function AdvancedControls({ spawn, boneName }: { spawn: any, boneName: string }) {
   const custom = spawn.customBoneManipulations?.[boneName] || {};
   const rot = custom.rotation || [0, 0, 0];
   const pos = custom.position || [0, 0, 0];
   const sca = custom.scale || [1, 1, 1];
   
   return (
      <div className="flex flex-col gap-2">
         <div className="flex flex-col gap-1">
            <div className="text-[8px] text-slate-500">ROTATION (XYZ)</div>
            <div className="flex gap-1">
               <input type="range" min="-3.14" max="3.14" step="0.01" value={rot[0]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'rotation', [parseFloat(e.target.value), rot[1], rot[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-red-500" />
               <input type="range" min="-3.14" max="3.14" step="0.01" value={rot[1]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'rotation', [rot[0], parseFloat(e.target.value), rot[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-green-500" />
               <input type="range" min="-3.14" max="3.14" step="0.01" value={rot[2]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'rotation', [rot[0], rot[1], parseFloat(e.target.value)])} className="flex-1 h-1 bg-slate-700 appearance-none accent-blue-500" />
            </div>
         </div>
         <div className="flex flex-col gap-1">
            <div className="text-[8px] text-slate-500">LOCAL POSITION (XYZ)</div>
            <div className="flex gap-1">
               <input type="range" min="-2" max="2" step="0.01" value={pos[0]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'position', [parseFloat(e.target.value), pos[1], pos[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-red-500" />
               <input type="range" min="-2" max="2" step="0.01" value={pos[1]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'position', [pos[0], parseFloat(e.target.value), pos[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-green-500" />
               <input type="range" min="-2" max="2" step="0.01" value={pos[2]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'position', [pos[0], pos[1], parseFloat(e.target.value)])} className="flex-1 h-1 bg-slate-700 appearance-none accent-blue-500" />
            </div>
         </div>
         <div className="flex flex-col gap-1">
            <div className="text-[8px] text-slate-500">SCALE (XYZ)</div>
            <div className="flex gap-1">
               <input type="range" min="0.01" max="5" step="0.01" value={sca[0]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'scale', [parseFloat(e.target.value), sca[1], sca[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-red-500" />
               <input type="range" min="0.01" max="5" step="0.01" value={sca[1]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'scale', [sca[0], parseFloat(e.target.value), sca[2]])} className="flex-1 h-1 bg-slate-700 appearance-none accent-green-500" />
               <input type="range" min="0.01" max="5" step="0.01" value={sca[2]} onChange={e => useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'scale', [sca[0], sca[1], parseFloat(e.target.value)])} className="flex-1 h-1 bg-slate-700 appearance-none accent-blue-500" />
            </div>
         </div>
         <button 
            onClick={() => {
               useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'rotation', [0,0,0]);
               useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'position', [0,0,0]);
               useSandboxStore.getState().updateSpawnedModelCustomBone(spawn.instanceId, boneName, 'scale', [1,1,1]);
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
    savedModels, loadSavedModels, addSavedModel, clearSavedModels,
    spawnedModels, spawnModel, clearSpawnedModels, updateSpawnedModelBehavior, updateSpawnedModelPhysicsMode, updateSpawnedModelScale, removeSpawnedModel,
    savedPoses, loadSceneFromFile, saveScene, toggleSpawnedModelAnimation
  } = useSandboxStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sceneInputRef = useRef<HTMLInputElement>(null);
  
  const [openSection, setOpenSection] = useState<string>('interaction');

  useEffect(() => {
    loadSavedModels();
  }, [loadSavedModels]);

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

            <div className="flex flex-col gap-2 pt-2">
              {/* Spawned Models List */}
              {spawnedModels.length > 0 && (
                <div className="mt-2 mb-4 border border-slate-700 bg-slate-800/50 rounded-lg p-2">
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
                                        selectedBone={selectedBonePerModel[spawn.instanceId] || ''} 
                                        onSelectBone={(name) => setSelectedBonePerModel(prev => ({...prev, [spawn.instanceId]: name}))} 
                                     />
                                     
                                     {selectedBonePerModel[spawn.instanceId] && (
                                        <div className="bg-slate-800/80 p-2 rounded border border-slate-700/50 mt-2">
                                           <div className="text-[9px] text-indigo-300 font-medium mb-2 pr-2 border-b border-slate-700/50 pb-1">Editing: {selectedBonePerModel[spawn.instanceId]}</div>
                                           <AdvancedControls spawn={spawn} boneName={selectedBonePerModel[spawn.instanceId]} />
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
    </div>
  );
}
