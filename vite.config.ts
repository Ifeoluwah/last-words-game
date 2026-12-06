import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { devvit } from '@devvit/start/vite';

const gitShort = (): string => {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'nogit';
  }
};

/**
 * Stamps every build with the commit and the time it was built, and says whether it is a playtest build. The title screen shows
 * the stamp in playtest builds only, so "which build am I looking at" is never a guess. It runs on every (re)build, because a
 * rebuild in watch mode reuses unchanged modules and a value baked in earlier would go stale.
 */
const buildStamp = (playtest: boolean): Plugin => ({
  name: 'viper-rush-build-stamp',
  renderChunk(code) {
    if (!code.includes('__BUILD_ID__') && !code.includes('__PLAYTEST__')) return null;
    const now = new Date();
    const id = `${gitShort()} at ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return { code: code.replaceAll('__BUILD_ID__', JSON.stringify(id)).replaceAll('__PLAYTEST__', String(playtest)), map: null };
  },
});

// Source maps are only built for playtest (`devvit.json` scripts.dev passes `--mode playtest`).
// `devvit upload` runs the plain build, which ships without maps to keep the upload small.
export default defineConfig(({ mode }) => {
  const sourcemap = mode === 'playtest';
  return {
    plugins: [
      buildStamp(sourcemap),
      devvit({
        client: {
          build: {
            chunkSizeWarningLimit: 2000,
            sourcemap,
            rollupOptions: {
              // Content-hashed file names: a changed build is always a new URL. With plain names (game.js, game.css) an update
              // to the same app version can be served from a cache, and an old bundle keeps running.
              output: {
                entryFileNames: 'assets/[name]-[hash].js',
                chunkFileNames: 'assets/[name]-[hash].js',
                assetFileNames: 'assets/[name]-[hash][extname]',
              },
            },
          },
        },
        server: {
          build: { sourcemap },
        },
      }),
    ],
  };
});
