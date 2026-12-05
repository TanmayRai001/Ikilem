import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // three.js is ~130 kB gzip on its own; split it from the app code.
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
    // Many tests simulate hundreds of 80-year lives; shared CI runners are
    // several times slower than a laptop, so the 5 s default is too tight.
    testTimeout: 30_000,
  },
});
