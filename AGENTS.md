# Matcha Whiskers: project rules

CLAUDE.md and AGENTS.md hold the same text. Change both together.

## What we are building
A cozy, portrait, touch-first matcha game. This build answers one question: is whisking fun by itself?
Scope: one cat (Chasen), one bowl, one drink (usucha). No shop, menus, levels, currency or ads.

## Game rules
- No timer, fail screen or energy limit. Foam never goes down.
- Teach with one small hand hint, never with text.
- Serve works at any time while whisking and always gets a warm reaction with 1 to 3 paw prints.
- The player can keep whisking after silky foam. Replay takes one tap.
- Sound starts after the first touch. There is always a mute button.
- Vibration is a bonus. The game must feel good without it.

## Code
- Phaser 4, TypeScript (strict), Vite. Import Phaser with `import * as Phaser from 'phaser'`.
- Every feel number lives in `src/config/tuning.ts`. No magic feel numbers elsewhere.
- `src/logic` is plain TypeScript with no Phaser, so it can be tested.
- Gameplay writes `GameSnapshot` and emits `GameEvents` (`src/shared/types.ts`). Art, effects and sound only read them.
- Only the lead changes `src/shared`.
- Avoid creating objects every frame. Reuse particles and graphics. Target 60 fps on a mid-range phone.
- Keep it easy to wrap with Capacitor: relative paths, no server features, no remote assets.

## Art
- Hand-drawn storybook 2D: soft brown outlines, muted matcha greens, cream, warm wood, chubby simple shapes, gentle texture.
- Chasen: elderly, round, cream-colored cat with a matcha-foam mustache, a small indigo apron and a plain, slim cat tail. His tail is never a whisk.
- Everything is original. Never copy or trace another game's or artist's characters, props or layout, never use its images as generation input, and never name it in a prompt.
- Animate layers in code, not as frame-by-frame images. Record prompts in `docs/art-prompts.md`.

## Working together
- One task, one branch, one worktree, one owner per file. Stay inside the files your task lists.
- The author never reviews their own work.
- Before saying a task is done, run `npm run check` and report the real result.
- Small commits. One pull request per task. The user approves every merge to main.
- Never commit keys, tokens, login files or .env files.
- Never bypass the sandbox or approvals.
