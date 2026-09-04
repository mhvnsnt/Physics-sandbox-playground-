import { SimulationMeshProfile } from './SimulationMeshProfile';

export type SimulationJobLifecycleState =
  | 'PENDING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED'
  | 'Processing'
  | 'Ready'
  | 'Fallback'
  | 'Error';

export interface SimulationMeshStatus {
  id: string;
  profile: SimulationMeshProfile;
  requestedProfile: SimulationMeshProfile;
  particles: number;
  constraints: number;
  tetrahedra: number;
  memoryBytes: number;
  status: SimulationJobLifecycleState;
  progress: number; // 0.0 to 1.0
  error?: string;
  fallbackReason?: string;
  generationTimeMs: number;
}

export class SimulationMeshCache {
  private static instance: SimulationMeshCache;
  private cache = new Map<string, SimulationMeshStatus>();
  private listeners = new Set<(id: string, status: SimulationMeshStatus) => void>();

  private constructor() {}

  static getInstance(): SimulationMeshCache {
    if (!this.instance) {
      this.instance = new SimulationMeshCache();
    }
    return this.instance;
  }

  setStatus(id: string, status: SimulationMeshStatus): void {
    this.cache.set(id, status);
    this.notifyListeners(id, status);
  }

  updateProgress(id: string, progress: number): void {
    const existing = this.cache.get(id);
    if (existing) {
      existing.progress = progress;
      this.notifyListeners(id, existing);
    }
  }

  getStatus(id: string): SimulationMeshStatus | undefined {
    return this.cache.get(id);
  }

  markCancelled(id: string): void {
    const existing = this.cache.get(id);
    if (existing) {
      existing.status = 'CANCELLED';
      this.notifyListeners(id, existing);
    }
  }

  remove(id: string): void {
    this.cache.delete(id);
  }

  getAllStatuses(): SimulationMeshStatus[] {
    return Array.from(this.cache.values());
  }

  subscribe(listener: (id: string, status: SimulationMeshStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners(id: string, status: SimulationMeshStatus): void {
    this.listeners.forEach((listener) => {
      try {
        listener(id, status);
      } catch (err) {
        console.error('Error in SimulationMeshCache listener:', err);
      }
    });
  }
}
