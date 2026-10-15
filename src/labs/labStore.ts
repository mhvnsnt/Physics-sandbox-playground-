import { create } from 'zustand';
import * as THREE from 'three';

/**
 * Lab state for the newly wired open-source integrations.
 * Kept separate from the main sandbox store: lab state is ephemeral
 * test-session state (geometries, toggles), not persisted scene data.
 */

export interface FractureResult {
  id: string;
  geometry: THREE.BufferGeometry;
  label: string;
}

interface LabState {
  // --- CSG Fracture Lab (three-bvh-csg) ---
  fractureResults: FractureResult[];
  addFractureResult: (geometry: THREE.BufferGeometry, label: string) => void;
  removeFractureResult: (id: string) => void;
  clearFractureResults: () => void;

  // --- AI Dummy (yuka) ---
  yukaEnabled: boolean;
  setYukaEnabled: (v: boolean) => void;
  yukaBehavior: 'seek' | 'wander' | 'flee';
  setYukaBehavior: (b: 'seek' | 'wander' | 'flee') => void;
  yukaTarget: [number, number, number];
  setYukaTarget: (t: [number, number, number]) => void;
  yukaSpeed: number;
  setYukaSpeed: (v: number) => void;

  // --- Navmesh Lab (recast-navigation) ---
  navmeshGeometry: THREE.BufferGeometry | null;
  setNavmeshGeometry: (g: THREE.BufferGeometry | null) => void;
  navBaking: boolean;
  setNavBaking: (v: boolean) => void;
  navStatus: string;
  setNavStatus: (s: string) => void;

  // --- Drive Test (ecctrl) ---
  driveEnabled: boolean;
  setDriveEnabled: (v: boolean) => void;
}

export const useLabStore = create<LabState>((set) => ({
  fractureResults: [],
  addFractureResult: (geometry, label) =>
    set((state) => ({
      fractureResults: [
        ...state.fractureResults,
        { id: Math.random().toString(36).substring(7), geometry, label },
      ],
    })),
  removeFractureResult: (id) =>
    set((state) => {
      const doomed = state.fractureResults.find((r) => r.id === id);
      doomed?.geometry.dispose();
      return { fractureResults: state.fractureResults.filter((r) => r.id !== id) };
    }),
  clearFractureResults: () =>
    set((state) => {
      state.fractureResults.forEach((r) => r.geometry.dispose());
      return { fractureResults: [] };
    }),

  yukaEnabled: false,
  setYukaEnabled: (v) => set({ yukaEnabled: v }),
  yukaBehavior: 'seek',
  setYukaBehavior: (b) => set({ yukaBehavior: b }),
  yukaTarget: [4, 0.5, 4],
  setYukaTarget: (t) => set({ yukaTarget: t }),
  yukaSpeed: 3,
  setYukaSpeed: (v) => set({ yukaSpeed: v }),

  navmeshGeometry: null,
  setNavmeshGeometry: (g) =>
    set((state) => {
      state.navmeshGeometry?.dispose();
      return { navmeshGeometry: g };
    }),
  navBaking: false,
  setNavBaking: (v) => set({ navBaking: v }),
  navStatus: 'idle',
  setNavStatus: (s) => set({ navStatus: s }),

  driveEnabled: false,
  setDriveEnabled: (v) => set({ driveEnabled: v }),
}));
