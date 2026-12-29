# Matcha Whiskers 0.8.4 · Why the new whisk feels like the old one
**The whisk gets faster, but the player’s hand gets the same response.** On plain tea, changing stroke speed by ±15% moves both ring times more than any single upgrade does. Golden and Shade both need six turns to green. Give each whisk its own wake, sound and first turn. Keep the finger in charge.
On day 2 the Bamboo whisk actually took 0.12 seconds longer to gold on average. Whisking during the party fell from 14.67 to 8.10 seconds. Party foam ×1.6 and Yuzu’s hum ×1.3 can hide a roughly 10% step (D:1034). Neither is a reason to rush the player.

## One seated guest, plain tea, no helpers or party
At 60 Hz the normal robot sweeps half a bowl four times a second. Times run from touch to green (50%) and gold (88%). Strokes count detected turns through the frame that fills each ring. Noise is the previous whisk’s absolute difference at 3.4 and 4.6 strokes/s. Each pair below reads green / gold.

|Whisk|Seconds now|Turns now|Seconds saved|Noise, s|Felt by time?|Proposed power|New seconds|New turns|First turn, drawn in foam|
|---|---|---|---|---|---|---|---|---|---|
|Basic|2.62 / 4.43|10 / 17|—|—|—|1|2.62 / 4.43|10 / 17|Existing ripple|
|Bamboo|2.40 / 4.05|9 / 15|.217 / .383|.250 / .417|No|1.13|2.35 / 3.95|9 / 15|Two ripples open together|
|Fine|2.22 / 3.73|8 / 14|.183 / .317|.233 / .383|No|1.22|2.18 / 3.68|8 / 14|Five tiny bubbles fan out|
|Smoked|2.05 / 3.42|7 / 13|.167 / .317|.233 / .350|No|1.33|2.03 / 3.40|7 / 13|One springy curl doubles back|
|Master’s|1.88 / 3.13|7 / 12|.167 / .283|.217 / .333|No|1.46|1.87 / 3.12|7 / 12|Two arcs meet at the tip|
|Golden|1.73 / 2.87|6 / 11|.150 / .267|.200 / .317|No|1.62|1.70 / 2.83|6 / 11|Three cream glints cross the wake|
|Shade|1.60 / 2.63|6 / 10|.133 / .233|.200 / .283|No|1.85|1.52 / 2.50|5 / 9|Two strokes of foam form a leaf|
With the new tuning only Bamboo clears both spreads (.267/.483s saved against .250/.417s). Shade clears gold alone. The middle four still need the visual difference. Plain sift-to-send today takes 7.93, 7.55, 7.22, 6.88, 6.60, 6.32 and 6.08 seconds.

## What the next service actually changes
I copied tests/robot.ts and helpers.ts unchanged. I used the shopping rule in tests/pays-off.test.ts:12–69. Buy tomorrow’s part first, then the cheapest affordable extras with ties in shelf order, then garden and house. These dates model one player who claims no tasks.
I changed just one level in copies of each evening save. [Purchase-day replays](../audit-work/replay.csv) and [next service](../audit-work/service.csv) give absolute times, turns (ng/ny), changes and speed spreads. [Raw runs](../audit-work/steps.csv) include both speeds. The final two game steps share evening 56 and require replay. Run `sh audit-work/go.sh` with Node 24 to reproduce.
The table shows **new minus previous** on the next service. **28 of 77** steps changed none of these measures. G and gold are mean seconds of hand whisking to each ring, counting zero for green already reached by Soba. Turns follow the same order. B runs from first sift event to bowl sent, including pauses and toppings. W runs from order to last delivery, counting refills separately. C is the day’s earnings before shopping.

**° means smaller than the old level’s ±15% speed spread on that day.** Zero means unchanged. Signed zero rounds to under .005. Felt tests the indicated measure against the listed spread. Yes requires a nonzero gain at least that large. For tables it flags extra waiting. A Yes on coins can still go unseen. A No leaves room for visible changes such as spare capacity.
Sources on the first row apply to each tool’s later steps. Under src, C means config/content.ts, T config/tuning.ts, D logic/DayRun.ts, S logic/Session.ts and G config/garden.ts. Cooking and patience use base values before helpers or weather. [All 121 purchases with full paths](../audit-work/purchases.csv).

|Buy→play|Shop offer · coins · promise|Actual change and source|G / gold s|Turns|B s|W s|C|Felt? Measure and noise|
|---|---|---|---|---|---|---|---|---|
|1→2|Bamboo whisk · 30 · Foams a little faster|power 1→1.1 (C:1188 T:358 D:1034 S:663)|+0.06° / +0.12°|+0.57° / +0.14°|+0.14°|+0.09°|+3|No G 0.21|
|4→5|Fine whisk · 110 · 80 thin tines, finer foam|power 1.1→1.2|−0.19° / −0.33°|−1.11 / −1.44°|−0.38|−0.5|0|No G 0.24|
|14→15|Smoked whisk · 280 · Strong and springy|power 1.2→1.32|−0.08° / −0.19°|0 / −0.92°|−0.23°|−0.95|+46°|No G 0.18|
|23→24|Master’s whisk · 560 · Carved by Master Take|power 1.32→1.45|−0.13 / −0.27|−1.07° / −1.4°|−0.31|−0.77|+58|Yes G 0.11|
|33→34|Golden whisk · 950 · The finest there is|power 1.45→1.6|−0.11° / −0.19°|−0.29° / −0.29°|−0.2°|−0.71°|0|No G 0.17|
|36→37|Shade whisk · 1700 · Light as a leaf|power 1.6→1.75|−0.12° / −0.21°|−0.27 / −1.14°|−0.12°|−0.35°|−50|No G 0.15|
|2→3|Copper kettle · 45 · Easier to pour just right|band / flow .045/1→.062/.78 (C:1193 T:360 S:489,638 T:32)|+0.01° / +0.01°|0 / +0.14°|−0.07°|−0.07°|+30|No B 0.5|
|8→9|Iron kettle · 210 · Slows down near the line|band / flow .062/.78→.082/.62|0|0|0|0|0|No B 0.27|
|27→28|Master’s kettle · 640 · The calmest water there is|band / flow .082/.62→.105/.5|0|0|0|0|0|No B 0.25|
|3→4|Steel sieve · 60 · Two shakes, not three|shakes 3→2 (C:1198 T:361 S:624 T:23)|−0.02° / −0.02°|−0.13° / 0|−0.49|−0.51|+4|Yes B 0.23|
|12→13|Silk sieve · 260 · One shake is enough|shakes 2→1|−0.05° / −0.07°|−0.25° / −0.33°|−0.49|−1|+36|Yes B 0.34|
|1→2|Cream bowl · 30 · Every drink pays 1 more|per drink 0→1 (C:1207 T:368 D:1123)|0|0|0|0|+10|Yes C 3|
|4→5|Wave bowl · 110 · Every drink pays 2 more|per drink 1→2|0|0|0|0|+14|Yes C 0|
|16→17|Leaf bowl · 280 · Every drink pays 3 more|per drink 2→3|0|0|0|0|+22|Yes C 3|
|23→24|Gold seam bowl · 560 · Every drink pays 5 more|per drink 3→5|0|0|0|0|+46°|No C 56|
|33→34|Moon bowl · 950 · Every drink pays 7 more|per drink 5→7|0|0|0|0|+60|Yes C 11|
|37→38|Shade bowl · 1700 · Every drink pays 9 more|per drink 7→9|0|0|0|0|+72|Yes C 22|
|13→14|Third tray 1 · 260 · Keep three drinks ready|places 2→3 (C:1204 T:362 D:1807)|0|0|0|0|0|No B 0.28|
|2→3|Quick paws 1 · 30 · Chasen walks 10% faster|pace 1→1.1 (C:1228 T:382 D:1022)|−0.00° / −0.00°|0|−0.01°|−0.09°|0|No W 0.47|
|5→6|Quick paws 2 · 110 · Chasen walks 20% faster|pace 1.1→1.2|0|0|−0.00°|−0.04°|0|No W 0.41|
|17→18|Quick paws 3 · 280 · Chasen walks 30% faster|pace 1.2→1.32|0|0|−0.00°|−0.04°|0|No W 0.83|
|24→25|Quick paws 4 · 560 · Chasen walks 45% faster|pace 1.32→1.45|0|0|0|−0.02°|0|No W 0.14|
|34→35|Quick paws 5 · 950 · Faster than his own tail|pace 1.45→1.6|0|0|−0.00°|−0.04°|0|No W 0.75|
|3→4|Dango grill 1 · 60 · Toasts a little faster|cook s 4→3.2 (C:1202 T:364 D:1370 T:311)|0|0|0|0|0|No B 0.37|
|6→7|Dango grill 2 · 130 · Two skewers at once|slots 1→2|0|0|0|0|0|No B 0.33|
|11→12|Dango grill 3 · 240 · Toasts faster again|cook s 3.2→2.67|0|0|0|0|0|No B 0.28|
|19→20|Dango grill 4 · 420 · Three skewers at once|slots 2→3|0|0|0|0|0|No B 0.28|
|28→29|Dango grill 5 · 640 · Dango stay golden longer|fresh s 9→14.4|0|0|0|0|0|No B 0.21|
|10→11|Taiyaki iron 1 · 140 · Bakes a little faster|cook s 4→3.2 (C:1205 T:365 D:1370 T:311)|0|0|0|0|0|No B 0.26|
|11→12|Taiyaki iron 2 · 230 · Two fish at once|slots 1→2|0|0|0|0|0|No B 0.28|
|18→19|Taiyaki iron 3 · 340 · Bakes faster again|cook s 3.2→2.67|0|0|0|0|0|No B 0.12|
|22→23|Taiyaki iron 4 · 520 · Three fish at once|slots 2→3|0|0|0|0|0|No B 0.15|
|30→31|Taiyaki iron 5 · 760 · Fish stay golden longer|fresh s 9→14.4|0|0|0|0|0|No B 0.19|
|5→6|Cake stand 1 · 110 · Four slices|slices / s 3/5→4/5 (C:1203 T:366 D:1336,1814 T:317)|0|0|0|0|0|No B 0.3|
|15→16|Cake stand 2 · 280 · Five, and bakes faster|slices / s 4/5→5/3|0|0|0|0|0|No B 0.14|
|25→26|Cake stand 3 · 600 · Six, and bakes in no time|slices / s 5/3→6/1.2|0|0|0|0|0|No B 0.2|
|5→6|Dango recipe 1 · 120 · Sweet soy glaze: pays 3 more|price 4→7 (C:1211 T:370 D:1595)|0|0|0|0|+24|Yes C 0|
|19→20|Dango recipe 2 · 420 · Three colours: pays 7 more|price 7→11|0|0|0|0|+28|Yes C 0|
|13→14|Taiyaki recipe 1 · 260 · Custard inside: pays 4 more|price 7→11 (C:1213 T:372 D:1595)|0|0|0|0|+24°|No C 40|
|26→27|Taiyaki recipe 2 · 620 · Cream and berries: pays 9 more|price 11→16|0|0|0|0|+20°|No C 36|
|7→8|Cake recipe 1 · 150 · With strawberries: pays 3 more|price 4→7 (C:1212 T:371 D:1595)|0|0|0|0|+6|Yes C 0|
|21→22|Cake recipe 2 · 480 · Three layers: pays 8 more|price 7→12|0|0|0|0|+40|Yes C 0|
|2→3|Cotton cushions · 40 · Guests wait a little longer|warm s 60→72 (C:1215 T:373 D:1575 T:195)|0|0|0|0|0|No W 0.49|
|10→11|Plump cushions · 220 · Guests wait even longer|warm s 72→84|0|0|0|0|0|No W 0.56|
|27→28|Royal cushions · 620 · Nobody wants to get up|warm s 84→102|0|0|0|0|0|No W 0.73|
|2→3|Paper lanterns 1 · 70 · Every guest pays 1 more|per bill 0→1 (C:1219 T:377 D:1602)|0|0|0|0|+11|Yes C 0|
|12→13|Paper lanterns 2 · 250 · Every guest pays 3 more|per bill 1→3|0|0|0|0|+38|Yes C 34|
|28→29|Paper lanterns 3 · 640 · Every guest pays 5 more|per bill 3→5|0|0|0|0|+54|Yes C 0|
|4→5|Flower pots 1 · 80 · Hearts bring 3 more coins|heart tip 3→6 (C:1220 T:379 D:1281)|0|0|0|0|+27|Yes C 0|
|11→12|Flower pots 2 · 230 · Hearts bring 6 more coins|heart tip 6→9|0|0|0|0|+42|Yes C 0|
|22→23|Flower pots 3 · 520 · Hearts bring 10 more coins|heart tip 9→13|0|0|0|0|+60°|No C 83|
|6→7|Wind chime 1 · 120 · More time for the next in a row|chain s 25→35 (C:1221 T:381 D:1165 T:304)|0|0|0|0|0|No W 0.44|
|17→18|Wind chime 2 · 320 · Even more time|chain s 35→45|0|0|0|0|0|No W 0.83|
|29→30|Wind chime 3 · 680 · All the time in the world|chain s 45→60|0|0|0|0|0|No W 0.7|
|18→19|One more table 1 · 340 · One table more every day|extra seats / guests 0/0→1/2 (C:1222 T:375 D:1797,1955)|−0.1° / −0.15°|−0.3° / −0.57°|−0.24°|+4.93|+106|Yes W 0.74|
|32→33|One more table 2 · 880 · Two tables more every day|extra seats / guests 1/2→2/4|+0.00° / +0.02°|−0.05° / +0.06°|−0.05°|+5.04|+429|Yes W 0.79|
|50→51|Wooden tub · 420 · Warm paws first: tea stays hot|grace s 0→4 (C:1224 T:397 D:1570)|+0.06° / +0.07°|+0.21° / +0.32°|−0.28°|−0.29°|+89|No W 2.38|
|52→53|Warm stones · 900 · Paws stay in a little longer|grace s 4→7|+0.08° / +0.02°|+0.33° / +0.06°|−0.59|+0.49°|+40°|No W 1.23|
|54→55|Little spa · 1600 · Nobody thinks of the time|grace s 7→11|+0.02° / +0.05°|+0.11° / +0.21°|+0.07°|−0.16°|+8°|No W 0.62|
|6→7|Teach Soba 1 · 140 · He sifts faster|s/shake, foam/s 1, 0→.65, 0 (C:1236 T:384 D:1414 T:406)|−0.01° / +0.06°|0 / +0.22°|−0.00°|−0.38|−4|No B 0.3|
|20→21|Teach Soba 2 · 420 · He whisks when you rest|s/shake, foam/s .65, 0→.55, .05|−0.09° / −0.11°|−0.25° / −0.33°|−0.05°|−0.47°|0|No B 0.39|
|31→32|Teach Soba 3 · 820 · He whisks faster|s/shake, foam/s .55, .05→.45, .10|−0.04° / −0.03°|−0.13° / −0.2°|0|−0.34°|0|No B 0.19|
|9→10|Teach Sumi 1 · 150 · She pours faster|flow .45→.8 (C:1238 T:385 D:1420,1431 T:420)|+0.03° / +0.11°|+0.17° / +0.42°|−0.82|−2.58|−33°|Yes B 0.62|
|20→21|Teach Sumi 2 · 420 · She pours just right|short .10→0|−0.09° / −0.1°|−0.25° / −0.42°|+0.17°|+0.56°|−70|No B 0.23|
|35→36|Teach Sumi 3 · 980 · She adds milk, ice and fruit|flow .8→.9, toppings 0→1|+0.07° / +0.12°|+0.27 / +0.5°|−0.08°|−0.45°|−6|No B 0.26|
|24→25|Teach Kiku 1 · 260 · Sweets are ready sooner|speed 1→1.2 (C:1237 T:399 D:1383,1401 T:408)|+0.11° / +0.18°|+0.47° / +0.73°|+0.2°|+0.57°|+104|No B 0.29|
|25→26|Teach Kiku 2 · 560 · She puts one on by herself|starts 0→1 after 2.4s|0|0|0|0|0|No B 0.2|
|34→35|Teach Kiku 3 · 980 · Fresh for twice as long|fresh ×1.5→2, speed 1.2→1.3|0|0|+0.00°|+0.04°|0|No B 0.34|
|7→8|Kitten helper 1 · 150 · Collects the coins|trip s off→3.4 (C:1235 T:401 D:1526,1853 T:430)|0 / +0.02°|0 / +0.09°|−0.08°|−0.24°|−3|No W 0.58|
|18→19|Kitten helper 2 · 360 · Collects faster|trip s 3.4→2.1|0|0|0|0|0|No W 0.22|
|30→31|Kitten helper 3 · 700 · Is there at once|trip s 2.1→1.1|−0.02° / −0.01°|−0.07° / −0.07°|−0.09°|−0.31°|0|No W 0.65|
|48→49|Teach Pon 1 · 700 · He sets off sooner|gap/trip/heat/cutoff 18/3.4/.25/.94→14/2.6/.25/.95 (C:1229 T:398 D:1455 T:432)|−0.01° / −0.01°|−0.1° / −0.05°|+0.11°|−1.17|+105|Yes W 0.07|
|49→50|Teach Pon 2 · 1300 · He never spills a drop|gap/trip/heat/cutoff 14/2.6/.25/.95→14/2.6/.4/.96|0|0|0|0|0|No W 1.34|
|50→51|Teach Pon 3 · 2200 · He sees who is thirsty|gap/trip/heat/cutoff 14/2.6/.4/.96→9/2.2/.4/.97|+0.06° / +0.06°|+0.21° / +0.32°|−0.24|+0.23°|−20°|No W 1.19|
|55→56|A bit less boring · 760 · One round takes longer|round s 9→13 (C:1231 T:395 D:1486,1507 T:434)|0|0|0|0|0|No W 0.63|
|56→56|Almost exciting · 1400 · The next round comes sooner|gap s 26→17|0|0|0|0|0|No W 0.63|
|56→56|Not boring at all · 2300 · Whoever plays pays 5 more|per player 0→5|0|0|0|0|0|No C 141|

## What the truck and home purchases buy
All 25 truck parts go from absent to fitted once. They gate the listed day (D:451,1915). Playing that plan without its part is unavailable. For ingredients, 0→1 means a station becomes available on plans that list it, even if later menus rotate it out (C:34–50,1246). Prices follow the names.
- Days 2–5 (C:1132–35). Tyres and awning 40 unfold tray 1→2 (D:1807). Chimney grill 75 opens dango 0→1 slot. Cake stand 130 opens 0→3 slices (D:1811–15). Hire Soba 100 on day 4 replaces the sifter button with one shake/s (D:1414). Milk comes from the plan.
- Days 6–9 (C:1136–39). Ice box 155 opens ice. Soda tap 190 brings Tokyo and floats. Hire Sumi 170 replaces the kettle button with .45× pouring to .60, after .8 or 3.5s. Day 8 sets tables 2→3 (C:155, D:1420,1805). Wooden yoke 220 lets Chasen carry 1→2 outside parties (D:1023).
- Days 10, 11, 13, 15 (C:1140–43). Taiyaki iron 230 opens 0→1 fish slot. Long truck 300 gives grill and iron a separate .5s window instead of a walk (D:1153,1811). Little stove 320 extends base warmth 60→78s (D:1575). Strawberry box 370 opens berries.
- Days 17, 18, 23, 26 (C:1144–47). Kyoto tea jar 450 opens roast and adds 0→2 per drink (D:1123). Honey pot 480 opens honey. Kiku 260 extends hot sweet freshness 9→13.5s (D:1370). Festival drum 600 extends parties 14→19.6s (D:1311).
- Days 27, 30, 33, 38, 44 (C:1148–52). Purple yams 560, brown sugar 540, stone mill 720 and lemons 760 open ube, sugar, sesame and lemon respectively. The blue sail 760 on day 33 adds 0→3 per bill (D:1602).
- Days 48, 52, 55, 56 (C:1153–56). Pon 680 brings water below .94 warmth, 18s gap, 3.4s trip, +.25 capped at 1 (D:1455). Chestnuts 820 open piping. Path lights 900 add 0→4 per bill. Haru and Natsu 720 leave the guest list, reach at least 3 hearts and pause cooling for two guests below .90 for up to 9s after 26s (D:997,1493,1569,1798).

Home pieces each add one picture, with zero service bonus. GardenView.ts:144,216,288,323 previews a faint shape, pops it into place and shows fireflies at 12/12. Cards name known admirers. The painted residents below need 3 hearts each (view/pageLayout.ts:78–90, T:219,256, D:978).
- G:24–29 in order. Stepping stones 60 Postie, sunny cushion 80 Mochi, tea bushes 110 Kasa, wind chime 140 Ohagi, stone lantern 180 Kabocha, bamboo fountain 230 Yuzu.
- G:30–35. Parasol bench 280 Anko, garden swing 340 Kuri and Goma together, koi pond 420 Kumo, red maple 500 Sakura, warm foot bath 600 Yuki, garden lights 750 Tako.
- House (G:54–60, T:258, GardenView.ts:254). Sunny porch 900 shows two tables, blue curtain 1300 sways, door lanterns 1800 glow, tea counter 2600 fills the front, old hearth 3600 smokes, cherry tree 5200 sheds petals, golden whisk sign 7500 crowns the roof. No extra service seats or whisk power.

## Where the feedback disappears
The evening opens on Truck. Only whisk, kettle, sieve, bowls, cushions, foot bath and game have named step pictures. Cards compare current and next at 20×26 and 22×34 page units. Others repeat one icon. Buying spends coins, saves, hops the card and sometimes the truck, rings the same three notes and immediately advertises the following step or Best! (D:989, game/DayScene.ts:193, view/DayEndView.ts:219,397,516–542, eveningLayout.ts:73–77, T:1046).
Next day the tools swap silently (DayScene.ts:273, ToolsView.ts:127, StationsView.ts:122). RecipeView.ts:142–159 shows the owned picture with the same instructions. No old performance survives. New drinks get lessons. The first bowl with a new whisk offers no comparison.

Across every step the tip tracks the finger to the same rim. Only lean lags .06s. Speed smooths over .12s and a turn needs .07 bowl widths. The same ripples, bubble drag, tint, green and gold arcs and occasional “swish” or “fwip” use the same rules at every level (S:655, ToolsView.ts:238, BowlView.ts:325,397,551, EffectsView.ts:61, T:38–60,919–977).
Sound follows speed and foam. Only gold plays the four-note foam cue. Optional pulses stay 5 ms on sift/turn, 12 on splash or near pour and 18 on stages. No level changes their character (audio/SoundPresenter.ts:69–84,362, VibrationPresenter.ts:16–21, T:1071).
No profile splashed. At .9 bowl widths and 11 strokes/s the current whisks splashed 22/20/19/17/15/14/13 times through the robot’s .90 target. The threshold stays 6.5 widths/s with .35s cooldown (S:677). Shorter exposure explains the drop.

Guests respond to the drink, warmth, timing and habits. They never mention a purchase. Hearts, sips, paw stamps, coin sounds, cooking bells and helper reactions follow events, with no step-specific sound, vibration or new gesture unless noted below (D:1228, TalkView.ts:100–112, PartyView.ts:133–145, SoundPresenter.ts:97–182).

## First use in 1.4 seconds
In DayEndView, echo the bought icon and actual old→new value beside the purse for .8s while the card stays live. For every line lacking steps, add named entries in C:1186 with composites of existing art, such as one/two/three skewers or the helper with a clock. Reuse that small mark on the working tool and counter. No new paintings.

On the first bowl, put a pale old mark beside the actual new one for .9s, then fade over .5s. Start at the relevant action. For anything off duty, show its change as a miniature beside its owner at first sift, without pretending a bonus fired. Group simultaneous buys by station. Show consecutive steps as ticks on one strip. Never cover a slip, intercept input, slow play or wait for a tap.
Queue bought levels before emitting upgraded (D:995–999). Save pending steps in Progress, migrate older saves to empty in game/save.ts:80, consume and save on first visible frame. Skip story, recipes and pause. Replays and reloads must respect seen levels. Keep comparison marks still for reduced motion and all sounds behind mute.

## Design in priority order
**Whisk first.** Put all proposed numbers in src/config/tuning.ts. Use power [1,1.13,1.22,1.33,1.46,1.62,1.85] at T:358. Pass level via DayRun’s boost to Session, StrokeTracker.ts:146 and foam.ts:4–26. At level L = 0…6 allow rhythm wobble .12 + .015L and splash only above 6.5 + .10L widths/s. Use that same limit for rate, splash strength and sound energy. Keep best speed from 1.6, idle .25, real touch and .50/.88 rings. No foam from a stationary hand.

For the first .9s run the old stroke calculation on the same samples and boosts, without events or rewards. Draw only its faint end tick inside the live green arc. Even on a party bowl the two tips separate by the work the player just did. Trigger the table’s flourish on the first reversal within the comparison, once. Keep the new wake on every bowl.
BowlView.ts:551–603 should drag bubbles within .45 + .04L bowl radii, scale small bubble radii by 1 − .04L and space ripples every .16 − .01L widths. Reuse the 12 ripples and 170 small bubbles. This widens the visible sweep only. ToolsView.ts:240 should ease lean over .060 − .005L seconds, never delay the tip.
Use DayScene.ts:273 to pass level to the views and sound. In SoundPresenter.ts:363 multiply the existing swish centre by 1 + .06L and its high cutoff by 1 − .045L at unchanged volume. Keep the stage cues and pulses. At .84 widths, 8 strokes/s, Shade gave 7→6 splashes in the simulation. Sound and appearance still need a phone test.
- **Kettle.** Held to full, the just-right window grows .20→.35→.58→.92s. Reaching the line takes 1.55→1.67→1.82→1.98s. Copper outlines the old band ends, Iron narrows the stream with actual flow inside ±.20, Master’s adds a visible ripple and a soft falling note on band entry. Keep the .70 line and let a held pour pass it every time (ToolsView.ts:158, BowlView.ts:418, S:489).
- Sumi uses her own speed. The robot made zero manual pours on days 9 and 28. Her .10 shortfall fits the last band, but she already aimed exactly by then (D:2025). Keep the expanded band visible and show a hand hint at the bowl. Touch takes over (S:123). Never snap, pause at the line or give Sumi a new action.
- **Sieve.** Soba is already hired for both purchases (C:1247). Today fewer shakes mean fewer puffs, taps and pulses, often all his. Show three powder dots shrinking to two for Steel, then one for Silk. Give each shake 9 then 18 pooled puffs instead of 6, matched to its actual powder share (EffectsView.ts:50, KitchenView.ts:148).
- **Bowls.** The mixing bowl and carried plain tea change. Flavoured cups keep their art (BowlView.ts:291, pictures.ts:108). On first send trace the new rim and show its total +1/2/3/5/7/9 with the bowl icon. Reuse PartyView.ts:362. Label base amounts before party doubling (D:1151,1602). Never award twice.
- **Trays.** The robot never parks. Let the second then third empty tray slide out by .2 of its width. Keep the current matching-cup nod and tap to release. Show a pale cup outline only while parking is possible (D:767, KitchenView.ts:240).
- **Shoes.** His path speeds up while his feet and dust still tick at .105s (Waiter.ts:110, WaiterView.ts:87,170). Advance walking frames at .105 divided by 1.10/1.20/1.32/1.45/1.60. On first carry leave one fading paw at the old pace. Correct 30% to 32% on step 3.
- **Grill and iron.** All ten steps left the measured bowl, wait and pay identical despite orders. Cooking overlaps whisking. KitchenView.ts:248 shows one grate or separate moulds, a timer and fading glow. Steps 1/3 add a pale old timer hand against 3.2/2.67s. Steps 2/4 reveal a second/third empty skewer groove or mould. Step 5 adds a 5.4s outer freshness arc. Apply Kiku’s factors to both clocks. Keep each start and send manual for the player.
- **Cake.** The painting stops at three and tiny dots count the rest (KitchenView.ts:295). Fan out 4/5/6 slice marks and bounce just the added one. Steps 2/3 show the old 5/3s refill tick against 3/1.2s. **Recipes** already swap finished art (pictures.ts:101). Pair each new sweet with its 3/7, 4/9 or 3/8 total bonus for dango, fish or cake respectively.
- **Cushions and bath.** Seats change art but only slow cooling (TerraceView.ts:281). Squash Cotton/Plump/Royal by 4/8/12% on sitting. Show the old steam line. Beside each new tub (AirView.ts:147) let a small steam curl last the real 4/7/11s grace. Guests still eat and leave as usual.
- **Lights, flowers, chime.** TerraceView.ts:313 already adds strings and pots and swings one chime further. Pulse the newest string on the first bill (+1/3/5), lift a petal from the new pot on a heart (+3/6/10). Give the chime 1/2/3 hanging beads. On first send show 35/45/60s with the old mark, then sway with flowLeft. Today only a successful chain gets the count and note.
- **Tables.** Unfold seat four then five on a three-seat plan, with two small guest silhouettes per new place. Disclose “two more visitors” on each card. The extra work adds about five seconds of waiting on both test days. Keep the slow arrivals.
- **Soba and Sumi.** Today they smile at sift or pour (KitchenView.ts:148,428). Give Soba a quicker double nod, then a single foam curl at rest, then two. Keep the 1s rest and green cap (S:394). For Sumi show the fuller stream, then her old .60 stop beside .70, then the next ingredient on her paw. She knows all tastes, waits 1.2 or 2.6s and respects hand-only orders (D:1431–48,1946).
- **Kiku and kitten.** Kiku reacts to cooking. Show a faster timer, then an empty-plate outline as she waits 2.4s, then two steam curls for doubled base freshness. Hiring the kitten replaces sneaking with collection. Keep the player’s .5s head start and preview the 3.4/2.1/1.1s trips with three/two/one paw marks (TerraceView.ts:334). Coins already count at guestDone (D:1617).
- **Pon and the pair.** Pon walks and brings water, with no spill rule (PonView.ts:80). Show the shorter route, then a fuller glass, then a glance toward the lowest warmth. Haru’s board changes only during play (GameView.ts:96). Zero rounds began in the three comparisons. Show the board at home position with a longer 13s arc, then a 17s return mark, then +5 per first player visit.
- **Other truck parts and home.** Use the existing recipe page for each new taste. For yoke/window, briefly outline the second cup or route. For stove/drum use the added warmth/time arc. For jar/sail/lamps use the same itemised coin cue. Keep the garden’s immediate preview and name which resident can actually appear.

## All 56 days before → after
[336 day records](../audit-work/days.csv) cover three fresh tours each way. Only power, wobble and splash threshold changed in memory. All other proposals are presentation. Robot settings below are strokes/s, pause seconds, foam target. Time excludes story and shopping. Wait averages the daily means.

|Robot|Mean day s|Wait s|Tour coins|Stars total|Three-star days|Gold days|Largest day changes, s|
|---|---|---|---|---|---|---|---|
|Slow 2/.85/.55|173.90→173.24|21.92→21.80|62,841→62,822|96→96|0→0|0→0|−4.52 to +5.97|
|Normal 4/.35/.90|139.57→138.43|15.68→15.46|76,859→76,860|164→164|52→52|47→47|−10.33 to +4.03|
|Quick 6/.13/.90|119.88→118.82|11.68→11.46|79,468→79,764|164→164|52→52|47→47|−3.10 to 0|
Every day kept its star count and gold status. Normal and quick still missed pair goals on 11, 24, 28 and 32. All advanced without replay. Normal bought the same things each evening. Only home dates shifted for slow and quick. An earlier curve delayed Sumi’s third lesson for the slow robot and lengthened day 41 by 50.27s.
Completion, silky quota and goal earn stars. Hearts turn three gold (D:1741–51,1832). Keep those rules. Fixed foam targets hide whether people stop earlier. This is a balance check on the same robots used for tuning. Human difficulty, audio, touch and visual recognition remain untested.

**Do first (S)** Show the bought tool and its gain beside the purse. **Next (M)** Try the whisk comparison, wake and sound, then kettle and sieve. **Later (L)** Extend the cues to the rest. On a muted phone hide the names and alternate adjacent tools. Check whether the player can point out the change on bowl one and still overshoot with every kettle.
