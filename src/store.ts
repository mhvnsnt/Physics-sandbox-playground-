import { create } from 'zustand';
import * as THREE from 'three';
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import { SimulationMeshProfile } from './physics/simulation-mesh/SimulationMeshProfile';

interface Projectile {
  id: string;
  position: [number, number, number];
  velocity: [number, number, number];
  type: 'mud' | 'snow' | 'slime' | 'water' | 'lasso';
  color: string;
  opacity: number;
  viscosity: number;
}

export interface SavedModel {
  id: string;
  name: string;
  data?: ArrayBuffer;
}

export interface SpawnedTool {
  instanceId: string;
  position: [number, number, number];
  rotation: [number, number, number];
  length: number;
  radius: number;
  segments: number;
  rigidity: number;
  mass: number;
  linearDamping: number;
  angularDamping: number;
  physicsMode: 'dynamic' | 'kinematicPosition' | 'hybrid';
  contactEvents: boolean;
  friction: number;
}

export interface SpawnedModel {
  instanceId: string;
  modelId: string;
  url: string; // Object URL
  position: [number, number, number];
  behavior: 'idle' | 'wander' | 'flee' | 'struggle' | 'shivering' | 'panic';
  physicsMode: 'kinematicPosition' | 'dynamic' | 'ragdoll';
  appliedPoseId?: string;
  scale: number;
  boneScales?: { 
      bust: number; glute: number; belly: number;
      bustJiggle?: number; gluteJiggle?: number; bellyJiggle?: number;
  };
  boneOffsets?: {
      bustX: number; bustY: number; bustZ: number;
      gluteX: number; gluteY: number; gluteZ: number;
      bellyX: number; bellyY: number; bellyZ: number;
  };
  morphs?: Record<string, number>;
  availableMorphs?: string[];
  availableBones?: { uuid: string, name: string, parentUuid?: string | null }[];
  customBoneManipulations?: Record<string, { rotation?: [number, number, number], scale?: [number, number, number], position?: [number, number, number] }>;
  yOffset?: number;
  isPlayingAnimation?: boolean;
  simulationProfile?: SimulationMeshProfile;
  collisionRepresentation?: 'render_bvh' | 'simplified_proxy';
}

interface SavedPose {
  id: string;
  name: string;
  rotations: Record<string, [number, number, number]>; // boneName -> euler angles
}

export interface JigglePreset {
  id: string;
  name: string;
  offsets: {
    bustX: number; bustY: number; bustZ: number;
    gluteX: number; gluteY: number; gluteZ: number;
    bellyX: number; bellyY: number; bellyZ: number;
  };
  jiggle: { bustJiggle: number; gluteJiggle: number; bellyJiggle: number };
  /** Optional per-area fat/muscle mass for the spring-bone jiggle system
   *  (src/physics/jiggle/). Keys: hips, glutes, thighs, pectorals, mammary,
   *  belly, upperArms, calves. Absent = legacy preset (offsets+jiggle only). */
  areas?: Record<string, { fat: number; muscle: number }>;
  /** Optional global bounce intensity (DOA Yawaraka-style). Default 1. */
  intensity?: number;
}

export interface ParticleData {
  id: string;
  position: [number, number, number];
  type: 'snow_splash' | 'slime_splat' | 'water_splash' | 'mud_splat';
  createdAt: number;
  color?: string;
  opacity?: number;
}

interface SandboxState {
  // ... existing fields untouched ...
  particles: ParticleData[];
  addParticles: (position: [number, number, number], type: ParticleData['type'], color?: string, opacity?: number) => void;
  removeParticle: (id: string) => void;

  isMenuOpen: boolean;
  setIsMenuOpen: (open: boolean) => void;

  mode: 'throw' | 'grab' | 'pose';
  setMode: (mode: 'throw' | 'grab' | 'pose') => void;
  
  physicsBackend: 'rapier' | 'jolt';
  setPhysicsBackend: (backend: 'rapier' | 'jolt') => void;
  
  deformationMode: 'legacy' | 'xpbd';
  setDeformationMode: (mode: 'legacy' | 'xpbd') => void;
  
  transformMode: 'translate' | 'rotate' | 'scale';
  setTransformMode: (mode: 'translate' | 'rotate' | 'scale') => void;
  
  selectedBoneUUID: string | null;
  setSelectedBoneUUID: (uuid: string | null) => void;
  selectedObjectId: string | null;
  setSelectedObjectId: (id: string | null) => void;
  
  savedPoses: SavedPose[];
  savePose: (name: string, rotations: Record<string, [number, number, number]>) => void;
  loadPoses: () => Promise<void>;
  
  projectileType: 'mud' | 'snow' | 'slime' | 'water' | 'lasso';
  setProjectileType: (type: 'mud' | 'snow' | 'slime' | 'water' | 'lasso') => void;
  
  projectileColor: string;
  setProjectileColor: (color: string) => void;
  
  projectileViscosity: number;
  setProjectileViscosity: (v: number) => void;
  
  projectileTransparency: number;
  setProjectileTransparency: (t: number) => void;
  
  gravity: number;
  setGravity: (g: number) => void;
  
  projectiles: Projectile[];
  addProjectile: (p: Projectile) => void;
  removeProjectile: (id: string) => void;
  clearProjectiles: () => void;

  savedModels: SavedModel[];
  objectUrlCache: Record<string, string>; // Maps modelId -> ObjectURL

  loadSavedModels: () => Promise<void>;
  addSavedModel: (file: File) => Promise<void>;
  addSavedModelFromBuffer: (name: string, buffer: ArrayBuffer) => Promise<string>;
  clearSavedModels: () => Promise<void>;

  spawnedModels: SpawnedModel[];
  spawnedTools: SpawnedTool[];
  spawnTool: () => void;
  updateSpawnedTool: (instanceId: string, updates: Partial<SpawnedTool>) => void;
  removeSpawnedTool: (instanceId: string) => void;
  spawnModel: (modelId: string, physicsMode?: 'kinematicPosition' | 'dynamic' | 'ragdoll') => void;
  updateSpawnedModelBehavior: (instanceId: string, behavior: 'idle' | 'wander' | 'flee' | 'struggle' | 'shivering' | 'panic') => void;
  updateSpawnedModelPhysicsMode: (instanceId: string, physicsMode: 'kinematicPosition' | 'dynamic' | 'ragdoll') => void;
  updateSpawnedModelPhysicsProfile: (instanceId: string, profile: SimulationMeshProfile) => void;
  updateSpawnedModelCollisionRep: (instanceId: string, rep: 'render_bvh' | 'simplified_proxy') => void;
  updateSpawnedModelScale: (instanceId: string, scale: number) => void;
  updateSpawnedModelYOffset: (instanceId: string, yOffset: number) => void;
  updateSpawnedModelBoneScales: (instanceId: string, part: 'bust' | 'glute' | 'belly' | 'bustJiggle' | 'gluteJiggle' | 'bellyJiggle', value: number) => void;
  updateSpawnedModelBoneOffsets: (instanceId: string, offsets: Partial<NonNullable<SpawnedModel['boneOffsets']>>) => void;
  updateSpawnedModelMorphs: (instanceId: string, morphName: string, value: number) => void;
  updateSpawnedModelAvailableMorphs: (instanceId: string, morphs: string[]) => void;
  updateSpawnedModelAvailableBones: (instanceId: string, bones: { uuid: string, name: string }[]) => void;
  updateSpawnedModelCustomBone: (instanceId: string, boneUuid: string, prop: 'rotation'|'scale'|'position', value: [number, number, number]) => void;
  updateSpawnedModelPose: (instanceId: string, poseId: string) => void;
  toggleSpawnedModelAnimation: (instanceId: string) => void;
  removeSpawnedModel: (instanceId: string) => void;
  clearSpawnedModels: () => void;
  saveScene: () => void;
  loadSceneFromFile: (file: File) => Promise<void>;

  toast: { id: number; message: string; kind: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
  clearToast: () => void;

  jigglePresets: JigglePreset[];
  loadJigglePresets: () => Promise<void>;
  saveJigglePreset: (name: string, offsets: JigglePreset['offsets'], jiggle: JigglePreset['jiggle']) => Promise<void>;
  deleteJigglePreset: (id: string) => Promise<void>;
  applyJigglePreset: (instanceId: string, presetId: string) => void;
  exportJigglePresets: () => string;
  importJigglePresets: (json: string) => Promise<{ ok: boolean; error?: string }>;
  
  dofEnabled: boolean;
  setDofEnabled: (enabled: boolean) => void;
  dofFocus: number;
  setDofFocus: (focus: number) => void;
  dofAperture: number;
  setDofAperture: (aperture: number) => void;
  
  showDebugWeights: boolean;
  setShowDebugWeights: (show: boolean) => void;
  showContactDebug: boolean;
  setShowContactDebug: (show: boolean) => void;
  showBVHDebug: boolean;
  setShowBVHDebug: (show: boolean) => void;
  showBenchmarkScene: boolean;
  setShowBenchmarkScene: (show: boolean) => void;
  showSceneAudit: boolean;
  setShowSceneAudit: (show: boolean) => void;
  
  enableDeformableApertures: boolean;
  setEnableDeformableApertures: (enabled: boolean) => void;
  
  ambientLight: number;
  setAmbientLight: (v: number) => void;
  dirLight: number;
  setDirLight: (v: number) => void;
}

export const useSandboxStore = create<SandboxState>((set, getStore) => ({
  dofEnabled: false,
  setDofEnabled: (enabled) => set({ dofEnabled: enabled }),
  dofFocus: 5,
  setDofFocus: (f) => set({ dofFocus: f }),
  dofAperture: 0.05,
  setDofAperture: (a) => set({ dofAperture: a }),
  showDebugWeights: false,
  setShowDebugWeights: (s) => set({ showDebugWeights: s }),
  showContactDebug: false,
  setShowContactDebug: (s) => set({ showContactDebug: s }),
  showBVHDebug: false,
  setShowBVHDebug: (s) => set({ showBVHDebug: s }),
  showBenchmarkScene: false,
  setShowBenchmarkScene: (s) => set({ showBenchmarkScene: s }),
  showSceneAudit: true,
  setShowSceneAudit: (s) => set({ showSceneAudit: s }),
  enableDeformableApertures: false,
  setEnableDeformableApertures: (enabled) => set({ enableDeformableApertures: enabled }),
  ambientLight: 0.5,
  setAmbientLight: (v) => set({ ambientLight: v }),
  dirLight: 1.5,
  setDirLight: (v) => set({ dirLight: v }),
  particles: [],
  addParticles: (position, type, color, opacity) => {
    const p: ParticleData = { id: Math.random().toString(36).substring(7), position, type, createdAt: Date.now(), color, opacity };
    set((state) => ({ particles: [...state.particles, p] }));
    // Auto cleanup after 2 seconds
    setTimeout(() => {
       set((state) => ({ particles: state.particles.filter(x => x.id !== p.id) }));
    }, 2000);
  },
  removeParticle: (id) => set((state) => ({ particles: state.particles.filter(p => p.id !== id) })),
  
  isMenuOpen: false,
  setIsMenuOpen: (open) => set({ isMenuOpen: open }),

  mode: 'throw',
  setMode: (mode) => set({ mode, selectedBoneUUID: null }), // Clear selection on mode switch

  physicsBackend: 'rapier',
  setPhysicsBackend: (backend) => set({ physicsBackend: backend }),

  deformationMode: 'legacy',
  setDeformationMode: (mode) => set({ deformationMode: mode }),

  transformMode: 'rotate',
  setTransformMode: (mode) => set({ transformMode: mode }),

  selectedBoneUUID: null,
  setSelectedBoneUUID: (uuid) => set({ selectedBoneUUID: uuid }),
  selectedObjectId: null,
  setSelectedObjectId: (id) => set({ selectedObjectId: id }),
  
  savedPoses: [],
  savePose: async (name, rotations) => {
    const newPose = { id: Math.random().toString(36).substring(7), name, rotations };
    const poses = [...getStore().savedPoses, newPose];
    set({ savedPoses: poses });
    await idbSet('sandbox_poses', poses);
  },
  loadPoses: async () => {
    try {
      const poses = await idbGet<SavedPose[]>('sandbox_poses');
      if (poses && Array.isArray(poses)) {
        set({ savedPoses: poses });
      }
    } catch(e) {}
  },

  projectileType: 'mud',
  setProjectileType: (type) => set({ projectileType: type }),

  projectileColor: '#5c4033', // Default mud brown
  setProjectileColor: (color) => set({ projectileColor: color }),
  
  projectileViscosity: 0.5,
  setProjectileViscosity: (v) => set({ projectileViscosity: v }),
  
  projectileTransparency: 1.0,
  setProjectileTransparency: (t) => set({ projectileTransparency: t }),
  
  gravity: -9.81,
  setGravity: (g) => set({ gravity: g }),

  projectiles: [],
  addProjectile: (p) => set((state) => ({ projectiles: [...state.projectiles, p] })),
  removeProjectile: (id) => set((state) => ({ projectiles: state.projectiles.filter(p => p.id !== id) })),
  clearProjectiles: () => set({ projectiles: [] }),

  savedModels: [],
  objectUrlCache: {},

  loadSavedModels: async () => {
    try {
      const models = await idbGet<SavedModel[]>('sandbox_models');
      if (models && Array.isArray(models)) {
        // Hydrate object URLs for saved models
        const newUrlCache: Record<string, string> = { ...getStore().objectUrlCache };
        let hasInvalidData = false;
        
        for (const model of models) {
           if (!newUrlCache[model.id]) {
              let storedData: ArrayBuffer | Blob | undefined = model.data;
              if (!storedData) {
                  // Fallback to fetch from new decoupled keys
                  storedData = await idbGet<ArrayBuffer | Blob>('sandbox_model_data_' + model.id) || undefined;
              }
              
              if (storedData) {
                 // Check if it's a File/Blob or ArrayBuffer
                 const isBlobObj = typeof Blob !== 'undefined' && storedData instanceof Blob;
                 const byteLength = isBlobObj ? (storedData as Blob).size : (storedData as ArrayBuffer).byteLength;

                 if (byteLength > 0) {
                     const finalBlob = isBlobObj ? (storedData as Blob) : new Blob([storedData as ArrayBuffer], { type: 'model/gltf-binary' });
                     newUrlCache[model.id] = URL.createObjectURL(finalBlob);
                 } else {
                     hasInvalidData = true;
                 }
              } else {
                 hasInvalidData = true;
              }
           }
           // Delete the array buffer from memory to prevent Out of Memory crashes with large GLB files
           delete model.data;
        }
        
        const validModels = models.filter(m => newUrlCache[m.id]);

        set({ savedModels: validModels, objectUrlCache: newUrlCache });
        
        // Also rehydrate spawned models if they exist in a separate key
        const spawned = await idbGet<SpawnedModel[]>('sandbox_scene');
        if (spawned && Array.isArray(spawned)) {
            const validSpawned = spawned.map(s => ({
                ...s,
                url: newUrlCache[s.modelId] || s.url
            })).filter(s => !!newUrlCache[s.modelId]);
            set({ spawnedModels: validSpawned });
            if (hasInvalidData) {
                idbSet('sandbox_scene', validSpawned).catch(console.error);
            }
        }
        
        if (hasInvalidData) {
            idbSet('sandbox_models', validModels).catch(console.error);
        }
      }
    } catch (e) {
      console.error('Failed to load models', e);
    }
  },
  addSavedModel: async (file: File) => {
    const buffer = await file.arrayBuffer();
    const newModelId = Math.random().toString(36).substring(7);

    console.log('[AssetPipeline] Processing uploaded asset...', file.name);
    let optimizedBuffer = buffer;
    try {
      const { AssetPipeline } = await import('./assets/pipeline/AssetPipeline');
      const processed = await AssetPipeline.process(newModelId, buffer, 'web');
      optimizedBuffer = processed.optimizedBuffer;
      console.log('[AssetPipeline] Optimization successful!', processed.metrics);
    } catch (e) {
      console.error('[AssetPipeline] Validation or processing failed, falling back to original buffer', e);
    }

    const newModel: SavedModel = {
      id: newModelId,
      name: file.name
    };
    
    // Save ArrayBuffer independently to IDB to avoid IOError from writing Blobs
    await idbSet('sandbox_model_data_' + newModel.id, optimizedBuffer);
    
    const updatedModels = [...getStore().savedModels, newModel];
    
    set({ savedModels: updatedModels });
    
    try {
        await idbSet('sandbox_models', updatedModels);
    } catch(err) {
        console.error("Failed to save model schema to IDB:", err);
    }
    
    const blob = new Blob([optimizedBuffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    set((state) => ({ objectUrlCache: { ...state.objectUrlCache, [newModel.id]: url } }));
  },
  addSavedModelFromBuffer: async (name: string, buffer: ArrayBuffer) => {
    const newModelId = Math.random().toString(36).substring(7);
    let optimizedBuffer = buffer;
    try {
      const { AssetPipeline } = await import('./assets/pipeline/AssetPipeline');
      const processed = await AssetPipeline.process(newModelId, buffer, 'web');
      optimizedBuffer = processed.optimizedBuffer;
    } catch (e) {
      console.warn('[AssetPipeline] Using buffer without optimization', e);
    }

    const newModel: SavedModel = {
      id: newModelId,
      name
    };

    await idbSet('sandbox_model_data_' + newModel.id, optimizedBuffer);
    const updatedModels = [...getStore().savedModels, newModel];
    set({ savedModels: updatedModels });
    try {
      await idbSet('sandbox_models', updatedModels);
    } catch (err) {
      console.error('Failed to save model to IDB:', err);
    }

    const blob = new Blob([optimizedBuffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    set((state) => ({ objectUrlCache: { ...state.objectUrlCache, [newModel.id]: url } }));
    return newModelId;
  },
  clearSavedModels: async () => {
    const cache = getStore().objectUrlCache;
    Object.values(cache).forEach(url => URL.revokeObjectURL(url));
    const store = getStore();
    for (const model of store.savedModels) {
        await idbDel('sandbox_model_data_' + model.id).catch(() => {});
    }
    set({ savedModels: [], objectUrlCache: {} });
    await idbDel('sandbox_models');
  },

  spawnedModels: [],
  spawnedTools: [],
  spawnTool: () => {
    const newTool: SpawnedTool = {
      instanceId: Math.random().toString(36).substring(7),
      position: [0, 2, 0],
      rotation: [0, 0, 0],
      length: 1.5,
      radius: 0.15,
      segments: 5,
      rigidity: 100,
      mass: 5,
      linearDamping: 2,
      angularDamping: 5,
      physicsMode: 'dynamic',
      contactEvents: true,
      friction: 0.5
    };
    set({ spawnedTools: [...getStore().spawnedTools, newTool] });
  },
  updateSpawnedTool: (instanceId: string, updates: Partial<SpawnedTool>) => {
    set({
      spawnedTools: getStore().spawnedTools.map(t =>
        t.instanceId === instanceId ? { ...t, ...updates } : t
      )
    });
  },
  removeSpawnedTool: (instanceId: string) => {
    set({ spawnedTools: getStore().spawnedTools.filter(t => t.instanceId !== instanceId) });
  },
  spawnModel: (modelId: string, physicsMode: 'kinematicPosition' | 'dynamic' | 'ragdoll' = 'dynamic') => {
    const store = getStore();
    const model = store.savedModels.find(m => m.id === modelId);
    if (!model) return;

    let url = store.objectUrlCache[modelId];
    if (!url) {
      const blob = new Blob([model.data], { type: 'model/gltf-binary' });
      url = URL.createObjectURL(blob);
      set((state) => ({ objectUrlCache: { ...state.objectUrlCache, [modelId]: url } }));
    }

    // Spawn at 0, 5, 0 + slight random offset to prevent merging completely
    const offset = Math.random() * 2 - 1;
    const newSpawn: SpawnedModel = {
      instanceId: Math.random().toString(36).substring(7),
      modelId,
      url,
      position: [offset, 5, offset],
      behavior: 'idle',
      physicsMode,
      scale: 1
    };

    set((state) => ({ spawnedModels: [...state.spawnedModels, newSpawn] }));
  },
  toast: null,
  showToast: (message, kind = 'info') => {
    const id = Date.now() + Math.random();
    set({ toast: { id, message, kind } });
    // Auto-dismiss after 4s (only clears if it's still the current toast)
    setTimeout(() => {
      const current = getStore().toast;
      if (current && current.id === id) set({ toast: null });
    }, 4000);
  },
  clearToast: () => set({ toast: null }),

  jigglePresets: [],
  loadJigglePresets: async () => {
    try {
      const stored = await idbGet<JigglePreset[]>('sandbox_jiggle_presets');
      if (stored && Array.isArray(stored) && stored.length > 0) {
        set({ jigglePresets: stored });
        return;
      }
    } catch (e) {
      console.warn('Failed to load jiggle presets', e);
    }
    // Seed sensible defaults on first run
    const zeroOffsets = { bustX: 0, bustY: 0, bustZ: 0, gluteX: 0, gluteY: 0, gluteZ: 0, bellyX: 0, bellyY: 0, bellyZ: 0 };
    const defaults: JigglePreset[] = [
      {
        id: 'preset-neutral',
        name: 'Neutral',
        offsets: { ...zeroOffsets },
        jiggle: { bustJiggle: 1, gluteJiggle: 1, bellyJiggle: 1 },
      },
      {
        id: 'preset-soft-heavy',
        name: 'Soft / Heavy',
        offsets: { ...zeroOffsets, bustY: 0.03, bustZ: 0.02, gluteZ: 0.04, bellyZ: 0.05 },
        jiggle: { bustJiggle: 3.2, gluteJiggle: 3.2, bellyJiggle: 3.0 },
      },
      {
        id: 'preset-stiff-athletic',
        name: 'Stiff / Athletic',
        offsets: { ...zeroOffsets },
        jiggle: { bustJiggle: 0.2, gluteJiggle: 0.2, bellyJiggle: 0.2 },
      },
    ];
    set({ jigglePresets: defaults });
    try {
      await idbSet('sandbox_jiggle_presets', defaults);
    } catch (e) {
      console.warn('Failed to persist default jiggle presets', e);
    }
  },
  saveJigglePreset: async (name, offsets, jiggle) => {
    const preset: JigglePreset = {
      id: Math.random().toString(36).substring(7),
      name,
      offsets: { ...offsets },
      jiggle: { ...jiggle },
    };
    const next = [...getStore().jigglePresets, preset];
    set({ jigglePresets: next });
    try {
      await idbSet('sandbox_jiggle_presets', next);
    } catch (e) {
      console.warn('Failed to persist jiggle presets', e);
    }
  },
  deleteJigglePreset: async (id) => {
    const next = getStore().jigglePresets.filter((p) => p.id !== id);
    set({ jigglePresets: next });
    try {
      await idbSet('sandbox_jiggle_presets', next);
    } catch (e) {
      console.warn('Failed to persist jiggle presets', e);
    }
  },
  applyJigglePreset: (instanceId, presetId) => {
    const preset = getStore().jigglePresets.find((p) => p.id === presetId);
    if (!preset) return;
    set((state) => ({
      spawnedModels: state.spawnedModels.map((m) =>
        m.instanceId === instanceId
          ? {
              ...m,
              boneOffsets: { ...(m.boneOffsets || { bustX: 0, bustY: 0, bustZ: 0, gluteX: 0, gluteY: 0, gluteZ: 0, bellyX: 0, bellyY: 0, bellyZ: 0 }), ...preset.offsets },
              boneScales: {
                ...(m.boneScales || { bust: 1, glute: 1, belly: 1, bustJiggle: 1, gluteJiggle: 1, bellyJiggle: 1 }),
                bustJiggle: preset.jiggle.bustJiggle,
                gluteJiggle: preset.jiggle.gluteJiggle,
                bellyJiggle: preset.jiggle.bellyJiggle,
              },
            }
          : m
      ),
    }));
  },
  exportJigglePresets: () => JSON.stringify(getStore().jigglePresets, null, 2),
  importJigglePresets: async (json) => {
    try {
      const parsed = JSON.parse(json);
      if (!Array.isArray(parsed)) throw new Error('expected a JSON array of presets');
      const valid: JigglePreset[] = [];
      for (const p of parsed) {
        if (!p || typeof p.name !== 'string' || typeof p.offsets !== 'object' || typeof p.jiggle !== 'object') {
          throw new Error(`invalid preset entry: ${JSON.stringify(p).slice(0, 80)}`);
        }
        valid.push({
          id: typeof p.id === 'string' ? p.id : Math.random().toString(36).substring(7),
          name: p.name,
          offsets: { bustX: 0, bustY: 0, bustZ: 0, gluteX: 0, gluteY: 0, gluteZ: 0, bellyX: 0, bellyY: 0, bellyZ: 0, ...p.offsets },
          jiggle: { bustJiggle: 1, gluteJiggle: 1, bellyJiggle: 1, ...p.jiggle },
          ...(p.areas && typeof p.areas === 'object' ? { areas: p.areas } : {}),
          ...(typeof p.intensity === 'number' ? { intensity: p.intensity } : {}),
        });
      }
      const merged = [...getStore().jigglePresets, ...valid];
      set({ jigglePresets: merged });
      await idbSet('sandbox_jiggle_presets', merged);
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || String(e) };
    }
  },
  updateSpawnedModelBehavior: (instanceId: string, behavior: 'idle' | 'wander' | 'flee' | 'struggle') => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, behavior } : m)
    }));
  },
  updateSpawnedModelPhysicsMode: (instanceId: string, physicsMode: 'kinematicPosition' | 'dynamic' | 'ragdoll') => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, physicsMode } : m)
    }));
  },
  updateSpawnedModelPhysicsProfile: (instanceId: string, profile: SimulationMeshProfile) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, simulationProfile: profile } : m)
    }));
  },
  updateSpawnedModelCollisionRep: (instanceId: string, rep: 'render_bvh' | 'simplified_proxy') => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, collisionRepresentation: rep } : m)
    }));
  },
  updateSpawnedModelScale: (instanceId: string, scale: number) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, scale: Math.max(0.01, scale) } : m)
    }));
  },
  updateSpawnedModelYOffset: (instanceId: string, yOffset: number) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, yOffset } : m)
    }));
  },
  updateSpawnedModelBoneScales: (instanceId: string, part: 'bust' | 'glute' | 'belly' | 'bustJiggle' | 'gluteJiggle' | 'bellyJiggle', value: number) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { 
          ...m, 
          boneScales: { ...(m.boneScales || { bust: 1, glute: 1, belly: 1, bustJiggle: 1, gluteJiggle: 1, bellyJiggle: 1 }), [part]: value } 
      } : m)
    }));
  },
  updateSpawnedModelBoneOffsets: (instanceId, offsets) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { 
          ...m, 
          boneOffsets: { 
             ...(m.boneOffsets || { bustX: 0, bustY: 0, bustZ: 0, gluteX: 0, gluteY: 0, gluteZ: 0, bellyX: 0, bellyY: 0, bellyZ: 0 }),
             ...offsets
          } 
      } : m)
    }));
  },
  updateSpawnedModelMorphs: (instanceId, morphName, value) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? {
         ...m,
         morphs: { ...(m.morphs || {}), [morphName]: value }
      } : m)
    }));
  },
  updateSpawnedModelAvailableMorphs: (instanceId, morphs) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, availableMorphs: morphs } : m)
    }));
  },
  updateSpawnedModelAvailableBones: (instanceId, bones) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, availableBones: bones } : m)
    }));
  },
  updateSpawnedModelCustomBone: (instanceId, boneUuid, prop, value) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => {
          if (m.instanceId !== instanceId) return m;
          const custom = m.customBoneManipulations || {};
          const bone = custom[boneUuid] || {};
          return {
             ...m,
             customBoneManipulations: {
                 ...custom,
                 [boneUuid]: { ...bone, [prop]: value }
             }
          };
      })
    }));
  },
  updateSpawnedModelPose: (instanceId: string, poseId: string) => {
    set((state) => ({
      spawnedModels: state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, appliedPoseId: poseId, behavior: 'idle' } : m)
    }));
  },
  removeSpawnedModel: (instanceId: string) => {
    set((state) => {
       const next = state.spawnedModels.filter(m => m.instanceId !== instanceId);
       idbSet('sandbox_scene', next).catch(console.error);
       return { spawnedModels: next };
    });
  },
  clearSpawnedModels: () => {
     set({ spawnedModels: [] });
     idbDel('sandbox_scene').catch(console.error);
  },
  toggleSpawnedModelAnimation: (instanceId: string) => {
    set((state) => {
       const next = state.spawnedModels.map(m => m.instanceId === instanceId ? { ...m, isPlayingAnimation: m.isPlayingAnimation === undefined ? false : !m.isPlayingAnimation } : m);
       idbSet('sandbox_scene', next).catch(console.error);
       return { spawnedModels: next };
    });
  },
  saveScene: () => {
    const state = getStore();
    const sceneData = JSON.stringify({ spawnedModels: state.spawnedModels, spawnedTools: state.spawnedTools }, null, 2);
    const blob = new Blob([sceneData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sandbox_scene.json';
    a.click();
    URL.revokeObjectURL(url);
    idbSet('sandbox_scene', { spawnedModels: state.spawnedModels, spawnedTools: state.spawnedTools }).catch(console.error);
  },
  loadSceneFromFile: async (file: File) => {
    try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (Array.isArray(data)) {
            const store = getStore();
            let hasMissing = false;
            const valid = data.map(s => {
                if (!store.objectUrlCache[s.modelId]) hasMissing = true;
                return { ...s, url: store.objectUrlCache[s.modelId] || '' };
            }).filter(s => !!s.url);
            
            if (hasMissing) alert("Some models in this scene are missing from your library!");
            
            set({ spawnedModels: valid });
            await idbSet('sandbox_scene', valid);
        }
    } catch(e) {
        alert("Failed to parse scene file");
    }
  },
}));
