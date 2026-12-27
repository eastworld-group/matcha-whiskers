# Chapter 1: The Lantern Is Lit

Status: draft, waiting for approval. This replaces the "whisking only" scope.

**Pitch:** a cozy tea-house rush. Guests queue, you whisk by hand, cats help, and every day the old tea house wakes up a little more.

## Story
You inherit your grandmother's closed tea house on a terraced tea farm. Her old cat, Chasen, is still waiting by the cold kettle.
Her recipe book is there, but its pages are missing. The neighbours each kept one. Serve them well and the pages come home.

| Day | Story beat | New in play | Guests |
|---|---|---|---|
| 1. The dusty door | Chasen wakes, looks at you, and pushes the old bowl across the counter | Usucha, two seats, the tray and flow | 5 |
| 2. Word gets around | Postie the mail cat tells the whole hill you are open | A new drink or helper (to decide) | 6 |
| 3. The first page | Momiji, a shy calico, returns the latte page | Matcha latte: add milk | 6 |
| 4. A hot afternoon | The heat brings a crowd, and Chasen starts helping | Iced latte: add ice. Chasen carries drinks | 8 |
| 5. Lantern night | Everyone you served comes back together | Three guests at once, mixed orders | 10 |

Ending: you light the lantern outside. Behind it is a letter from Grandmother and a small key. It fits her old matcha truck, hidden under a cloth behind the shed. That opens the world tour (`docs/world-tour.md`).

Story is told in short picture scenes with one or two lines each. One tap moves on, and a scene can be skipped.

## One day of play (about 2 to 3 minutes)
1. A guest sits at the counter and a picture bubble shows the order.
2. Tap the stations in order: sift, water, then milk or ice if the guest wants it.
3. **Whisk by hand.** A short zigzag of 3 to 5 seconds. Better foam earns a better tip.
4. Tap the guest to serve. They react, pay and leave a paw print.
5. One drink can be prepared ahead and kept on the tray, so a quick player keeps several orders moving. Serving guests one after another builds a **flow** that adds small tips.
6. The day ends with coins, paw prints and one upgrade choice.

## Pressure, the cozy way
Guests have a patience meter shaped like a steaming cup. As it cools, the tip shrinks.
Guests never storm out, there is no fail screen, and the day always finishes. Three paw prints for a day reward speed and foam.
This keeps the rush of a restaurant game and the promise that nobody shouts at you.

## Upgrades (bought with coins earned in play)
Prices and strengths live in `src/config/tuning.ts`, names and texts in `SHOP` in `src/config/content.ts`.

| Page | Upgrade | Levels | What the player gets | What it looks like |
|---|---|---|---|---|
| Tools | Finer whisk | 3 | Foam builds faster | A new cord colour on the whisk |
| Tools | Bigger spout | 3 | Water pours faster | A coloured rim on the kettle button |
| Tools | Lovely bowls | 3 | Every drink pays more | A new glaze |
| Tools | Soft cushions | 3 | Guests wait longer | Chasen sits on a growing pile |
| Cats | Soba, a grey tabby with a headband | Hired once | Sifts the matcha | Stands beside the sifter |
| Cats | Sumi, a black cat with a blue scarf | Hired once | Pours to the line | Stands beside the kettle |
| Cats | Chasen helps | Hired once | Carries the drink on the tray to whoever waited longest | He hops when he does it |
| Truck | Wheels, engine, paint | 3 repairs | Opens the road to Tokyo (Chapter 2, not built yet) | The truck and the road map change |

Whisking always stays with the player. Coins and upgrades are saved on the phone after each guest and each purchase. Add `?new` to the address for a test game that starts from zero and does not touch the save.

Every upgrade also changes how the tea house looks. No energy, no ads, no paid currency.

## Tea house room view
Between days you see the whole tea house from above at an angle: guests on cushions around a U-shaped cedar counter, cat helpers at their stations, finished drinks and sweets lined up along the counter.
It starts dusty and nearly empty on Day 1. Every upgrade appears in the room, so progress is something you can see. Tap a station in the room to upgrade it.
During service the view moves in to the counter, where you whisk and serve by hand.

## Characters: everyone is a cat
**House look:** match the pictures in `assets/concepts/light/`. They are the owner's chosen drawings with lighter colour and less clutter. No paper, cardboard or grain texture.

- **Cats:** short, wide, squishy bodies like rice dumplings, big round heads, stubby paws. Small round dot eyes set wide and low, tiny nose and mouth, two fine whiskers each side, plain slim tails. Coats are a few bold flat patches.
- **Line:** even, medium-weight brown outlines on cats, props and buttons. Background things have thin pale lines or none.
- **Colour:** clean, light and airy pastels. Matcha is soft green, sky is pale, wood is light honey, lanterns are soft coral, indigo is a gentle mid blue. Never neon, never brown or sepia.
- **Shade:** flat fills with one soft shadow shape. No heavy grain or painted texture.
- **Calm:** the background is a few pale simple shapes, clearly lighter than the cats. Props that are not part of play are left out.

- **Chasen:** elderly cream cat, soft white brows, a small smudge of matcha foam on his upper lip, a small indigo apron, plain slim cream tail.
- **Postie:** black-and-white tuxedo cat with a canvas satchel. Slow, proud, never late.
- **Momiji:** shy calico in a scarf that is too big. Brings back the latte page.
- **Kasa:** grey farmer cat in a little straw rain cape.
- **Kuri and Goma:** ginger tabby twins. Always order the same thing, always argue about it.

## Japanese design language
The game should feel like a cozy Japanese mobile game set in a real country tea house, not a generic cafe with green tea in it.

- **Place:** cedar tea house with paper screens, tatami, an open veranda, a tiled roof and tea terraces behind. A split indigo door curtain (noren) carries our own crest: a tea leaf inside a paw print.
- **Tea things:** hand-thrown tea bowls with dripping glaze, bamboo whisk and scoop, iron kettle on a sunken hearth, lacquer trays, small seasonal sweets.
- **Interface as objects:** orders hang on paper slips, station buttons sit on round lacquer trays, upgrades are wooden plaques on cord, panels are cream paper with a wood edge.
- **Rating:** 1 to 3 red paw-shaped seal stamps, pressed with a satisfying thump.
- **Pattern and colour:** quiet wave, hemp-leaf and stitched indigo patterns in small areas. Cream paper, cedar, matcha, indigo, with vermilion only for stamps and lanterns.
- **Season:** Chapter 1 is early summer, first harvest. Wind chime, fresh green maple, warm evening lanterns.
- **Lettering:** none inside generated pictures. Any Japanese text is added later as real type and checked by a reader.

## Screen (portrait)
- Top: open tea-house front with terraced hills behind, and up to three guests at the counter.
- Middle: wooden counter with the big whisking bowl.
- Bottom: station row in thumb reach: sifter, kettle, milk, ice.
- Corners: coins, day progress, mute.
