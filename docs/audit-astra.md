# Matcha Whiskers through Nagano
The bowl feels alive. The biggest letdown is buying tomorrow too early. I could hire Kiku ten days before she asked, then play seven evenings with nothing left to buy. Keep the cats leisurely. Give the player more reasons to care which bowl goes where.

## Marks out of ten
Area | Mark | Why
---|---:|---
First ten minutes | 7 | Hana gives the first bowl a purpose. The next 19 orders all ask for plain matcha.
Whisking | 9 | The tea follows the whisk, the sound softens and the player can keep going past gold. See BowlView.ts:362–389 and SoundPresenter.ts:363–369.
Variety | 6 | Twelve places, but 104 bowls between honey and the first ube, with no new finish.
Progress and coins | 5 | Normal bought lemons on day 18 for day 44, then eight things in one evening on day 50.
Characters | 8 | Natsu's blunt verdict and Haru starting over are lovely. The 25 regulars share much of their walk and sip timing (TerraceView.ts:431–445,1023).
Animation | 7 | Four Chasen steps and a trailing tray sell weight. A spiral turns into stock stripes on pickup (v56s-568-play2).
Story | 8 | The driver's cap earns the tears. Day 14 spends the day 53 revelation early (story.ts:487,792,812).
Looks and clarity | 7 | Beautiful quiet story panels, but a helper hides the punch line on both sizes (v56s-568-party1, v56e-852-party1).
Sound from code | 8 | Nagano gives Grandpa's tune to music box and koto. The same upgrade bells cover planting and buying (music.ts:211–219, SoundPresenter.ts:179–182).
Speed and weight | 5 | A new game queues 410 distinct image files before Start, including the later guests.

## What the robot did
I used the 56 shipped days. AGENTS.md's 28-day scope is stale. The portrait prototype in truck-game.md and the earlier hooks audit describe other versions. File references below use the basename under src unless stated.
Copied tests/robot.ts into audit-work, changed its stroke path and logged DayRun at 60 Hz. One trip per profile, no replays, task claims, petting or deliberate tray use. Story skipped, new recipe pages dismissed. Times cover service through close. I tested Hana's opening separately.
Slow, normal and quick used 2, 4 and 6 half-bowl strokes per second and 0.85, 0.35 and 0.13 seconds between decisions. Slow served at 55% foam, the others at 90%. Robots aim accurately and tap repeatedly for mixes. Human timing remains unmeasured.
Bought every available truck part first, then the cheapest visible next level (tab order breaks ties), then garden and house in list order. Used canBuy, onShelf and canPlant, including tomorrow's reserve. Extra tables add two guests each (DayRun.ts:1739–1742,1890). Timing of table purchases changes bowl totals.

Trip | Minutes / mean day | Longest | Bowls | Idle tail / order gaps | Repeat finishes | Guest paws / day stars | Gold days | Earned / left
---|---|---|---:|---|---|---|---:|---
Slow | 162.9 / 2.91 | 42 at 4.3 min | 834 | 5.2% / 16.4% | 131/815 | 1,526 / 95 | 0 | 59,223 / 1,268
Normal | 133.8 / 2.39 | 56 at 3.2 min | 858 | 6.3% / 20.9% | 141/839 | 2,355 / 163 | 45 | 73,298 / 3,943
Quick | 115.0 / 2.05 | 36 at 2.7 min | 860 | 7.4% / 26.0% | 139/841 | 2,361 / 164 | 47 | 75,964 / 6,609

Idle tail counts frames with no future drink, useful cooking, delivery to send, dish, kitten or lesson for the player. Order gaps also include time with no actionable slip while a future bowl could be prepared. These overlap. Petting and extra whisking are always optional. Removing active holds and decision pauses from the broader gaps leaves 12.9%, 18.6%, 24.5%. I did not count an open drink during helper prep as an empty terrace. With an order pending, Soba or Sumi was in the sift or pour phase for 23.7%, 29.5% and 33.0% of service respectively. Sweets or manual help can overlap these phases.
All 2,552 bowls had a manual whisk start. Compare neighbouring finishes within each day, counting plain as whisk only and honey lemon as two steps. For actual mix starts alone, 101/317, 137/460 and 141/463 repeated the previous tool. On the tap route, 2,156 of 2,669 normal adjacent taste-button presses repeat, including taps to finish one ingredient. This cannot measure the pleasure of drawing.
Foam matters more than speed. Slow aiming for gold instead got 163 stars in 184.6 minutes. Normal stopping at green got 95 in 120.4. Quick stopping at green also got 95. Every main-run drink still had over half warmth at dispatch. Don't shorten the 60-second base or assume real beginners are this accurate (DayRun.ts:1519–1532).

## Where I would put it down
- Start opens the title. Seven story advances reach the first bowl. It took 7.95 seconds of normal robot play to send, 12.22 through the sip. Then twelve more advances before the first customer. Fast taps can finish typing first (StoryView.ts:271). The three sifts and kettle come before the promised whisk. The first hint waits 1.1 seconds. After the sip the recipe counts as learned, so the picture page needs a deliberate ? (DayRun.ts:380–406,589).
- My first exit is after “it tastes just like his.” I want to try again while that feeling is fresh. Move the wet-kitten memory to the first evening. Keep Hana's shaky paws and the promise before opening. My second exit is midway through day 2. Two trays, seven identical cups, twins whose shared wish starts on day 4. Day 3 finally lets me choose between the grill and the bowl, three times. Let Anko show her dessert-first preference here instead of waiting until 6 (guests.ts:55).
- At normal pace the first three services total 3.51 minutes with 51.6% order gaps. Day 6 closes at 8.97 service minutes. Add only the measured tasting and there are about 50 seconds left in ten minutes for all reading, shopping and navigation before day 7. I would expect many readers still to be home. No human retention data.

## The long middle
First new place, order item or guest appears on days 1–7, 10, 13, 15, 17–18, 23, 26–27, 29–31, 36–38, 43–45, 47 and 50–52. This counts first appearances across service, separate from story, weather, goals, habits and purchases.
- Days 19–26, 17.1 normal minutes with the same drink vocabulary. Kiku mends the cup while my thumb has no part in it. Nara and the storm rescue the story. Days 31–37 add 18.3 minutes before sesame, though Fuku changes quantities.
- Days 39–43, 14.6 minutes before lemon. The two contest days have the same paw-count goal. Days 45–51, 19.0 minutes before a new hand move. Day 47 combines two known ones. Days 53–56, 11.2 minutes and 78 bowls after the last new drink. Day 56 asks for 12 chestnut bowls out of 22.
- No purchases on slow days 46 and 53, normal 40–46, 49, 52–53 and 56, quick 39–46, 49, 51–53 and 56. Normal 40–46 alone last 19.5 minutes. The wallet goes from 488 to 15,071. The seven house pieces cost 22,900 in all. Even quick ends 891 short of buying the last sign after everything else. The issue is timing.


Entire days between first appearances of places, guests or menu items, in service minutes. Weather and contest events still vary.

Days | Slow | Normal | Quick | Next first appearance
---|---:|---:|---:|---
8–9 | 5.4 | 4.5 | 4.1 | Taiyaki
11–12 | 6.0 | 4.8 | 4.4 | Hokkaido and Yuki
14 | 2.6 | 2.1 | 2.0 | Fuji, Kumo and strawberry
16 | 2.6 | 2.3 | 1.9 | Kyoto, Sakura, Tsuyu and hojicha
19–22 | 10.7 | 8.1 | 6.8 | Nara and Shika
24–25 | 5.7 | 4.6 | 3.9 | Osaka and Tako
28 | 3.0 | 2.6 | 2.1 | Okinawa and Umi
32–35 | 12.8 | 9.8 | 8.3 | Yame and Fuku
39–42 | 15.9 | 11.9 | 10.1 | Harbour and Minato
46 | 3.4 | 2.8 | 2.4 | Honey lemon
48–49 | 6.7 | 5.7 | 4.6 | Nagano and Yone
53–56 | 11.6 | 11.2 | 9.2 | End of this build

## What moves and what reads
SoftCat.ts:36–65 springs the head and ears over planted feet. Canvas falls back to still cutouts. Chasen lives in WaiterView.ts:20–23,77–135 here. His turn, dust, braking, washing, tail and lagging cups are good. The weak beat is contact. A parcel disappears and the table copy pops in (TerraceView.ts:772–826).
MANNERS varies rock, hops and gaze. Mood, pet lean, Shika's bow, rare delight, the couple's glances and shared sip, Pon's water and the board game already work. Most arrivals use one eased hop and most drinks use lift(t). Tall glasses rise without a matching mouth pose. Soba, Sumi and Kiku share a happy hop even for different jobs (KitchenView.ts:428–445). Hana's quiet knitting is better acting.
All 68 JPGs inspected. Names omit .jpg. The 147-star home and older shop shots are useful for comparison only. I would keep the round apron silhouettes in story-02-gold and the tiny paws in story-01-wheel. Check Minato's straight projecting cuff in p-00-harbour and Chasen's long straight shins in p-06-mrrp against the reference. Tuck the cuff and raise the satchel. No definite human hands or measured ratio failure.
p-43-sit and p-45-sit nearly match pose for pose. The ferry and gate get lost behind slips. Kyoto's maples, the rain umbrellas and the snow monkeys read faster. p-46-press0 through 2 barely change in stills. v56s-568-rush1 crowds faces under slips, and the iron and kitten stack in v56s-568-cream1. The green paw still reads first.
No confirmed clipped story sentence. shop-8 is mid-reveal (story.ts:188, StoryView.ts:710–716). k-a-code scrolls inside the field. shop-1 squeezes Master's whisk against its price. The 568 book names and wishes are small. The gold day stars in p-568-map almost disappear. r-852-recipe has excellent order and space. On v56s-568-end the tiny crew compete with five tabs and the empty truck offer.
Zero-inset layout probes at 568×320 and 852×393 give shop tab heights of 32 and 45 px, day targets 40 and 57 px, and three-across food and tray widths 37 and 65 px. The latter use exact cells. The 44 px minimum covers stations and Collect, despite the small painted buttons (layout.ts:331–346, KitchenView.ts:174–176,451, eveningLayout.ts:58,130,218).

## Story in one sitting
I read 301 morning and 292 evening boxes in play order, plus the old-save reunion. Across the main text including replies, “nobody” occurs 31 times, “somebody” 29, “Mrrp” 42 and “next year” nine. Keep Chasen's one word and Goya taking over “next year.” Cut anonymous entrances where a named cat could do something.
The red pencil turns the hut book, pillar book, wheel cover, contest sheet, paddles and inn book into the same reveal. Let Yone recognise the question before the handwriting. Days 26 and 32 both use a storm, a wheel, a small helpless Chasen and rescue. Keep Goya cooking for twelve. Let him already be sawing when they reach the gate.
Grandpa travelling alone can coexist with the truck never crossing the hill together. Clarify day 1 with “We never got her over that hill together.” Distinguish the weeks with the invented brother (103) from the year before he came back to Kyoto (132,645). The missing button works as a running excuse. The cold paws need a correction below.
Yuki's “the small things are what we remember” (488) tells us how to feel. Try “He warmed both cups. Even when he came alone.” Let Hana wave at Fuji without Kumo explaining grief (495). Protect the longest seam turned toward her, the crooked shelf, Kaede's “It was quiet,” and Gen finally running and shouting. After the train returns, replace the instant permanent timetable (817) with “At breakfast, the driver asks for a key for tomorrow night.” Still a happy ending.

## Cold start
The production build totals 25,158,206 bytes. One 2,142,444-byte JS file (604.31 kB gzip per Vite), 632 distinct WebPs totalling 22,644,984 bytes. Vite warns above 2,000 kB. No separate audio download. The eager glob supplies URLs. I called the real loadPictures with scenesFor and a recording loader, then matched hashed files in dist.
Fresh day 1 queues 411 keys, 410 URLs, 8,598,642 bytes of images (usucha shares bowl-2). Add JS, 6,053 bytes of HTML and the 26,916-byte Start icon for 10,774,055 raw bytes. A day 56 resume queues 400 URLs, 8,424,068 bytes. These file sizes exclude cache effects. I could not measure transfer times.
DayScene.ts:119–138,246–248 loads common art and today's non-face scenes before Home. Most guest story faces wait. StoryView.ts:378–383 swaps scenes and looks ahead. Thirty garden images totalling 421,654 bytes wait for the garden loader. On supported production HTTP(S), page.ts:77–86 asks sw.js:83–103 to cache the whole version serially once Home appears, even without a tap. That background work can overlap play.

## Twelve changes, ranked by player benefit for the work
S means one local change, M several connected changes, L new work across systems. Save risk refers to an existing player's progress. Put new timings in tuning.ts. Keep every flourish interruptible.

1. **Sell the part when its story happens.** S, low save risk. Normal bought Soba on 2, Sumi on 4 and Kiku on 12. Give every PARTS entry a from value equal to its first required day minus one, as Pon already has. Honour owned parts. When waiting, preview the next part and day instead of “The road goes on soon.” In content.ts:1133, DayRun.ts:1814–1816 and DayEndView.ts:475–491. Verify Soba first works on 4 and Kiku on 23, old owners keep both and all profiles advance without replay.
2. **Make the two rings tell the truth.** S, low. Green earns zero “Fine foam” credit. Count stage 2 and above for that seal and leave silky goals at stage 3. In the first recipe show a green cup and a gold cup. Give gold a single crescent gliding over the foam instead of the same sparkle count as perfect water. In DayRun.ts:1082, content.ts:1265, BowlView.ts:389 and EffectsView.ts:58–66. Keep recorded evenings intact. Five green cups on day 1 should show 2/2 fine, 0/1 silky and two stars. Test whether four of five new players can deliberately make either.
3. **Protect the unfinished drawing.** S, none. The dim paw and a free tray can discard a quarter-full design. In DayRun.ts:720–722,729,814 reject sending or parking the current bowl while mix exists. Wiggle the active tool once, allow delivery from an occupied tray and keep explicit undo. Mirror KitchenView.ts:340. Test all nine mixes with a matching plain order, then reload halfway through piping. The points and target should survive.
4. **Let the twins teach the trays on day 2.** S, low. Kuri and Goma are two ordinary slips then (guests.ts:43–48). Activate twins on 2 and move the existing hand cue to the spare tray when the first twin has tea ready and the other is on the way. Point back to the full tray when both sit. Keep either serving order and a friendly solo sip. In guests.ts, HandHint.ts:118–126, DayRun.ts:1214. Watch five first runs. Aim for three voluntary parks and releases before the grill. Preserve in-progress habits.
5. **Spread the house and lessons across the quiet evenings.** M, low. Normal bought all Pon lessons at 48 and the entire foot bath at 50. Offer the seven house pieces on 39, 40, 42, 44, 46, 49, 50. Offer Pon lessons on 48/49/50, tubs on 50/52/54 and game lessons on 55/56/56. Keep prices, story order, reserves and owned pieces. Show the next date. In garden.ts, tuning.ts:250, content.ts, pageLayout.ts:73, eveningLayout.ts:138, GardenView.ts and DayRun.ts:897–915. Verify no forced replay and at most two consecutive evenings without a purchase.
6. **Give speech a clear lane.** S, none. Kiku hides Kuri on both party shots. Clamp bubbles before menderPlace and move the pointer toward the speaker, delaying a line if the rush ribbon is there. In TalkView.ts:104–112, KitchenView.ts:132 and layout.ts:291. Run the longest guest lines at each seat with Kiku, five tables and both sizes. Require every letter clear of helpers, coins and slips.
7. **Save the cold paws reveal for Yone.** S, none. Hana solves it twice. Replace story.ts:487 with “He never would wear his mittens.” Let day 53 answer why. On 41 change line 311 to “The paw prints are for the crowd. The judges taste one bowl.” On 55 make Haru and Natsu offer to help for a day, so 56 is the decision to stay (content.ts:1096, story.ts:818–819). Read 14/53 and 41/55/56 with the game screens. Listeners should identify one discovery and one invitation to travel.
8. **Let me arrange a double delivery.** M, low. Normal missed all five pair goals. Chasen waits 0.9 seconds, and the second window bypasses him (Waiter.ts:74–83, DayRun.ts:1108,1123). On pair days, light a two-cup outline when a parked drink and the bowl match two open orders. Tap the outline to send both together. Keep ordinary taps, no expiry. Add one picture in content.ts and RecipeView.ts. Use KitchenView.ts, DayScene.ts and DayRun.ts. Reuse the existing rail and saves. Verify two distinct recipients, no double pay on resume and success on day 11 without rapid tapping.
9. **Use the last sip as the start of the evening.** M, none. Normal spent 508 seconds after the last dispatch across the trip. Keep eating and walking speeds. As the last order lands, let Chasen set down his tray, turn to the departing cat and bow. Bring up the existing seals over cleared tables as each result becomes final, carrying them into the shop without stamping twice. In WaiterView.ts:77, PartyView.ts:136, DayEndView.ts:316 and DayRun.ts:1631. Check encore, delayed sweets and story evenings. No false close, covered coins or extra taps. Ask players when they first knew the day was over.
10. **Make a third heart look like recognition.** M, none. Kasa became a friend on 3, but PartyView.ts:138 ignores the heart count. On the third, fold the heart into a tiny book portrait. On later visits let Kasa settle with a slow blink, Postie check his satchel, Mochi stop halfway through a nod. Vary the shared sip timing by habit. In guests.ts, TerraceView.ts:492,1023, PartyView.ts and BookView.ts. Use existing friends, keep paws close. With words hidden, test whether players recognise three guests by movement and know who just became a friend.
11. **Load the opening cast first.** M, none. A group of 114 later character keys alone costs 3,165,134 bytes. Split by first use, starting with guests from Yuki onward plus Pon and the inn cast. Defer hidden page sprites and crew until textures exist. Fetch the next cast with scenes, load the selected day before a map jump, retain complete offline caching. In pictures.ts:20–48, DayScene.ts:119–138, StoryView.ts:378, BookView.ts and KitchenView.ts. Aim below 5.6 MB of fresh blocking art. Verify cold Start, day 56 restore, direct replay and offline restart after caching.
12. **Serve the player's actual picture.** L, medium. All three runs made 40 chestnut bowls each. The drawing ends at the rim. Pass a bounded copy of the existing cream points with the tray and parcel. At pickup keep its silhouette on a tiny top view, lower it onto the table, let the guest look down before the existing sip. In Session.ts:247,340, DayRun.ts:1058,1104, types.ts, save.ts, KitchenView.ts:368, WaiterView.ts:129 and TerraceView.ts:809. Default older parcels to stock art. Trace two different shapes, park one, reload in transit and verify they reach the right cats without another tap.

I simulated 1 and 5 together in memory by changing the part dates and filtering purchases by the proposed dates. All three finished. The normal run skipped buying only on 38, 41 and 45, ended with 2,261 and still wanted the last game lesson. Quick still banked 12,889 on day 48. The change spreads choices and leaves room for a later chapter. Whether people will visit the garden still needs a playtest.
Two small staging notes for the art pass. Let a fitted tool settle in its actual slot before the next price replaces it. The present card and truck already bounce (DayEndView.ts:216–221,398–409). On arrival let the curtain lift over a clear landmark before the existing day banner, within the first walk. On 55 let a strip of window light leave the snow and crawl back across it. StoryView.ts:559 and scenes.ts:143–144 animate the listeners, while the train's reversal is carried by text.

## Bugs and how to reproduce
- **Proven, unfinished mix lost.** On 52 with trained Soba and level-two Sumi, wait for Yone, Haru and Natsu. At green, tap chestnuts twice, then the dim paw. I logged 25% progress, 30 dabs, then usucha to Natsu and no drawing. Repeat with a blank tray and it stores usucha. DayRun.ts:720–722,745–753,826–827 and Session.ts:477–483. KitchenView.ts:340 visibly says unavailable.
- **Proven, completed drawing replaced.** Finish a spiral and send. Compare the large bowl with the travelling bowl in v56s-568-play2. The parcel contains only id, item, paws and table (DayRun.ts:1104). KitchenView.ts:368, WaiterView.ts:129 and TerraceView.ts:809 use the standard picture. This misses the explicit promise in docs/nagano.md.
- **Proven, wrong foam label or rule.** Stop at 55% for five day 1 drinks. I got 0/2 “Fine foam.” Stage 2 begins at 0.50 and pays two paws, but only three paws count here (tuning.ts:72, foam.ts:29–37, DayRun.ts:1082, DayEndView.ts:380).
- **Proven, crew work before joining.** Earn 120 on 1, buy tyres and grill. Earn 228 on 2, hire Soba. On 3 the sifter is already gone while the evening says he watched all day and wants to help. Repeat part-first purchases to get Kiku on 12 before meeting her on 19. content.ts:91,1136,1148,1243, DayRun.ts:1369,1813–1816, story.ts:517.
- **Proven, speech hidden.** On day 56 watch the far-right twin's “I order for both.” during the party. Both party1 frames cut it off behind Kiku. TalkView.ts:52,109–112 uses depth 23.5, KitchenView.ts:132 uses 24.4 (View.ts:18–20).
- **Proven, story and play disagree.** Read the final instructions on 41 then watch the score and evening goal. “Forget the paw prints” leads into 30 required for the goal (story.ts:311, content.ts:799, HudView.ts:220–226). On 55 buy the couple, see them working on 56, then invite them aboard in the ending (content.ts:1099, DayRun.ts:1439, story.ts:818–819). Compare 14 and 53 for the repeated discovery above.
- **Proven, misleading helper wish.** On day 45 with Soba level 3 and Sumi level 2, wait 18 seconds without touching the bowl. Tap only Send. Kaede gave a heart for “Your own paws, no helpers” on plain tea. Session.ts:366–399 never marks automatic sifting, water or whisking on the bowl. DayRun.ts:1206 checks only that flag. Keep the generosity and change guests.ts:115 to “Add my flavour yourself” for flavoured orders.

## What I could verify
The production build and npm run check passed, including typechecking and 1,458 tests across 34 files. I inspected all 68 supplied frames, traced the views and sound code and tested the logic headlessly. No device frame times, audible mix, touch accuracy, real reading times or player retention were measured. Git status and system Python were blocked by the Xcode licence. I used Node with the local Vite build API and macOS image previews. No commit or push.

## Protect
The red bag packed for three days, the two bowls, Hana's own red heart and the wet slippers. The unhurried walks, no walkouts, first-recipe patience, free recovery, permanent foam, forgiving taps, gold as pride, garden reserve, mid-day saves, mute, Skip and one-tap replay. Keep the pastel breathing room. No more permanent badges or clocks.

## Daily ledger
Each cell reads **minutes · bowls · idle%/order-gap% · repeated finishes · guest paw prints/stars · earned · wallet · shop · garden**. Gaps include idle. Paws sum guestDone, stars are evening seals. Shop sums the unbought next prices available to view across all tabs after spending. Garden includes the open house. Both exclude future locks. Zero can mean the next shipment is still locked.

Day | Slow | Normal | Quick
---|---|---|---
1 | 1.13 5 13/33 4 10/1 104 4 365 0 | 0.93 5 16/49 4 15/3 120 5 230 0 | 0.87 5 17/54 4 15/3 120 5 230 0
2 | 1.48 7 11/37 6 14/2 189 18 535 0 | 1.17 7 13/55 6 21/3 228 3 400 0 | 1.16 7 13/59 6 21/3 231 6 400 0
3 | 1.59 7 10/41 6 14/2 217 35 1060 0 | 1.42 7 11/50 6 21/3 276 34 915 0 | 1.32 7 12/54 6 21/3 278 39 915 0
4 | 1.81 8 8/34 2 16/2 290 5 1760 0 | 1.58 8 8/48 2 24/3 369 3 1355 0 | 1.48 8 9/54 2 24/3 373 12 1355 0
5 | 1.84 9 8/37 2 16/2 344 9 2470 0 | 1.91 9 8/29 2 24/3 371 49 2130 0 | 1.83 9 9/30 2 24/3 371 58 2130 0
6 | 2.06 10 7/28 1 18/2 485 104 2650 0 | 1.97 10 7/32 1 27/3 441 50 2720 0 | 1.85 10 8/36 1 27/3 441 59 2720 0
7 | 2.39 9 8/21 3 16/2 245 9 3150 3690 | 1.91 9 9/28 3 24/3 403 43 3170 3690 | 1.73 9 10/35 3 24/3 403 52 3170 3690
8 | 2.64 11 6/18 3 20/2 380 29 3510 3630 | 2.17 11 7/23 2 30/3 472 25 3730 3630 | 1.98 11 8/25 3 30/3 501 13 3900 3690
9 | 2.77 12 5/17 2 20/2 479 78 3880 3630 | 2.29 12 6/22 2 30/2 547 12 4130 3550 | 2.14 12 7/25 2 30/3 633 46 4600 3690
10 | 2.81 12 5/15 2 22/1 413 11 4530 3630 | 2.38 12 6/19 1 33/3 633 85 4730 3550 | 2.15 12 7/23 1 33/3 636 52 5230 3630
11 | 2.76 12 5/14 1 22/1 509 70 4560 3630 | 2.30 12 7/16 1 33/2 646 11 5010 3550 | 2.11 12 7/18 1 33/2 661 23 5120 3550
12 | 3.20 13 5/13 2 24/2 599 79 4510 3630 | 2.54 13 6/16 2 36/3 699 40 5830 3550 | 2.29 13 7/18 2 36/3 699 32 6160 3550
13 | 2.65 12 6/15 3 22/2 524 23 5350 3550 | 2.17 12 7/19 3 33/3 652 92 5790 3550 | 2.02 12 7/22 3 33/3 704 26 6120 3440
14 | 2.64 12 5/15 3 22/1 566 29 6160 3550 | 2.14 12 7/21 3 33/3 716 98 6100 3550 | 2.03 12 7/22 3 33/3 704 20 6310 3440
15 | 2.96 12 5/16 4 22/2 558 77 7070 3550 | 2.33 12 6/20 4 33/3 726 24 6530 3440 | 2.07 12 7/22 4 33/3 727 57 6800 3440
16 | 2.56 12 6/19 3 22/2 549 26 7030 3550 | 2.27 12 7/22 3 33/3 780 44 6490 3440 | 1.89 12 8/33 3 33/3 777 74 6760 3440
17 | 3.01 13 5/24 4 24/2 586 52 7010 3550 | 2.36 13 6/21 4 36/3 836 10 6800 3440 | 1.92 13 8/31 4 36/3 918 62 7230 3440
18 | 2.86 12 5/13 4 22/2 553 65 7230 3550 | 2.14 12 7/20 4 33/3 856 106 6040 3440 | 1.77 12 8/24 4 33/3 939 21 6870 3440
19 | 2.67 12 6/18 2 22/1 655 40 8030 3550 | 2.11 12 7/24 2 33/3 818 34 7270 3440 | 1.79 12 8/34 2 33/3 807 128 7450 3440
20 | 2.88 12 5/13 0 22/2 657 97 8600 3440 | 2.17 12 7/18 0 33/3 838 122 7580 3440 | 1.81 12 8/24 0 33/3 838 56 7320 3300
21 | 2.32 10 6/17 0 20/2 609 46 8080 3300 | 1.66 10 9/33 0 30/3 752 74 7960 3440 | 1.48 10 10/46 0 30/3 788 24 8280 3300
22 | 2.84 13 5/13 0 24/2 774 60 8040 3300 | 2.12 13 7/18 0 36/3 1008 102 8840 3300 | 1.74 13 9/26 0 36/3 1011 155 9200 3300
23 | 2.65 12 6/18 1 22/2 855 15 8080 3120 | 1.94 12 8/24 1 33/3 920 22 9920 3300 | 1.66 12 9/35 1 33/3 934 49 10260 3300
24 | 2.85 13 5/13 0 24/1 811 66 7580 3120 | 2.34 15 6/20 0 42/2 1143 125 11040 3300 | 2.00 15 7/27 0 42/2 1190 139 10620 3300
25 | 2.82 13 5/14 0 24/1 849 115 8520 3120 | 2.29 15 7/17 1 42/3 1134 9 11020 2890 | 1.92 15 8/20 1 42/3 1306 125 11100 3300
26 | 2.80 13 5/14 2 24/2 774 49 9400 3120 | 2.48 15 6/26 2 42/3 1223 52 11100 2610 | 2.11 15 8/31 2 42/3 1369 44 10820 2890
27 | 2.70 13 6/14 1 24/1 912 71 9940 2890 | 2.31 15 6/20 2 42/3 1361 33 10820 2270 | 1.98 15 8/24 2 42/3 1453 97 11600 2610
28 | 3.01 14 5/13 0 26/1 966 57 10820 2610 | 2.62 16 6/19 2 45/2 1561 54 11600 1850 | 2.10 16 7/26 2 45/2 1705 82 11810 2610
29 | 3.23 15 5/18 0 28/2 1018 235 10620 2610 | 2.41 15 6/28 0 42/3 1494 428 12410 1850 | 2.08 15 7/36 0 42/3 1605 107 10570 2270
30 | 3.03 14 5/10 3 28/2 1032 87 11580 2270 | 2.19 14 7/21 2 42/3 1479 67 10570 1850 | 1.86 14 8/29 1 42/3 1398 225 9290 2270
31 | 3.04 15 5/17 2 28/2 1087 174 11340 2270 | 2.30 15 6/22 2 42/3 1399 186 9290 1850 | 1.98 15 7/31 2 42/3 1415 320 7970 2270
32 | 2.89 15 6/15 1 30/1 1194 288 11210 2270 | 2.24 15 7/19 1 45/2 1482 348 7970 1850 | 1.93 15 8/23 1 45/2 1516 376 6510 2270
33 | 3.15 15 5/16 2 28/2 1228 396 11990 2270 | 2.39 15 6/21 2 42/3 1564 452 6510 1850 | 1.96 15 7/26 2 42/3 1661 337 4810 2270
34 | 3.15 15 5/13 1 30/1 1296 112 11810 1850 | 2.36 15 7/18 1 45/3 1527 279 4810 1850 | 2.14 17 7/18 1 51/3 1790 227 6310 2270
35 | 3.57 17 5/11 3 32/2 1467 339 10570 1850 | 2.84 19 5/13 5 54/3 2125 4 6310 1350 | 2.31 19 7/17 5 54/3 2263 140 4380 1850
36 | 3.71 19 4/17 1 30/2 1467 26 9290 1350 | 3.18 22 5/20 0 51/3 2102 176 4380 1350 | 2.75 22 6/23 0 51/3 2169 229 3400 750
37 | 3.79 20 4/23 3 32/2 1281 67 8650 750 | 2.98 22 5/19 4 54/3 1938 534 3400 750 | 2.56 22 6/25 5 54/3 2169 698 1700 750
38 | 3.86 19 4/16 3 32/2 1399 86 7270 750 | 2.96 21 6/23 4 54/3 1992 76 1700 0 | 2.51 21 7/32 3 54/3 2103 351 0 0
39 | 3.85 20 4/16 4 32/2 1418 744 6510 750 | 2.98 22 5/21 3 54/3 2112 488 0 0 | 2.60 22 6/24 3 54/3 2216 2567 0 0
40 | 3.47 19 4/11 2 32/1 1295 339 4810 750 | 2.80 22 5/11 3 54/3 2053 2541 0 0 | 2.33 22 6/12 5 54/3 2033 4600 0 0
41 | 4.29 23 4/14 2 38/2 1804 243 6310 750 | 3.11 23 5/20 3 57/3 2220 4761 0 0 | 2.68 23 6/23 3 57/3 2298 6898 0 0
42 | 4.30 23 4/15 2 38/1 1761 74 4380 750 | 3.04 23 5/18 4 57/3 2370 7131 0 0 | 2.54 23 6/24 4 57/3 2249 9147 0 0
43 | 3.70 20 4/11 0 36/2 1787 131 3400 0 | 2.66 20 6/15 0 54/3 2023 9154 0 0 | 2.23 20 7/18 0 54/3 2097 11244 0 0
44 | 3.06 20 5/13 4 36/2 1820 251 1700 0 | 2.61 20 5/14 5 54/3 1997 11151 0 0 | 2.24 20 6/20 5 54/3 2003 13247 0 0
45 | 2.61 18 6/15 2 36/2 1624 175 0 0 | 2.45 18 6/18 2 54/3 1785 12936 0 0 | 2.04 18 7/22 2 54/3 1884 15131 0 0
46 | 3.40 21 4/14 2 36/1 1805 1980 0 0 | 2.80 21 5/17 2 54/3 2135 15071 0 0 | 2.38 21 6/21 1 54/3 1959 17090 0 0
47 | 3.27 19 5/13 3 36/2 1908 2388 0 0 | 2.87 19 5/14 3 54/3 1867 15438 0 0 | 2.28 19 7/19 2 54/3 1976 17566 0 0
48 | 3.47 19 4/21 2 36/1 1560 1948 2200 0 | 2.73 19 5/19 3 54/3 1884 13122 0 0 | 2.27 19 6/27 4 54/3 1914 15280 0 0
49 | 3.23 20 5/12 6 38/2 1933 1681 0 0 | 2.97 20 5/15 5 57/3 1889 15011 0 0 | 2.32 20 6/20 4 57/3 2084 17364 0 0
50 | 2.80 19 5/15 3 36/2 1678 439 0 22900 | 2.64 19 6/19 4 54/3 1814 3705 0 12700 | 2.21 19 7/22 2 54/3 1875 919 0 7500
51 | 2.81 19 5/15 5 36/1 1773 12 0 20700 | 2.57 19 6/16 4 54/3 1918 423 0 7500 | 2.18 19 7/20 5 54/3 1877 2796 0 7500
52 | 2.89 19 6/13 5 36/2 1830 42 0 18900 | 2.57 19 6/16 4 54/3 1802 2225 0 7500 | 2.20 19 8/20 5 54/3 1935 4731 0 7500
53 | 2.54 18 6/16 2 36/2 1692 1734 0 18900 | 2.57 18 6/23 3 54/3 1743 3968 0 7500 | 2.06 18 7/20 2 54/3 1731 6462 0 7500
54 | 3.07 19 5/16 0 34/1 1753 2587 0 18900 | 2.69 19 6/20 1 51/3 1889 4957 0 7500 | 2.25 19 6/26 0 51/3 1920 7482 0 7500
55 | 2.75 19 6/14 3 38/2 1756 1463 2300 18900 | 2.69 19 6/15 4 57/3 1887 1664 0 7500 | 2.19 19 7/19 4 57/3 1977 4279 0 7500
56 | 3.26 22 5/16 4 40/2 2105 1268 0 18900 | 3.22 22 5/21 4 60/3 2279 3943 0 7500 | 2.66 22 6/27 4 60/3 2330 6609 0 7500

## When each purchase was possible

Each step reads first affordable / actually bought. One number means both happened that evening. A dash means never through 56. Read levels left to right. These are alternatives before spending the same coins elsewhere, checked again after each purchase. Later levels require the previous one. Garden names have a g. prefix.

Item or levels | Slow | Normal | Quick
---|---|---|---
tyres, grill, soba, cake, icebox | 1 · 2 · 2 · 3 · 4 | 1 · 1 · 2 · 2 · 3 | 1 · 1 · 2 · 2 · 3
soda, sumi, yoke, iron, longTruck | 5 · 6 · 6 · 7 · 8 | 4 · 4 · 5 · 6 · 7 | 4 · 4 · 5 · 6 · 7
stove, berry, teaJar, honey, kiku | 9 · 10 · 11 · 12 · 13 | 8 · 9 · 10 · 11 · 12 | 8 · 9 · 10 · 11 · 12
drum, ube, sugar, sail, mill | 16 · 17 · 18 · 22 · 23 | 13 · 14 · 15 · 16 · 17 | 13 · 14 · 15 · 16 · 17
lemons, pon, chestnuts, lamps, couple | 24 · 47 · 47 · 54 · 55 | 18 · 47 · 47 · 54 · 55 | 18 · 47 · 47 · 54 · 55
g.stones, g.cushion, g.tea | 7/8 · 7/13 · 7/20 | 7/8 · 7/9 · 7/15 | 7/10 · 7/11 · 7/13
g.chime, g.lantern, g.fountain | 7/21 · 7/23 · 7/27 | 7/22 · 7/25 · 7/25 | 7/20 · 7/26 · 7/26
g.bench, g.swing, g.pond | 7/28 · 7/30 · 9/34 | 7/26 · 7/27 · 7/28 | 7/27 · 7/29 · 7/35
g.maple, g.bath, g.lights | 9/36 · 12/37 · 22/43 | 8/35 · 10/37 · 14/38 | 8/36 · 9/36 · 16/38
g.porch, g.noren, g.eaves | 50/51 · 50/51 · 50/52 | 50 · 50 · 50 | 50 · 50 · 50
g.counter, g.hearth, g.cherry, g.sign | 50/– · 55/– · – · – | 50 · 50 · 50/51 · 50/– | 50 · 50 · 50 · 50/–
whisk | 1 2/7 8/25 26/32 33/41 42/44 | 1/3 4/7 8/21 22/28 28/35 36/38 | 1/3 4/7 8/21 22/27 28/34 35/37
bowls | 1 2/10 11/26 27/33 33/41 42/45 | 1/3 4/9 10/22 23/28 29/35 36/39 | 1/3 4/8 9/22 22/27 28/34 35/38
cushions | 1/3 4/19 20/35 | 1/4 5/19 20/30 | 1/4 5/18 19/29
shoes | 1/3 4/12 13/26 27/33 34/42 | 1/3 4/10 11/22 23/29 29/36 | 1/3 4/9 10/22 23/28 28/35
kettle | 2/4 5/15 19/36 | 2/5 6/19 19/31 | 2/5 6/17 18/30
lights | 2/5 6/20 21/37 | 2/6 7/20 21/32 | 2/6 7/20 20/31
sieve | 3/4 5/21 | 3/5 6/20 | 3/5 6/20
grillUp | 3/4 5/14 14/20 20/29 29/36 | 3/6 6/12 12/20 20/24 25/31 | 3/6 6/11 12/19 20/24 25/30
dangoTaste | 3/13 14/29 | 3/11 12/25 | 3/9 10/24
flowers | 4/5 6/19 20/32 | 4/6 7/19 20/27 | 4/6 7/19 20/26
kitty | 4/15 15/28 29/38 | 4/15 16/24 25/33 | 4/14 15/23 24/32
cakeUp | 5/9 10/26 26/34 | 5/8 9/22 22/30 | 5/8 9/21 22/28
cakeTaste | 5/14 15/31 | 5/14 15/26 | 5/12 13/25
sobaSkill | 5/14 15/30 30/40 | 5/12 13/25 26/34 | 5/12 13/25 25/33
chime | 6/13 14/27 28/38 | 6/11 12/23 23/32 | 6/10 11/22 23/31
trays | 7/21 | 7/21 | 7/20
tables | 8/28 29/40 | 8/23 24/34 | 8/23 24/33
sumiSkill | 9/15 16/30 31/43 | 9/17 18/26 27/37 | 9/15 16/25 26/36
ironUp | 10/14 14/19 20/27 28/31 32/39 | 10/12 13/19 20/23 24/27 27/33 | 10/12 12/19 19/23 23/26 26/32
taiyakiTaste | 10/25 25/35 | 10/21 22/30 | 10/21 22/29
kikuSkill | 24/25 26/34 34/42 | 24 24/29 30/36 | 24 24/28 29/35
ponSkill | 48 48 49 | 48 48 48 | 48 48 48
footbath | 50 50 50 | 50 50 50 | 50 50 50
gameSkill | 55 55 56 | 55 55 55 | 55 55 55
