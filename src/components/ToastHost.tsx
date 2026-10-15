import React from 'react';
import { useSandboxStore } from '../store';

const KIND_STYLES: Record<string, string> = {
  success: 'border-emerald-500/60 bg-emerald-950/90 text-emerald-200',
  error: 'border-red-500/60 bg-red-950/90 text-red-200',
  info: 'border-cyan-500/60 bg-cyan-950/90 text-cyan-200',
};

/** Small toast indicator for async sandbox events (drop import, validation, presets). */
export default function ToastHost() {
  const toast = useSandboxStore((state) => state.toast);
  const clearToast = useSandboxStore((state) => state.clearToast);
  if (!toast) return null;
  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
      <button
        onClick={clearToast}
        className={`px-4 py-2 rounded-lg border text-sm font-medium shadow-xl backdrop-blur ${KIND_STYLES[toast.kind] || KIND_STYLES.info}`}
      >
        {toast.message}
      </button>
    </div>
  );
}
