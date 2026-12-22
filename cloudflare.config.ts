// What Dialed is on Cloudflare: one Worker, two kinds of Durable Object, two private
// storage buckets, email for sign-in codes and an hourly timer.
//
// The repo is public, so nothing about the real deployment is written here. The address
// comes from the environment when deploying (DIALED_DOMAIN), and the two secrets are set
// on the Worker itself (see docs/runbooks/deploy.md).
import { bindings, defineConfig, exports, triggers } from 'cf/config';
import * as entrypoint from './src/worker.ts' with { type: 'cf-worker' };

const domain = process.env.DIALED_DOMAIN;

export default defineConfig({
  worker: {
    name: 'dialed',
    entrypoint,
    compatibilityDate: '2026-12-16',
    compatibilityFlags: ['nodejs_compat'],
    // With a domain of its own, the workers.dev address is closed: passkeys belong to one
    // address, so there must be only one.
    domains: domain ? [domain] : [],
    workersDev: !domain,
    previewUrls: false,
    exports: {
      Accounts: exports.durableObject({ storage: 'sqlite' }),
      Diary: exports.durableObject({ storage: 'sqlite' }),
    },
    env: {
      PHOTOS: bindings.r2({ name: 'dialed-photos' }),
      BACKUPS: bindings.r2({ name: 'dialed-diaries' }),
      IMAGES: bindings.images(),
      // The one address that can always sign in, and can let others in.
      OWNER_EMAIL: bindings.secret(),
      // Sends the sign-in codes; MAIL_FROM is the address they come from.
      EMAIL: bindings.sendEmail(),
      MAIL_FROM: bindings.secret(),
      // Forms sent to the sign-in pages from one address, a minute. The id only has to be
      // different from any other limit in the account.
      SIGN_IN_LIMIT: bindings.rateLimit({ namespace: '7301', simple: { limit: 30, period: 60 } }),
    },
    // On the hour: restores that are waiting, and once a night the backups.
    triggers: [triggers.scheduled({ schedule: '0 * * * *' })],
    // Without the query, which can hold an invitation or what someone searched for.
    observability: { enabled: true, traces: { enabled: true }, redactQueryString: true },
  },
});
