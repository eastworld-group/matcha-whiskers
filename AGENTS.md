# Matcha Whiskers: project rules

CLAUDE.md and AGENTS.md hold the same text. Change both together.

## What we are building
A cozy, landscape, touch-first matcha truck game: guests queue, the player whisks by hand, cats help.
Scope: the opening at home, Chapter 1 in Tokyo, Chapter 2 around Japan and Chapter 3 in Okinawa, 28 days in all, as described in `docs/world-tour.md`. No ads, energy or paid currency.
Around it: guests with habits, a guest book and a tea garden at home. Cozy comes first: slow walks, long patience, goals that reward care and not speed. Next are more stops of the tour. Keep places, drinks, guests and days as data, so a new stop needs no new game code. Every place serves the food it is known for, only while the truck is there (`SPECIALS`), and the story of the place introduces it.

## Game rules
- Guests have patience, and waiting only lowers the tip. No fail screen, no energy limit, no guest storms out. Foam never goes down.
- Everything new is shown once on a picture page (`RecipeView`, words from `RECIPES`), and the "?" button opens it again. Besides that, teach with one small hand hint.
- Guests sit down by themselves. A tap on a table collects its coins and clears it, and the next guest takes the seat.
- The game saves by itself, also in the middle of a day, and goes on where it was left. A new field in the save needs a step in `src/game/save.ts`. A longer road needs a higher `ROAD` there: an older copy of the game, kept for playing offline, then leaves the save alone. Changing the guests or orders of an old day needs a higher `TALE`, and a day left in the middle must go on. The furthest state lies beside the save and comes back when stars or parts are missing.
- The game is wide on every screen. An upright phone gets it turned a quarter by `index.html`.
- A better tool is a small step, never a shortcut: the kettle does not stop by itself, helpers start slow and learn. Every step has its own name and picture (`steps` in `EXTRAS`), and it is seen in the paw, on the counter and in the shop.
- Another drink than the one on the slip stays in the bowl, and the guest shakes its head. The little tea plant takes what went wrong (`pourOut`). It costs nothing, and a bowl that is still good for somebody needs a second tap.
- Every guest has a character: a word for the guest book, a few short lines (`GUESTS`), and a way to move (`MANNERS`). Grumpy or impatient, but never mean. The words are never needed to play.
- Never more than six tastes on the counter at once.
- Every taste is worked in by a hand move of its own (`GameSnapshot.mix`, `TUNING.mix`), a few seconds long. Tapping its button again and again works too. Helpers wait while the player is busy, and ice or milk undoes a wrong tap.
- Once a day a group of friends comes together (`friendsIn`, `TUNING.rush`): a full terrace, but tea cools slower and nobody else comes in. Busy, never stressful.
- The first thing a new player does is whisk a bowl for Grandma, in the middle of the story of day 1.
- The story brings the menu: somebody in the story brings every new ingredient, on the day it reaches the counter, and there is a reason to care about it. Every place serves what it is known for, and some of it only there. See `docs/story-and-menu.md`.
- The story is told in short chat boxes, one tap each, always with a Skip button. A scene is told once, and again when its day is opened from the road.
- A story scene fills the whole screen. The words lie on its quiet side. A cat who is already big in the picture speaks from there, and any other cat looks over the chat box, seen down to the waist with two paws on its edge.
- Tea goes out once the green ring around the bowl is full (`TUNING.serve.done`). The reaction is always warm, with 1 to 3 paw prints. The gold ring after it is silky foam.
- The player can keep whisking after silky foam. Replay takes one tap.
- Sound starts after the first touch. There is always a mute button, and it silences everything.
- Music is written for this game as text in `src/config/music.ts` and played by instruments made in code. Grandpa's song (`THEME`) comes back at every stop. A new stop needs a tune of its own and an entry in `SURROUNDINGS`. Never use or imitate an existing song.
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
- Every character is a cat, drawn in the house look described in `docs/chapter-1.md`.
- The setting and interface follow the Japanese design language in `docs/chapter-1.md`.
- Clean hand-drawn 2D: even brown outlines, light airy pastel fills, one soft shadow shape, chubby simple shapes, pale and simple backgrounds, little clutter. No neon, no sepia, no heavy grain.
- Chasen: elderly, round, cream-colored cat with a natural cat build, small dark eyes, a little matcha-foam mustache, an indigo apron that goes all around his tummy, warm white paws and a plain, slim cat tail. His tail is never a whisk.
- Cats never look human: big round head, short chubby body, short stubby front legs that end in a round mitten paw. No long arms, elbows, wrists, hands or fingers, also in story paintings. If a paw cannot reach something, move the thing closer.
- One build for every cat, measured in `docs/cat-proportions.md`: a sitting cat is 1.54 heads tall and its body is as wide as its head. Draw new cats over `docs/cat-reference-*.png`, never from words alone. A talking cat must pass `python3 tools/cat-proportions.py <file>` before it goes in.
- Clothes go all the way around the body. A bare strip of fur beside an apron looks like a long arm. Paws are short, round and in a colour of their own; Chasen's are warm white.
- Everything is original. Never copy or trace another game's or artist's characters, props or layout, never use its images as generation input, and never name it in a prompt.
- Movement is code first: `SoftCat` bends one drawing like something soft. Add a drawn frame only for a pose that bending cannot reach (a turn, a step, a sip). Record prompts in the `docs/art-prompts-*.md` files.
- A story painting is 2324 × 1300: 1024 columns with the cats at one edge, and quiet scenery without cats or writing for the words beside them. `sideOf` in `src/view/storyLayout.ts` says which way it opens. See `docs/art-prompts-story-sides.md`.
- Paintings live in `assets/game` as PNG. The game loads the copies in `assets/web`: run `python3 tools/web-pictures.py` after every change.

## Working together
- One task, one branch, one worktree, one owner per file. Stay inside the files your task lists.
- The author never reviews their own work.
- Before saying a task is done, run `npm run check` and report the real result.
- Every version that goes live gets a new number in `package.json` and `package-lock.json`: 0.<chapter>.<update>, and 1.0 when the whole road is done. The home page and Settings show it.
- Small commits. One pull request per task. The user has said yes to merging tested and reviewed pull requests; tell them each time. Deleting anything still needs their yes.
- The repository is public. Never commit keys, tokens, login files, .env files or private details.
- Never bypass the sandbox or approvals.
