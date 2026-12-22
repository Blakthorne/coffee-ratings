import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
import { dialedAssets } from './build/assets.ts';

// Most tests run in Node, where they are quick. The workers project runs the real Worker,
// with its Durable Objects, buckets and image binding, on Cloudflare's own runtime.
const plugins = [dialedAssets({ gather: false })];
const node = (name: string) => ({
  plugins,
  test: { name, include: [`test/${name}/**/*.test.{ts,tsx}`] },
});

export default defineConfig({
  test: {
    projects: [
      node('unit'),
      node('db'),
      node('handlers'),
      {
        plugins: [
          ...plugins,
          cloudflareTest({
            config: true,
            remoteBindings: false,
            miniflare: {
              bindings: {
                OWNER_EMAIL: 'owner@example.com',
                MAIL_FROM: 'sign-in@example.com',
              },
            },
          }),
        ],
        test: { name: 'workers', include: ['test/workers/**/*.test.ts'] },
      },
    ],
  },
});
