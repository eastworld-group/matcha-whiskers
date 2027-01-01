# Matcha Whiskers 1.1.0 · Launch audit

**Recommendation**  Keep the ten chapters. The campaign has a beginning, a destination and an ending film. It is ready to demonstrate. Before a wider mobile launch, test whether new players discover the first gesture, finish a day and want to make a second trip. There is no player retention data in this audit.

This audit records the ten-chapter build. See the [twelve-chapter release and illustrated brief](launch-audit-1.2.md) for the current version.

## A pitch you can play

Grandma Hana dreams of taking her tea across Japan. Her paws shake, so you help Chasen whisk her first bowl and fix the truck. A slow order can lower a tip, but the guest stays. Learning what a regular loves gives the next bowl a purpose.

1. Start a fresh browser profile. Let the player follow the pointing paw, sift the tea, hold the kettle and whisk. Point out the green ring for serving and the gold ring for silky foam. Wait for Hana's reaction.
2. Switch to a separate profile that has finished a few days. Show an order and the daily goals, then a regular in the guest book. Tap Postie for a line and show why a steaming cup matters to this guest.
3. Take a short break with Mame and Suzu. Turn two cards, try Peek, and leave the board to show that the campaign hasn't advanced. Finish on a picture of the restored truck. Keep the film a surprise.

## Is there enough to do?

| Area | What exists in the game | Launch decision |
| --- | --- | --- |
| Story | Six days at home, ten chapters, 70 days total, up to 210 stars | Preserve the existing story, guest orders and star records. |
| Food and tools | 15 drinks and nine snacks, 28 progression parts or hires, 30 optional upgrade lines | Keep the counter readable. The recipe book now counts outstanding dishes. |
| Characters | 30 regulars, 27 habits, helpers, Chasen and Hana | Show more personality in the guest book. Introduce two distinct hosts outside service. |
| Collection | 12 garden pieces, seven tea house improvements, 47 tasks including chapter stars | Show the link between guests, hearts and favorite decorations. |
| Replay | Return to any unlocked day, collect stars, replay the ending, or match six pairs after finishing a day | No time limit, currency reward or penalty for peeking. A board lasts for the current session. |

Counts come from the chapter, day, recipe, parts and extras lists in `src/config/content.ts`, and the guest, garden and task lists beside it. A multi-level upgrade counts once. The hosts do not count among the 30 regulars.

## What changed

- **Tea Pairs** draws a shuffled set from art already available to the current day. A short lock prevents an extra touch from replacing a revealed pair. Mame celebrates by hopping. Suzu bows. Both have independent eye, ear and head movement and respect reduced motion. The drawings in `src/view/PairCats.ts` use the project's front cat reference, with a 100-unit head width, short paws and separate facial layers. No added image downloads or generated paintings.
- **Guest book** shows a paw print for every undiscovered guest. Previously, some portraits were faint and others blank depending on which art had loaded. Tapping a known guest or the large portrait cycles through that guest's lines. The small phone layout keeps the Film and Pairs buttons clear of the upgraded truck.
- **Getting started** now has a script-independent reload link after 20 seconds without loading progress. Settings shows progress for offline play. The worker requests up to three low-priority files together and promotes a new page only after the required files are stored. Uji art is deferred until day 63. The ending film loads separately.
- **Service and saves** include the [earlier fixes in this release](audit-1.0.1.md) for day changes, keyboard navigation, interrupted gestures, offline recovery, practice games and repeated saves. The save format and campaign economy are unchanged.

## Release evidence

Run `npm ci` and `npm run check`. The latter checks TypeScript, runs Vitest and creates the production build.

| Check | Observed result |
| --- | --- |
| Release suite | TypeScript, 2,313 tests in 66 files and the production build passed. The suite includes simulated play through all 70 days. |
| First session, Chromium at 844 × 390 | Advanced the story, sifted, poured and whisked to gold. Hana accepted the bowl. |
| Returning player, 708 × 380 | Won in six turns using Peek, started another round and opened the guest book. Compared the campaign save before and after. It was identical. |
| Completed save, 568 × 320 | Opened the closing film, skipped to the same Day 70 home screen and opened Pairs. Used a constructed save to test this route. |
| Failed startup | Blocked the main script once, followed the reload link and reached home. |
| Offline | A clean Chromium profile stored 751 entries for the initial offline set. Disconnected it, reloaded and opened the first scene. Offline availability depends on browser storage and the assets already downloaded. |
| Size | A local cold start requested about 5.3 MB of resource bodies. The main script is about 2.41 MB minified and 694 kB gzipped. The build warns about its size. These are lab observations, not a forecast of mobile load time. |

## Before promoting the game widely

1. **Real hardware.** Test an older iPhone and a mid-range Android phone. Check Safari and installed mode separately, lock during a pour, return from an interruption, unmute, turn the phone, reload offline and transfer a save. Treat any lost progress or blocked gesture as a release blocker.
2. **First-time players.** Observe five people without coaching. Record first-bowl time, missed gestures and whether each finds Day 2. Rework the first hint if two players stall at the same step. Ask what they remember about a regular before adding more characters.
3. **Loading and accessibility.** Measure cold and repeat visits over mobile data. Check legibility and reduced motion on small screens. Keyboard shortcuts cover navigation while brewing still needs pointer input. Profile the engine and first-day art before splitting the bundle, and keep offline update tests in place.
4. **Replay.** Watch whether players choose their own next activity after a day. Ask again the next day. Use this evidence to choose between more guest stories, a broader set of card pictures and a new destination.
