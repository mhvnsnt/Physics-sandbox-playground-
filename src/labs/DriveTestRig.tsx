import React from 'react';
import { KeyboardControls } from '@react-three/drei';
import { Ecctrl } from 'ecctrl';
import { useLabStore } from './labStore';

const DRIVE_KEYBOARD_MAP = [
  { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
  { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
  { name: 'leftward', keys: ['ArrowLeft', 'KeyA'] },
  { name: 'rightward', keys: ['ArrowRight', 'KeyD'] },
  { name: 'jump', keys: ['Space'] },
  { name: 'run', keys: ['Shift'] },
];

/**
 * Drive Test (ecctrl) — a WASD-drivable Rapier character controller rig.
 * Lets the owner drive a test character through the physics scene to
 * validate colliders, ragdolls and the character runtime interactively.
 * Render inside <Physics>; returns null unless driveEnabled.
 */
export default function DriveTestRig() {
  const driveEnabled = useLabStore((s) => s.driveEnabled);
  if (!driveEnabled) return null;
  return (
    <KeyboardControls map={DRIVE_KEYBOARD_MAP}>
      <Ecctrl position={[-3, 3, 5]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.35, 0.9, 8, 16]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.5} />
        </mesh>
      </Ecctrl>
    </KeyboardControls>
  );
}
