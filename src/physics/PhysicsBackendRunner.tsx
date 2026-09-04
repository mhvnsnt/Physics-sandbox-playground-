import { useFrame } from '@react-three/fiber';
import { useSandboxStore } from '../store';
import { PhysicsBackendManager } from './backend/PhysicsBackendManager';
import { useEffect } from 'react';

export function PhysicsBackendRunner() {
  const backend = useSandboxStore(state => state.physicsBackend);
  
  useEffect(() => {
    PhysicsBackendManager.getInstance().setBackend(backend);
  }, [backend]);
  
  useFrame((state, delta) => {
    if (backend === 'jolt') {
      // Rapier is paused via <Physics paused={true}>, we run Jolt manually
      PhysicsBackendManager.getInstance().step(Math.min(delta, 0.1));
    }
  });
  
  return null;
}
