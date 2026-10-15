import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // Split the 7.5MB single chunk into cacheable vendor chunks.
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'zustand'],
            'vendor-three': [
              'three',
              'three-stdlib',
              'three-mesh-bvh',
              'three-bvh-csg',
              '@react-three/fiber',
              '@react-three/drei',
              '@react-three/postprocessing',
            ],
            'vendor-ai': ['yuka', 'recast-navigation', 'ecctrl'],
            'vendor-rapier': ['@react-three/rapier', '@dimforge/rapier3d-compat'],
            'vendor-jolt': ['jolt-physics'],
            'vendor-gltf': [
              '@gltf-transform/core',
              '@gltf-transform/extensions',
              '@gltf-transform/functions',
              'meshoptimizer',
            ],
          },
        },
      },
    },
    optimizeDeps: {
      // recast-navigation README: keep its WASM out of dep pre-bundling
      exclude: ['recast-navigation'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
