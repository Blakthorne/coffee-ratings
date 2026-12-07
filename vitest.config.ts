import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { extends: true, test: { name: 'unit', include: ['test/unit/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'db', include: ['test/db/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'handlers', include: ['test/handlers/**/*.test.{ts,tsx}'] } },
    ],
  },
});
