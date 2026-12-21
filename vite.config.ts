import { defineConfig } from 'vite';
import { resolve } from 'path';

// No cross-origin isolation headers (COOP/COEP), on purpose. The bundled FFmpeg
// core is single-threaded and needs no SharedArrayBuffer (see hasWasmRuntime in
// src/core/VideoProcessor.js), and consumers such as alpha.elysium.ar cannot
// send these headers. Serving the harness WITHOUT them keeps it identical to
// production, so anything that starts to need isolation fails here first.

export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },

  // Dev: serves the standalone transcoder harness from index.html.
  server: {
    port: 3200,
    open: true,
    // Allow serving media fixtures from a parent directory (via /@fs/…) when this
    // package is embedded in a larger repo, so the harness + agents can transcode
    // real sample media in dev. Harmless when used standalone.
    fs: { allow: [resolve(__dirname, '../..')] },
  },
  preview: {
    port: 3200,
  },

  // Build: library mode → dist/index.js (the contract web/ imports).
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'EyeJackTranscoder',
      formats: ['es'],
      fileName: 'index',
    },
    outDir: 'dist',
    rollupOptions: {
      // Bundle all deps so the package is self-contained for consumers (web/).
      external: [],
    },
    sourcemap: true,
  },
});
