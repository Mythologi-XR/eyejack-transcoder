// The bundled FFmpeg core must stay single-threaded.
//
// Consumers serve this package WITHOUT cross-origin isolation (no COOP/COEP;
// alpha.elysium.ar cannot send those headers). That works only because
// public/ffmpeg/ holds ffmpeg.wasm 0.12's single-threaded core, which never
// touches SharedArrayBuffer. A multithreaded core (@ffmpeg/core-mt) would need
// isolation again and fail in production with nothing pointing at why.
// These checks fail the moment one is dropped in.
//
// Files are read through Vite (`?raw`, import.meta.glob) rather than node:fs,
// because this package has no @types/node and `npm run build` typechecks src/.
/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { checkFFmpegSupport } from '../core/VideoProcessor';
import coreJs from '../../public/ffmpeg/ffmpeg-core.js?raw';
// The .wasm itself (compiled --disable-pthreads, checked by hand 2026-12-21) is
// not read here: inlining 30 MB as a string exhausts the test runner's memory.
// A multithreaded core is caught by the two checks below anyway: it ships an
// ffmpeg-core.worker.js and its JS is full of PThread code.

const workerScripts = Object.keys(import.meta.glob('../../public/ffmpeg/*.worker.js'));
const allCoreFiles = Object.keys(import.meta.glob('../../public/ffmpeg/*'));

describe('bundled FFmpeg core', () => {
  it('ships no pthread worker script', () => {
    // Positive control: the glob does see the folder.
    expect(allCoreFiles.some((f) => f.endsWith('/ffmpeg-core.js'))).toBe(true);
    expect(workerScripts).toEqual([]);
  });

  it('has no thread or SharedArrayBuffer code in the core', () => {
    // Positive control: this really is the Emscripten core, not an empty file.
    expect(coreJs).toContain('createFFmpegCore');
    for (const marker of ['PThread', 'SharedArrayBuffer', 'Atomics.wait']) {
      expect(coreJs.includes(marker), `ffmpeg-core.js contains ${marker}`).toBe(false);
    }
  });
});

describe('checkFFmpegSupport', () => {
  it('passes without cross-origin isolation or SharedArrayBuffer', () => {
    const saved = Object.getOwnPropertyDescriptor(globalThis, 'SharedArrayBuffer');
    // Simulate a non-isolated page: no SharedArrayBuffer constructor at all.
    Reflect.deleteProperty(globalThis, 'SharedArrayBuffer');
    try {
      expect((globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated).not.toBe(true);
      expect(typeof (globalThis as { SharedArrayBuffer?: unknown }).SharedArrayBuffer).toBe('undefined');
      expect(checkFFmpegSupport()).toEqual({ supported: true });
    } finally {
      if (saved) Object.defineProperty(globalThis, 'SharedArrayBuffer', saved);
    }
  });

  it('refuses a browser without Web Workers', () => {
    const saved = (globalThis as { Worker?: unknown }).Worker;
    (globalThis as { Worker?: unknown }).Worker = undefined;
    try {
      const result = checkFFmpegSupport();
      expect(result.supported).toBe(false);
      expect(result.reason).toMatch(/WebAssembly and Web Workers/);
    } finally {
      (globalThis as { Worker?: unknown }).Worker = saved;
    }
  });
});
