import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths so the build also works inside a Capacitor web view later.
  base: './',
  // Only worktrees below this folder. This checkout may itself be a worktree.
  server: { watch: { ignored: [`${import.meta.dirname}/.worktrees/**`] } },
  build: { chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'], exclude: ['**/node_modules/**', '**/.worktrees/**'] },
});
