# Matcha Whiskers 1.3 · Launch checks

This update keeps all 78 days and adds three optional return journeys. The browser beta can be tested at [the truck](https://eastworld-group.github.io/matcha-whiskers/). A [practice session](https://eastworld-group.github.io/matcha-whiskers/?new) leaves campaign progress alone and starts fresh on reload.

## What to verify

| Area | Expected result |
| --- | --- |
| Startup | Home responds while the rest of the day loads. A new player can start the opening story during the kitchen download. Skip or Continue waits for required art. A failed download offers a retry. |
| Memory | The picture queue looks ahead two days. The longer offline download is separate from textures held by the renderer. The garden requests its own art on a visit. |
| Animation | Waiters deliver tea to guests who perk up as the tray approaches. Silky foam bubbles rise and ten toppings have coloured effects. Reduced motion suppresses these new effects. |
| Menu | On Days 68–70 and 75–78, choose a bonus, change ingredients and reload. The choice stays. A silky bowl adds three coins or a heart adds four, independent of guest multipliers. |
| Return trips | Replay a listed day for two or three stars. Each day stamps once. Complete a trail, collect 45 coins in Tasks and reopen the save. A second claim must fail. |
| Access | Use one steady hold or Space to whisk. Lift, drag, rotate and pause separately. Check the input stops. The recipe should explain both rings. Table interactions and some story actions still use a pointer. |
| Recovery | Interrupt a saved film while artwork loads. Taps must stay blocked. Retry should return to the film. Reopen a prepared drink offline and compare the day, coin count and ingredients. |

## Current evidence

Reproduce the release checks with `npm ci` and `npm run check`. The automated campaign players cover quick, ordinary and slow play. Additional cases cover the bonus on all seven days, stamp eligibility and backup transfer, a short texture queue, held strokes at 20–120 frames per second and touch targets at two display sizes.

Chromium touch emulation at 568 × 320 reached silky foam with a stationary finger and with Space. Day 77 kept the heart bonus on starting service. The production build cached 751 entries for a simulated Day 30 save. With the server disconnected and the browser offline, the drink reopened with brown sugar and 325 coins. Independent review checked the film recovery path after deliberately failed requests.

For cold timing, use fresh browser profiles with 4 Mbps down, 1 Mbps up and 100 ms latency. Time navigation to the first interactive Home screen. Time Start to the opening story separately. Repeat three times per device. The web build still reports a main script size warning.

## Evidence still needed for wider release

Run on iPhone Safari, an installed iPhone web app, mid-range Android Chrome and its installed web app. Check audio returning from another app, interruptions during a pour, portrait rotation, text size, sustained frame rate, offline reopening and backup transfer. Only disconnect after Settings says the current stop is ready offline. A later location and the first film viewing may require a connection.

Observe five consenting new players without coaching. Record first-bowl time, missed taps, any help needed and whether they find Day 2. Investigate any step where two players stall. Follow up on actual return play. Automated runs cannot establish retention or replace a hardware check.
