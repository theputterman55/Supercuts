import { defineConfig } from 'vite';

// Relative paths so the built app works from any folder, like the other apps.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true },
});
