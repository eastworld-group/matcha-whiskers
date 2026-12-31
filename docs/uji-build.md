# Chapter 10: how the parts fit together

The contract between the jobs of Chapter 10. Story, rules and words are in `docs/uji.md`. The types are in `src/shared/types.ts`. Only the lead changes this page, `docs/uji.md` and `src/shared`.

## Names
- Stops: `uji` (days 64 to 66), `hilltop` (67), `teahouse` (68 to 70). All three belong to Chapter 10 on the map; its sign is `place-uji`.
- Guests: `chiyo` (habit `exact`, like Gen), `mugi` (habit `same`).
- Drink, station, mix, feat: `spring`. Sweet: `teadumpling`, the special of `uji`, `made: 'ready'`.
- Part: `board`, needed from day 68. Tools with three steps after the plain one: `basket`, `doorbell`, `ladder`.

## What gameplay offers (`DayRun`)
| Method | What it does |
|---|---|
| `hangTaste(station)` | On the screen `board`: puts a taste on the board, or takes it off again. Returns false when six hang there already |
| `chasensChoice()` | Fills the board |
| `openBoard()` | Goes on to the service. Only with exactly `board.most` tastes |
| `nextShot()` | On the screen `film`: the next shot. After the last one the film is over |
| `pressPaw()` | Only in the shot `TUNING.film.paw`, once. Emits `pawPrint`. `nextShot()` in that shot presses the paw first |
| `skipFilm()` | Ends the film |
| `watchFilm()` | Shows the film again, from the home page or the map, only once `painted` is true. When it ends, everything is exactly as it was before |

The first time the film ends or is skipped, `painted` becomes true for good and the screen is `dayEnd` with the evening of day 70 as it was finished. `TUNING.film` holds the number of shots and which one has the paw. Times and movements of the shots are not rules: they live in `src/config/finale.ts`.

Order on day 70: service → `story` (evening, `ending`) → the last bowl → rest of the story → `film` → `dayEnd`. Coins, stars and the record of the day are final before the evening story starts, and nothing after that changes them. A reload in the last bowl begins at its line, a reload in the film at its shot.

## The film (`src/view/FinaleView.ts`, `src/config/finale.ts`)
The stage is 2000 x 1000 units, scaled to cover the screen, its middle in the middle. Everything that matters lies inside the middle 1480 x 880. Words stand in the lower part in the chat box of the game, or as a quiet line when the storyteller speaks. Skip sits where the story has it.

Pictures of the film begin with `end-`, are never loaded with a day, and only the shot on show and the next one are in memory. `isFilm` in `src/config/cast.ts` tells them apart. While a picture is still coming, the old shot stays.

The house in the shots 1, 7 and 9 is `end-house`: the tea house cut out of `bg-garden`, together with the ground it stands on, so that the pieces of `HOUSE` fit on it exactly. Which part of `bg-garden` it covers is written as `END_HOUSE` (left, top, width, height in shares) in `src/config/finale.ts`.

## Pictures of the film
All transparent PNG unless marked opaque. Sizes in pixels, one pixel is one unit on the stage at scale 1.

| Shot | Name | Size | What |
|---|---|---|---|
| 1 | `end-sky` | 2000 x 1400 opaque | Evening sky, rose at the foot, deep blue at the top, two larger stars side by side |
| 1 | `end-valley` | 2000 x 900 | Hills, the small crooked tree on top, a road with warm windows leading to an empty flat place in the middle for the house |
| 1, 7, 9 | `end-house` | 1200 x 900 or in the same shape | see above, evening light comes from code |
| 2 | `end-garden-night` | 2000 x 1000 opaque | The garden at night seen from the door: path, gate far away, room for lanterns that code moves |
| 2 | `end-door` | 2000 x 1000 | Dark wooden door frame and half of a curtain at the top, open in the middle |
| 2 | `end-back-hana`, `end-back-hana-ear`, `end-back-chasen` | 760 x 820 | Head and shoulders from behind, close. In `-ear` one ear is turned |
| 3 | `end-way-1` to `-4` | 1250 x 1000 opaque | Four pieces of one long garden path in the evening, each fits to the next: gate, tea bushes, pond, shed. The cats of the game walk along it: `<cat>-walk`, `<cat>-step` |
| 4 | `end-seam` | 2000 x 1000 opaque | The cup with the seven gold lines, very close, on wood |
| 4 | `end-table` | 2000 x 1400 opaque | The long table from straight above: ten kinds of bowls, dumplings, pie, a small vase, the gold cup in the middle. No paws |
| 4 | `end-paw-1` to `-6` | 300 x 420 | One round paw with a little sleeve or fur, from above, reaching up. Six colours |
| 5 | `end-low-sky` | 2000 x 1400 opaque | Evening sky from below, roof edge and cherry twigs at one side |
| 5 | `end-low-truck` | 1500 x 1000 | The newly painted truck from a frog's view, with the small sign of a cat with a whisk over the window |
| 5 | `end-low-cloth` | 1500 x 1000 | The same outline, all under the cloth of `story-cloth` |
| 5 | `end-cloth-fly` | 1700 x 1000 | The cloth in the air, billowing |
| 5 | `end-grass` | 2000 x 420 | Blades of grass and flowers close to the eye, the open red bag full of socks at one side |
| 5 | `end-tug-1`, `end-tug-2` | 420 x 380 | The grey-striped grill kitten from behind, tugging at a corner of cloth; leaning back further |
| 6 | `end-paint` | 2400 x 1000 opaque | The side of the truck, very close: new paint, a patch of old paint, on it one large and one smaller faded paw print, and free room at the right |
| 6 | `end-print` | 300 x 280 | Chasen's fresh print |
| 6 | `end-saucer` | 420 x 260 | A saucer of paint |
| 6 | `end-press-1`, `end-press-2` | 900 x 900 | Chasen from the side, close, one round warm white paw lifted, with paint on it; then the paw on the wall, eyes closed |
| 7 | `end-lawn` | 2000 x 1000 opaque | Clear evening sky and lawn, room for the house and the truck |
| 7 | `end-truck` | 900 x 620 | The newly painted truck from the side, like `rig-8` |
| 7 | `end-crowd-back`, `end-crowd-front` | 1800 x 520 | All friends of the tour in two rows, looking at us, happy. Tsuyu in front with a closed umbrella, looking up. In the middle of the front row room for Hana, Chasen and one cushion, and beside Kiku room for one more |
| 7 | `end-middle` | 700 x 420 | Hana, Chasen and the cushion with the lantern of shot 8, small |
| 7 | `end-mugi-run`, `end-mugi-fall` | 420 x 420 | Mugi runs, Mugi stumbles into the picture |
| 8 | `end-three`, `end-three-smile` | 2000 x 1000 opaque | The middle of the photograph, close: Hana, the free cushion with the crooked lantern (three red faces, a blue headband on it), Chasen. The second one is the same painting, only Hana smiles with closed eyes and the lantern is lit |
| 9 | `end-clock` | 900 x 900 | The wall clock of the tea house: four o'clock, below it the bell |
| 9 | `end-lemon-1`, `end-lemon-2` | 900 x 900 | Mugi with a bowl; then the same with the whole face folded up |
| 9 | `end-drop` | 700 x 700 | A plain cup of the tea house, falling, a little tea in the air |
| 9 | `end-seven-1`, `end-seven-2` | 2000 x 1000 opaque | Kiku and Mugi sit opposite each other on the wooden floor, seven pieces between them; then she has pushed the pieces together, and both look up |
| 10 | `end-sign` | 2000 x 1000 opaque | The door of the tea house in early light, a blank wooden sign on it. Code writes the words |
| 10 | `end-land` | 2000 x 2200 opaque | The country from high up: at the foot house and hill with its road, further up rice fields, hills, a far white mountain, the sea, the sun about to rise |
| 10 | `end-truck-far` | 320 x 260 | The new truck from behind and above, the paper fish on it |
| 10 | `end-clouds` | 2000 x 700 | Light morning clouds |

## Other new pictures
- Cats `chiyo-*` and `mugi-*`: the same eleven poses and sizes as `sasa-*`.
- Places, 2000 x 1000 opaque: `wide-uji`, `wide-uji-night`, `wide-hill`, `wide-porch-rain`, `wide-porch`, `wide-porch-night`.
- Story, 2324 x 1300 opaque: `story-rows`, `story-basket10`, `story-bush`, `story-night88`, `story-hilltop`, `story-rolling`, `story-clothagain`, `story-shed10`, `story-wetagain`, `story-gate10`, `story-porch10`.
- The drink, like `chestnut` in size and view: `spring`. The branch over the bowl with three places for shoots: `spring-branch` 520 x 300. One shoot: `spring-shoot` 120 x 160, foot at the bottom middle. Two leaves and a bud on the foam: `spring-leaf` 120 x 110. The button: `spring-twig` 220 x 220.
- Sweets, in the sizes of `zunda`: `teadumpling`, `teadumpling-0` to `-3`.
- Shop, 300 x 300: `basket-1` to `-4`, `doorbell-1` to `-4`, `ladder-1` to `-4`, `menu-board`.
- The truck in its new paint, exactly on `rig-8`: `rig-new` (spring green), `rig-new-blue` (evening blue), `rig-new-cherry`.
