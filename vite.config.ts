import { defineConfig, type Plugin } from 'vitest/config';

/** Only the game's own files may run or load. Left out while developing, because Vite talks to the page there. */
const POLICY = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "connect-src 'self' data: blob:",
  "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ');

const policy = (): Plugin => ({
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
});

export default defineConfig({
  // Relative paths so the build also works inside a Capacitor web view later.
  base: './',
  plugins: [policy()],
  // Only worktrees below this folder. This checkout may itself be a worktree.
  server: { watch: { ignored: [`${import.meta.dirname}/.worktrees/**`] } },
  // Every picture stays a file of its own, so it can be kept for playing offline.
  build: { chunkSizeWarningLimit: 2000, assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.{ts,mjs}'], exclude: ['**/node_modules/**', '**/.worktrees/**'] },
});
