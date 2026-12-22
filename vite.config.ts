// Builds the Worker and gathers its static files. `cf dev`, `cf build` and `cf deploy` all
// run through here.
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';
import { ASSETS_DIR, dialedAssets } from './build/assets.ts';

export default defineConfig({
  publicDir: ASSETS_DIR,
  plugins: [
    dialedAssets(),
    cloudflare({
      // The browser tests keep their data in a folder of their own.
      ...(process.env.DIALED_STATE_DIR ? { persistState: { path: process.env.DIALED_STATE_DIR } } : {}),
      inspectorPort: false,
    }),
  ],
});
