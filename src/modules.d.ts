// Modules the build makes up (build/assets.ts) and Vite's own imports.
/// <reference types="vite/types/importMeta.d.ts" />

declare module 'dialed:assets' {
  /** Each linked file's content version, by address. */
  export const versions: Record<string, string>;
  /** The page's background color, from design/tokens.css. */
  export const pageColor: string;
}
