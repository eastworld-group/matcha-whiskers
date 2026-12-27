import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths so the build also works inside a Capacitor web view later.
  base: './',
  server: { watch: { ignored: ['**/.worktrees/**'] } },
  build: { chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'], exclude: ['**/node_modules/**', '**/.worktrees/**'] },
});
