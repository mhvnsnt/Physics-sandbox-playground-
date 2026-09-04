import React, { useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { DeformationDriver, DeformationSignal } from './DeformationDriver';
import { BoneScaleDriver } from './BoneScaleDriver';
import * as THREE from 'three';
import { useSandboxStore } from '../../store';

interface CharacterPoseResolverProps {
  bones: THREE.Bone[];
}

export function CharacterPoseResolver({ bones }: CharacterPoseResolverProps) {
  const drivers = useRef<Map<string, DeformationDriver>>(new Map());
  const activeSignals = useRef<Map<string, DeformationSignal>>(new Map());
  const { showContactDebug } = useSandboxStore();

  useEffect(() => {
    // For test rig purposes, just attach a driver to the root or first available bone
    if (bones.length > 0) {
      // Find a reasonable test bone, e.g. chest or root
      const testBone = bones.find(b => b.name.toLowerCase().includes('spine') || b.name.toLowerCase().includes('chest')) || bones[0];
      
      if (testBone) {
        drivers.current.set('test_region', new BoneScaleDriver('test_region', testBone, 0.5, 1.0));
      }
    }
  }, [bones]);

  // Expose signal setter globally for the prototype
  useEffect(() => {
    (window as any).__dispatchDeformationSignal = (regionId: string, signal: DeformationSignal | null) => {
      if (signal) {
        activeSignals.current.set(regionId, signal);
      } else {
        activeSignals.current.delete(regionId);
      }
    };
    return () => {
      delete (window as any).__dispatchDeformationSignal;
    };
  }, []);

  useFrame(() => {
    drivers.current.forEach((driver, regionId) => {
      const signal = activeSignals.current.get(regionId);
      if (signal) {
        driver.update(signal);
      } else {
        driver.reset();
      }
      
      if (showContactDebug && driver instanceof BoneScaleDriver) {
         // Could dispatch this to a UI debug store
         (window as any).__deformationDebugInfo = driver.getDebugInfo();
         (window as any).__deformationSignalActive = !!signal;
      }
    });
  });

  return null;
}
