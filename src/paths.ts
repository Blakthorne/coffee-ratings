import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The repo root, found from this file. It sits one level under the root both as
// src/paths.ts (development, tests) and as dist/paths.js (the built server).
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const MIGRATIONS_DIR = resolve(ROOT, 'db/migrations');
export const DESIGN_DIR = resolve(ROOT, 'design');
export const PUBLIC_DIR = resolve(ROOT, 'public');
