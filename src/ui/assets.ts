// The address to link for each static file: its path plus its content version, so a browser
// may keep the file for a year. Cloudflare serves the files themselves (build/assets.ts).
import { versions } from 'dialed:assets';

export function assetUrl(path: string): string {
  const version = versions[path];
  if (!version) throw new Error(`No such asset: ${path}. Add it to build/assets.ts.`);
  return `${path}?v=${version}`;
}
