import { DeformationDebugPanel } from "./components/DeformationDebugPanel";
import { SceneAuditPanel } from "./diagnostics/SceneAuditPanel";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import SandboxCanvas from './components/SandboxCanvas';
import ControlPanel from './components/ControlPanel';
import ModelDropZone from './components/ModelDropZone';
import ToastHost from './components/ToastHost';

export default function App() {
  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black font-sans">
      <SandboxCanvas />
      <ControlPanel />
      <DeformationDebugPanel />
      <SceneAuditPanel />
      <ModelDropZone />
      <ToastHost />
      
      {/* Reticle for throwing */}
      <div className="absolute top-1/2 left-1/2 -mt-2 -ml-2 w-4 h-4 border-2 border-white/50 rounded-full pointer-events-none mix-blend-difference" />
      <div className="absolute top-1/2 left-1/2 mt-0 ml-0 w-1 h-1 bg-white rounded-full pointer-events-none mix-blend-difference" />
    </div>
  );
}
