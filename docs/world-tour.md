# The tour and the growth plan

Status: the opening and Chapters 1 to 3 are built. Everything under "Next" is a plan.

## The story so far
Grandma Hana and Grandpa painted a little truck to bring their matcha to every corner of Japan. They never got past the hill, and Grandpa is gone now. Chasen was a wet kitten she once warmed with a bowl of tea. Her paws shake too much to whisk, so he picks up the whisk, and she asks the player for help.

| Part | Days | Places | What the story finds |
|---|---|---|---|
| The promise | 1 to 6 | Home | The truck, the photo, Grandpa's key and his map with red crosses |
| Chapter 1 | 7 to 12 | Tokyo | Old Tetsu's stall, the letter, the second bowl. Grandma comes on the last train |
| Chapter 2 | 13 to 21 | Hokkaido, Mt Fuji, Kyoto, Osaka | Three notes (make it warm, make it slowly, make it for two) and one shy mountain |
| Chapter 3 | 22 to 28 | Okinawa | The map has no cross here. For the first time somebody asks Hana what she wants herself |

It follows the old Japanese four-part story shape (ki, sho, ten, ketsu): home is the beginning, Tokyo and the north let it grow, the storm before Osaka is the turn, and the festival brings everything together.
- **The seed (days 15 to 17):** at Mt Fuji Grandpa saw nothing but fog and waved anyway: "She is there. I only cannot see her." In Kyoto he drank thirty bowls he did not like, only to sit near Hana.
- **The turn (day 19):** the truck is stuck, rain takes Grandpa's face off the photo, and Hana wants to go home. Chasen makes her one warm bowl in the rain, the way she once did for him. The words from the mountain come back to her, and then the friends of the whole tour come with lanterns. That night she dances for the first time in years.
- **A breath before the end (day 20):** the big fireworks in Osaka. Grandpa always said "next year", because the noise scared him and he hid under the table. Now Chasen hides under Hana's shawl, and she starts him with one small sparkler. While the truck is open, every perfect bowl sends one big firework up.
- **The ending (day 21):** they whisk one bowl together, and an old photo of Grandpa singing turns up, with his last note on the back.

### Chapter 3: The wide blue sea
- **Ki (days 22 and 23):** Umi asks Hana what she wants. Nobody has asked her that for a very long time. Goya grumbles.
- **Sho (day 24):** little Nami finds out that Hana once wanted to sail. She never forgot it. She only put it away, very carefully.
- **Ten (day 25):** a storm, and one open gate. Grumpy Goya has cooked for twelve, and behind his kitchen sleeps a boat he never dared to sail: "Next year."
- **Ketsu (days 26 to 28):** Hana puts one paw into the sea, draws a red heart on the map that is all her own, and five cats sail out before sunrise.
- **What comes back:** "next year", the red pencil, the cloth over something old. **What stays open:** a stranger drank tea, left one coin and forgot a towel with the sign of a hot spring. That leads to Kyushu.

Each later chapter should have the same four parts, one thing from an earlier chapter that comes back, and one question that stays open.

What each note says is also what the game is about, so the story and the play tell the same thing.

## Start small, grow big
1. **A rusty truck.** One tray, two tables, tea only. Everything is done by hand.
2. **A real kitchen.** Each evening one new part changes the truck's picture, its crew and the next day.
3. **A crew.** Soba sifts, Sumi pours, Chasen carries two. The player keeps the best part: whisking.
4. **A tour.** New places bring their own sky, weather, guests and a new part.
5. **A home worth coming back to.** The tea garden.
6. **All of Japan.** Ten chapters and about 77 days, ending where the tour began.

## The pace
Cozy comes first. Guests walk slowly, tea stays warm for a minute, and a new guest comes only when there is room to breathe. Goals reward care, never speed. All of it is in `TUNING.day`.

## Guests with habits (built)
Each guest has one habit, shown by a small round sign on the order and never explained in text. Habits arrive one at a time, so there is one new thing to notice per day. Served the way it likes, a guest gives a heart for the guest book. Three hearts make a friend. Every seated guest can be stroked, and the first stroke also wins some patience back. Who does what is data in `src/config/guests.ts`.

## Everybody has a character (built)
Every guest has one word in the guest book, says a few short things in a small bubble, and moves in its own way (`trait` and `says` in `src/config/guests.ts`, `MANNERS` in `src/view/TerraceView.ts`).
Kasa patient, Postie restless, Mochi sleepy, Kuri bossy, Goma shy, Ohagi always hungry, Anko playful, Yuzu cheerful, Kabocha chatty, Yuki gentle, Kumo dreamy, Sakura picky, Tako loud, Umi generous, Goya grumpy, Nami impatient. Nobody is ever mean.

## Tools in small, visible steps (built)
A better tool is a little better and never plays for the player. Every step has a name and a picture of its own, in the paw, on the counter and in the shop.

| Tool | Steps | What changes |
|---|---|---|
| Whisk | Basic, bamboo, fine, smoked, master's, golden | Foams a little faster each time |
| Kettle | Old tin, copper, iron, master's | A wider green mark, and slower water near it. It never stops by itself |
| Sieve | Old, steel, silk | Three shakes, two, one |
| Bowls | Clay, cream, wave, leaf, gold seam, moon | Every drink pays more |
| Cushions | Straw mats, cotton, plump, royal | Guests wait longer |

Soba and Sumi start slow. Sumi stops short of the mark until she has learned it, and she adds tastes only at the last step.

## The little tea plant (built)
Another drink than the one on the slip is not accepted: the guest shakes its head and nothing is lost. What is missing can still be added, or the bowl is poured out for the little tea plant, which grows from it. A bowl that is still good for somebody needs a second tap.

## Three seals and a golden day (built)
Everybody happy, enough fine foam, and the goal of the day. The evening shows how close each one was. With nearly all hearts of the day as well, the seals turn gold. Gold is pride only: it gives no power and is never needed.

## The tea garden (built)
It opens after day 7 and is where coins go once the truck is finished. Twelve pieces, each loved by somebody: a friend comes to use its favourite piece (Mochi sleeps on the cushion, the twins swing) and can be stroked there. Coins for the next truck part are always kept aside first, so the garden never blocks the road.
Later: a second look for each piece, and small visits while the player is away. No reminders, and nothing is ever lost by staying away.

## Then: for players who want more
Optional golden goals on days that were already played: no help from the crew, a full house, only silky foam. They give a stamp for the truck's door, not power.

## The whole tour: Japan in ten chapters
The tour stays in Japan. Three chapters are built, seven are planned, about seven days each, so about 77 days in all. The last chapter ends where the tour began, so there is a real ending and no endless road.

| Chapter | Places | Season | New drink and its small move | New on the truck | What the story does |
|---|---|---|---|---|---|
| Home (built) | Days 1 to 6 | Spring | Hot matcha, matcha latte, iced matcha | Tyres, grill, Soba, cake | The promise |
| 1 (built) | Tokyo, days 7 to 12 | Spring | Matcha soda | Sumi, yoke, iron, the long truck | Old Tetsu's stall |
| 2 (built) | Hokkaido, Mt Fuji, Kyoto, Osaka, days 13 to 21 | Winter to summer night | Strawberry, hojicha, honey, ube | Stove, tea jar, drum | Three notes and one shy mountain |
| 3 (built) | Okinawa, days 22 to 28 | Summer | Brown sugar matcha: draw three stripes of syrup | The syrup jar, Goya's old sail as an awning | Hana's own dream |
| 4 | Kyushu, a hot spring town | Rainy season | Black sesame matcha: grind in circles | Steam basket for warm buns | A stranger who only sits and says nothing |
| 5 | Hiroshima and the island shrine | Late summer | Citrus matcha: squeeze | A small boat counter | A bridge between two friends who stopped talking |
| 6 | Shikoku, the walking road | Autumn | Chestnut matcha: pipe a spiral | Baskets for tea to go | Slow walkers, and what one carries too long |
| 7 | Nara and Yoshino | Autumn leaves | Cinnamon matcha: shake a leaf stencil | A deer bell | The oldest tea bowl, mended with gold |
| 8 | Kanazawa and the snow villages | Deep winter | White chocolate matcha: melt and stir | Glowing snow windows | Everybody shovels one path together |
| 9 | Aomori and Sendai | Winter to lantern nights | Apple matcha: turn the peeler | A lantern float | Chasen paints his own lantern, for the first time |
| 10 | Uji at harvest time, then home | The next spring | New tea, picked by hand | The tea house opens again | All friends come, and Hana paints one new truck, for Chasen |

### It gets harder, but it stays cozy
Every chapter asks for a little more head and never for more hurry. Nobody storms out, and there is no countdown.

| Chapters | Tables | On the counter | What is new to think about |
|---|---|---|---|
| Home to 2 | 2 to 5 | 1 to 6 tastes | One drink and one sweet |
| 3 | 3 to 5 | 6 tastes, chosen for the place | Wrong drinks stay in the bowl, a grumpy, an impatient and a giving guest |
| 4 | 3 to 5 | 6 tastes, chosen for the place | Two drinks for one table |
| 5 to 7 | 4 to 6 | 6 tastes, chosen for the place | Two tastes in one bowl, such as honey and hojicha |
| 8 to 9 | 4 to 6 | 6 tastes, chosen for the place | Groups that want to be served together |
| 10 | 6 | The player chooses the six | Everything learned so far, and old friends with their own wishes |

No more than six tastes are ever on the counter. A new place swaps one out, so the buttons stay big enough for a thumb.

## The menu grows with the road
One new drink at a time, always with its own small move for the thumb and a picture page that shows how it is made. The strongest taste names the drink: soda, strawberry, ube, hojicha, honey, ice, milk.

| Drink | From | Where | The move |
|---|---|---|---|
| Hot matcha | Day 1 | Home | Whisk |
| Matcha latte | Day 4 | Home | Pour milk by hand |
| Iced matcha | Day 6 | Home | Drop ice |
| Matcha soda | Day 7 | Tokyo | Press the soda |
| Strawberry matcha | Day 15 | Mt Fuji | Drop strawberries |
| Hojicha latte | Day 17 | Kyoto, where this roasted tea comes from | A spoon of roasted tea colours the bowl |
| Honey matcha | Day 18 | Kyoto | A thread of honey |
| Ube matcha | Day 20 | Osaka, brought by the ferry from Okinawa | Stir in purple yam |
| Brown sugar matcha | Day 23 | Okinawa | Draw three stripes of syrup |

Show every place with warmth and real everyday details, never as a joke.

## How a stop is made
Only data and pictures: a `StopId`, a backdrop, days in `src/config/content.ts`, lines in `src/config/story.ts`, one or two parts, three guests at most. New code only for a new twist.

## What we do not do
No ads, no energy, no paid currency, no countdown that takes something away, no messages that call the player back.
