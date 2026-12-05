/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

/**
 * Base path for GitHub Pages.
 *
 * - A user/organisation site (repository named `<user>.github.io`) is served from `/`.
 * - A project site (any other repository name) is served from `/<repository>/`.
 *
 * The deploy workflow sets BASE_PATH automatically from the repository name, and it can be
 * overridden locally, e.g. `BASE_PATH=/my-repo/ npm run build`.
 */
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
