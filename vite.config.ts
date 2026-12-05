import { defineConfig } from 'vite';
import { devvit } from '@devvit/start/vite';

// Source maps are only built for playtest (`devvit.json` scripts.dev passes `--mode playtest`).
// `devvit upload` runs the plain build, which ships without maps to keep the upload small.
export default defineConfig(({ mode }) => {
  const sourcemap = mode === 'playtest';
  return {
    plugins: [
      devvit({
        client: {
          build: {
            chunkSizeWarningLimit: 2000,
            sourcemap,
          },
        },
        server: {
          build: { sourcemap },
        },
      }),
    ],
  };
});
