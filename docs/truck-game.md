# Matcha Whiskers • Grandmother’s truck

**Run a little courtyard from the window of a truck.** While your thumb is making tea, a skewer turns gold, a table opens and Chasen is halfway across the courtyard with your last bowl. You choose which job comes next.

[Home screen concept](../assets/concepts/truck/01-gameplay.png) · [Six truck silhouettes](../assets/concepts/truck/02-truck-path.png) · [Research and diagnosis](study-competitors.md) · [Art notes](art-prompts-truck-game.md)

This is a proposed replacement for the opening in [Chapter 1](chapter-1.md) and the [tour draft](world-tour.md). Five days per stop, one service per day. The tea house is still home. Grandmother left her truck parked on flat tyres outside it. Chasen sleeps on the dash. The first tap lifts the shutter. On the fifth evening the lantern reveals her route book and key. The neighbour cats carry the missing recipe pages.

## What the thumb does

1. **Seat.** Tap a free cushion on the sill. Its matching table welcomes the first cat in line. The first guest walks in alone. A tiny cup shape in line previews the order except in Paris. Once seated, the guest raises a paw and the full order appears automatically. Watching Chasen walk just to write it down would delay the first useful choice. A loop of steam above the slip shows how much tip remains.
2. **Make.** Tap the sieve once, hold the kettle to its line (about 1 second), then zigzag anywhere in the bowl. Aim for fine foam in 2 seconds and silky in 4. Foam stays put on lift. Going past the rim still works. Whisk after silky as long as you like.
3. **Choose the next customer.** Tap a waiting cat’s little portrait on the sill to aim the green paw button. Default to the oldest open drink. A ring joins portrait, cup and slip. Retarget at will until you add a finish. No long drag up the screen.
4. **Finish or send now.** Tap milk and draw a white curl, tap ice for iced latte. The slip shows the next ingredient in outline. The paw always serves during whisking, even at zero foam. It fills in any required finish with a plain pour. A handmade finish leaves your own mark on the cup and adds a lantern spark. Every delivery gets a smile.
5. **Hold a spare.** Tap a vacant lacquer tray to park a plain whisked base with its foam intact. Tap a full tray to bring it back, swapping with the bowl if occupied. Finish a manual pour before swapping. If a helper has already started a fresh bowl, the spare takes priority and the helper resumes on the next bowl. Only plain bases can park. Filled or unavailable spots nod toward the available action. Direct service always bypasses the shelf.
6. **Run the grill.** Tap to start dango. Four seconds later it turns gold. Tap again to plate for the selected skewer order, otherwise the oldest open skewer. It can arrive first. A skewer sent in its first three golden seconds earns a spark. Later it just keeps warm. With no order it waits safely on the grill. No burning or waste.
7. **Route Chasen.** The paw commits the cup, checks that part of the slip and frees the bowl immediately. Chasen carries one delivery at a time. Committed dishes line up on a separate rail in tap order. Show the next two as little linked pictures and a stack behind. Tap a queued cat’s portrait twice to bring its parcel to the front until pickup. Never redirect a dish already in his paws.
8. **Turn the table.** When all parts arrive, the cat eats for 3 seconds and bows out. Tap its coin dish to clear. The money is already safe. Leave the dish to slow arrivals or clear and seat the next cat now. All remaining tables clear themselves at close. No separate cash register.

**No dead ends.** With no seated drink order, the paw wraps one cup for the first cat in line. It gets a plain finish at seating. With no cat in line or that one takeaway already promised, extra cups go to the crew. Stop the service when every guest has eaten. No extra coins or sparks for crew cups. The grill and seat controls always work between strokes.

**A real fork at about minute four.** Momiji wants a latte and dango. Kasa wants tea. The skewer shines while Kasa’s cup has fine foam. Plate now for a spark and the first place on Chasen’s rail, or serve Kasa to reopen that table sooner. A third play is to retarget this plain bowl and draw Momiji’s milk curl first. All three work. Aim for a fresh choice every 4–6 seconds.

**Why these rules.** The [study](study-competitors.md) points to seating, a spare plate, overlapping jobs and visible workers. Keep those. Cut the draft’s separate order-taking trip, identical-action chain and dark grill state. Replace theft with a kitten mimicking the whisk at the sill. Tap its paw for a spark. If missed, it licks a free crumb and curls up. Nobody loses anything.

### A little pressure, all upside

- **Quality** earns one paw for any drink, two for fine foam, three for silky. A skewer gets a happy paw independently. Waiting affects only the drink tip. Two steam curls last 12 seconds after seating, one through 24 seconds, then none. Lock the tip when a parcel joins the rail or takes a direct route. A cup you choose to tie waits for its partner before the tip locks. Chasen’s walk costs nothing.
- **Flow** starts on the second completed order dispatched within 7 seconds of the previous one. Each link adds a spark and raises the bell one note up to three. A gap quietly resets the note. Only the last part of each order counts.
- **Lanterns** light once per completed order plus earned sparks, starting on day 2. At five, Chasen leads a 9-second picnic. Cats sway and he can take two waiting parcels together. Clear the lights at the start, bank up to four during the picnic. If everyone is done, play a short communal toast. No reward expires offscreen.
- **Day seals** give one for feeding everyone, two for at least half the drinks fine or silky (round up), three for both plus the illustrated challenge below. Show progress with filled shapes and a preview of the next reward. No gates on scores, no countdown, no walkouts, no fail screen, no ads, energy or paid currency. Replay any cleared day in one tap.
- **Teaching** uses one tiny moving hand after 1.5 seconds of first-time stillness, gone on touch. Show one action at a time. Let a real object respond. Repeat only after 5 seconds idle. No written lesson, forced modal or dialogue needed. Sound starts on first touch. Keep mute on every screen. Haptics optional.

## Portrait layout · 393 × 852 CSS pixels

Labels explain the drawing. The player sees pictures. Look out from inside the truck. Keep the side mirror and hatch struts visible. The sill portraits repeat the table marks so a small thumb can play without reaching the top.

```text
 y       0              x                 393
   0     +----------------------------------+
         | coin     five lanterns      mute |
  64     |====== raised hatch + noren ======|
 118     | tea terraces   recipe silhouettes|
         | line   slip A    slip B   slip C |
 218     | gate   table A   table B  table C|
         | cats   cushion   cushion  cushion|
 344     |      Chasen walks with tray      |
 414     |------ pickup rail and mirror ----|
 450     |   spare base 1    spare base 2   |
 510     |   seat A      seat B      seat C | <- thumb
 572     |        /--------------\          |
         | grill |   whisk bowl   |   paw   |
         |       |     zigzag     |  serve  |
 732     |        \--------------/          |
         |  sieve   kettle    milk    ice   |
 818     |_________safe bottom area_________|
 852     +----------------------------------+
```

- Mute 48 × 48. Everything above the rail except mute is scenery or information. The first two waiting faces are visible, with ears for overflow. Up to three slips directly above their cats. Use leaf, mountain and moon marks as well as colour. Two tables spread to fill the space.
- Sill positions from left to right. Two 108 × 48 trays, then up to three 92 × 52 seat buttons on their own row. A cushion, face or coin dish shows the current action. The active face gains an indigo edge. A queued parcel gains a tiny knot. Tapping a face once still selects it. Kitten uses a 48 × 48 patch beside the trays.
- Grill and paw 64 × 64 flank a 204 × 148 bowl. Four 68 × 68 stations. Later the vacant staff tools become local ingredients. Hold station positions steady. Mirror the two side controls for left-handed play. Replay, map and shop choices at least 52 × 52.
- **375 × 667** uses bands of 52 header + 34 hatch + 182 tables including slips + 54 aisle/rail + 50 trays + 52 seats + 139 bowl + 70 tools + 34 bottom = 667. Crop sky and wood. Use 96 × 46 trays, 88 × 48 seats, 188 × 128 bowl, 58 px side buttons, 60 px tools and 44 px mute/kitten. Preserve at least 6 px horizontal gaps. Take any extra safe inset from scenery. Test on real phones.
- The [painting](../assets/concepts/truck/01-gameplay.png) shows all four tool icons for comparison. In play add the sill buttons and warmth, shorten the sky and show only available tools. Give Postie his satchel.

## First 15 minutes

This is a first-play target, with five seconds to open and ten between services to fit a part. All beats follow actions or arrivals. A slower player sees them later without losing anything. The first five days take about six minutes.

|Elapsed|What happens on the target run|
|---|---|
|0–1|0:00 lift shutter. 0:05 seat Kasa. 0:09 sift and pour. 0:12 follow one zigzag. 0:17 send. 0:22 Mochi and Postie overlap. 0:32 clear a dish. 0:50 put on new wheels and unfold the second tray.|
|1–2|1:00 day 2. 1:10 park a base while Chasen walks. 1:24 twins arrive together. Two close dispatches light an extra lantern. At the fifth light, picnic.|
|2–3|2:00 fit the chimney grill. 2:10 day 3. 2:18 start dango. 2:22 it turns gold mid-whisk. 2:42 first two-part order.|
|3–4|3:15 hire Soba. 3:25 day 4. His first sift frees your thumb. 3:36 Momiji unrolls a milk picture. Draw a curl. 3:52 decide between her skewer and Kasa’s tea.|
|4–5|4:12 a kitten copies the whisk. 4:40 fit ice box. 4:50 day 5, first iced latte in evening light.|
|5–6|5:12 two different cold and hot slips. 5:35 Postie returns with the book clasp. 5:50 lanterns reflect in the cups. No new gesture.|
|6–7|6:10 turn the key and fit a soda tap. 6:20 Tokyo, first float. 6:45 crossing bell precedes two cats together.|
|7–8|7:08 anticipate the next train with a parked base. 7:35 hire Sumi. 7:45 day 7, she pours as you open the third table.|
|8–9|8:06 first full terrace. 8:22 two parcels queue. Double-tap the tied parcel portrait to change priority. 8:46 a lone guest gives breathing room.|
|9–10|9:10 fit the two-cup yoke. 9:20 day 8. 9:38 the twins offer the first deliberate paired delivery. Send now or hold one while making the second.|
|10–11|10:05 match a float with hot tea on one run. 10:30 the next train brings a grill order too. 10:50 place the first savings toward a longer truck.|
|11–12|11:00 day 9. 11:12 a train carries two skewer requests. 11:40 decide which drink to park while the grill works.|
|12–13|12:05 Chasen imagines moving the old roof whisk to a longer truck. 12:30 move it onto a long indigo truck. 12:40 day 10 opens both hatches.|
|13–14|13:08 send a skewer through the side hatch while Chasen carries two cups. 13:32 the last train brings three cats.|
|14–15|14:15 stamp Tokyo and hire Kuri. 14:25 Seoul. Kuri clears while you layer strawberry below tea. 14:50 a regular leaves a flower in the route book.|

## The first 20 services

Seconds are pacing estimates, never deadlines. Each cat orders one drink. U = plain usucha, L = latte, I = iced latte, F = soda float, S = strawberry latte, C = coconut matcha. +D is the number of those guests also asking for dango. Each row’s goal is the **third** seal. A link is a Flow link. A pair is two drinks on one trip. A table is open space for one cat.

|Day|Stop|New thing|Tables|Cats|Dishes|Sec|Goal|Special moment|
|---:|---|---|---:|---:|---|---:|---|---|
|1|Hills|Seat and whisk|2|4|4U|45|1 silky|Chasen noses shutter up|
|2|Hills|Second tray, lights|2|5|5U|60|1 link|Twins arrive together|
|3|Hills|Grill|2|5|5U +2D|65|1 golden send|First skewer before tea|
|4|Hills|Soba and milk|2|6|3U 3L +2D|75|2 drawn curls|Kitten imitates whisk|
|5|Hills|Ice|2|7|3U 2L 2I +3D|80|2 hand-iced|Lantern reveals key|
|6|Tokyo|Soda tap|2|6|3U 3F +1D|75|2 tapped floats|First train bell|
|7|Tokyo|Sumi and third table|3|7|3U 2I 2F +2D|85|2 links|Three open orders|
|8|Tokyo|Two-cup yoke|3|7|3U 1L 3F +3D|90|1 pair|Twins toast|
|9|Tokyo|Paired grill demand|3|8|2U 3I 3F +3D|90|2 golden sends|Platform picnic|
|10|Tokyo|Second hatch|3|8|2U 2L 4F +4D|95|2 side sends|Last train, three cats|
|11|Seoul|Kuri and berry layers|2|6|3U 3S +1D|75|2 layered|River petals|
|12|Seoul|Wide milk lip|3|7|2U 2L 3S +2D|85|3 drawn curls including berry|Momiji draws along|
|13|Seoul|Quicker grill|3|7|2U 2I 3S +3D|90|2 links|Two riverside blankets fill|
|14|Seoul|Twins want different finishes|3|8|2U 2L 4S +4D|95|1 mixed pair|Postie brings hitch|
|15|Seoul|Dessert trailer|3|9|2U 2I 5S +4D|105|2 double batches|Fireflies by the river|
|16|Bangkok|Two docks, coconut|2|7|3U 4C +2D|80|2 hand-pours of coconut|Two boats tie up|
|17|Bangkok|Longer boat preview|3|8|2U 2L 4C +3D|90|1 pair from opposite docks|Rain clears|
|18|Bangkok|Longer picnic|3|8|2U 2I 4C +4D|95|2 double batches|Kitten rides in basket|
|19|Bangkok|Uneven boat groups|3|9|2U 2L 5C +4D|100|3 links|Postie catches late boat|
|20|Bangkok|Sliding dock shelf|3|9|2U 2I 5C +5D|105|2 shelf sends|Map unfolds to Paris|

Open with one cat, then fill the listed seats. Aim for a new arrival every 9–12 seconds. Group those arrivals at the named beats, leaving a lull afterwards. Hold extra groups offstage if two cats already wait. Never delay a needed guest when the room empties. The calmer first day at each stop gives room to try the drink. Earlier recipes stay in the book and return on replay.

## A truck worth following

At close, pull back to a full side view. Tap the highlighted part to spend the day’s coins, then watch it work on the first order tomorrow. Keep the same brass roof whisk, glaze, crew and stamps through every move. The route is six small painted scenes with five blank paw hollows each. Any finish fills one. A distant stop shows a local drink peeking over the hill.

|Stage and moment|What changes outside|What changes under your thumb|
|---|---|---|
|1 · First touch|Grandmother’s little rusty van, flat tyres and a creaky shutter|Open on blocks, one spare base and two borrowed tables.|
|2 · After 1|Fresh tyres, mint body, striped awning and folding ledge|A second tray unfolds. Park two bases ahead of a rush.|
|3 · After 2|Tiled brow, coral chimney, projecting grill|Start a skewer, whisk while it colours, send either part first.|
|4 · After 9|New indigo long truck with two serving windows|The old grill moves inside. Tap the lit hatch beside the grill for a direct sweet delivery while Chasen is busy. Otherwise use his rail.|
|5 · After 14|Hitch a round pink sweets trailer with a berry roof|Hold the grill for 500 ms to cook two skewers together. Tap each out separately or keep one warm.|
|6 · After 25|Dream truck with two decks, roof tea garden, lanterns and the trailer|Once per service tap the tree when two orders are open to host both upstairs. They still use their usual portraits. Their steam pauses until the first drink arrives. Earned on finishing Paris, free from the regulars.|

**At the long truck reveal** the new vehicle looks bare. Chasen and Soba lift the old brass whisk into its roof clips. Only then do the two hatches open. At the trailer reveal you pull the coupling together with a tap. Keep each scene skippable. On every future visit the map shows the rig you actually own.

|Stop|Signature and hand action|What changes the plan|
|---|---|---|
|Home hills · 1–5|Usucha, whisk a short zigzag|Postie brings neighbours in pairs. Save a base before the next pair.|
|Tokyo · 6–10|Soda float, tap the fizzing tap for a scoop and bubbles|Train bell 4 seconds before a group. Clear seats or stock the ledge.|
|Seoul · 11–15|Strawberry latte, tap berry then draw milk, tea settles on top|Ordered layers compete with quick plain cups. A missed layer gets a simple automatic finish.|
|Bangkok · 16–20|Coconut matcha, hold coconut until the half-shell fills|Two queues. Tap a boat mark then a seat. Default alternates docks. The first two waiting faces stay visible, one per dock.|
|Paris · 21–25|Cream matcha, draw a small rosette|Umbrellas hide drink pictures until seating. Keep plain bases flexible.|
|New York · 26–30|Hot matcha cocoa, tap cocoa then whisk the dark ribbon|A snow break brings three mixed orders. Choose a roof picnic or split sweet and drink trips.|

The station row always has four positions. Fizz uses Soba’s retired sieve position from day 6. Berry, coconut, cream or cocoa replace fizz on subsequent stops. Sumi’s kettle space takes the side hatch from day 10. A golden skewer can go either via the grill button to Chasen or the hatch button straight to the same target. Use the two 48 px spots flanking the trays for boat marks, or for the tree and kitten. In Bangkok the kitten appears on the incoming boat and answers its tap. Changing stops changes pictures, recipes, guests, arrival groups and music. Keep the same gestures and kitchen.

## Staff should give you a new job

|Cat joins|What the cat does in view|What I start doing|
|---|---|---|
|Chasen, opening|Walks the route and delivers. One nod per handoff.|Choose the next table and keep making tea while he moves.|
|Soba, after 3|Grey tabby shakes the sieve over each fresh bowl.|Use the time to aim a milk curl and watch for gold on the grill.|
|Sumi, after 6|Charcoal cat stops the kettle exactly at the line.|Seat a third cat and move an urgent parcel ahead on the rail.|
|Kuri, after 10|Ginger cat catches the dish and wipes the table after 2 seconds.|Choose a berry sequence. Control the pace by leaving the clean cushion empty.|
|Anko, after 15|Brown cat loads the first skewer when a sweet order arrives at an empty grill.|Choose which boat goes first and when to start a double batch.|
|Kumo, after 20|Silver cat greets guests, seats one automatically when all tables empty.|Decide how much tea to prepare before umbrellas lift.|
|Ume, after 25|Pink cat takes the first upstairs parcel on a separate stair.|Choose the roof guests and time cocoa alongside mixed orders.|

Keep staff cameos at their station, one visible kitchen helper at a time plus the walking waiter. Staff take no guest seats and never whisk. Guests who join stay in the book as staff. All hires keep working at later stops. On replay retain purchased tools and offer the original arrivals and goals. Hide jobs that have no matching orders. Anko waits 1 second before loading. A hold can add a second skewer until the first turns gold.

**Pairs.** From day 8, hold the paw 400 ms to tie the first cup to the next, with a knot that closes around the button. A quick tap still sends immediately. A tied cup waits off the rail. Tap its portrait to untie and send alone. The next drink joins automatically for one trip. A deliberate pair earns an extra spark and the cats clink cups. That can be worth a smaller tip. If no other drink remains, release at once. During a picnic Chasen also pairs waiting parcels on his own. After day 19, hold a parked base 400 ms to slide it directly to an open plain order. Without a match it stays put.

## The coin check

One currency. Start at zero. Each guest pays 12 plus 4 for a skewer. Drink quality adds 0 / 2 / 4 coins and warmth adds 0 / 1 / 2. The first number assumes zero tips. The second assumes all fine with two steam curls, +4 per guest. This comparison shows how the tips add up. No replay, bonus or cosmetic spending in either run.

At close, set aside the base pay for fittings. Tap to fit or let Chasen fit on departure. Each item becomes available at the listed close even if you saved extra earlier. On saving days show the part half fitted. Tips and replay earnings are immediately spendable on optional choices. After day 2 choose your first extra for 30 coins. A plum glaze gives another 2 seconds of full warmth. A blue wave curtain gives 2 more seconds between Flow links. Only one can hang from the truck’s lucky hook at once. See the steam or bell change in a preview. Later offer 60-coin tray patterns and 100-coin wheel covers. Preview each on your own truck. Swapping owned looks is free. Release the last 25 base coins for extras after day 20.

|After day|Earned low / example|Fitting or hire|Price|Days since buy|Coins left low / example|
|---:|---:|---|---:|---:|---:|
|1|48 / 64|Tyres and awning|45|1|3 / 19|
|2|60 / 80|Chimney grill|60|1|3 / 39|
|3|68 / 88|Hire Soba|65|1|6 / 62|
|4|80 / 104|Ice box|80|1|6 / 86|
|5|96 / 124|Route key service and soda tap|90|1|12 / 120|
|6|76 / 100|Hire Sumi, unfold third table|80|1|8 / 140|
|7|92 / 120|Two-cup yoke|95|1|5 / 165|
|8|96 / 124|Save for long truck|–|-|101 / 289|
|9|108 / 140|Trade up to twin windows|190|2|19 / 239|
|10|112 / 144|Hire Kuri|110|1|21 / 273|
|11|76 / 100|Wide milk lip, curl continues across a lift|85|1|12 / 288|
|12|92 / 120|Copper grate, gold in 3 seconds|95|1|9 / 313|
|13|96 / 124|Save for trailer|–|-|105 / 437|
|14|112 / 144|Pink trailer|200|2|17 / 381|
|15|124 / 160|Hire Anko|120|1|21 / 421|
|16|92 / 120|Brass mirror, see the next dock 3 seconds earlier|95|1|18 / 446|
|17|108 / 140|Festival lights, picnic lasts 12 seconds|105|1|21 / 481|
|18|112 / 144|Save for shelf|–|-|133 / 625|
|19|124 / 160|Sliding shelf, send a parked base straight to a plain order|235|2|22 / 550|
|20|128 / 164|Hire Kumo|125|1|25 / 589|

**Script result.** Through day 20 the 17 purchases cost 1,875. Minimum earnings 1,900 leave 25. The example earns 2,464 and leaves 589. Lowest post-purchase balance is 3. Seven consecutive early purchases, then three two-day saves. No negative balance. Ume and the roof are gifts after 25. No further required costs.

Small calculation run in memory. Use the cats, skewer counts and prices above, counting a saving day as price zero.

```text
for each day
    base = 12 × cats + 4 × skewers
    low = low + base − price
    example = example + base + 4 × cats − price
    check both balances are at least zero
```

## Why open tomorrow?

Close with Postie pinning a portrait and a drink under tomorrow’s route stamp. The first visit on the next local date brings that cat to the front on a compatible day. For a different menu, show the cat waving at the gate and keep its invitation in the book. No expiring order. Playing on today still opens the next service.
Three visits earn a tiny wordless memory. For Mochi the third picture shows him asleep in the spare tyre. His next visit starts with a yawn at the gate. A return stamp unlocks that cat’s cushion pattern. Show all three empty paw outlines on the first encounter. Count replay visits too. No streak to lose.
Save the truck, crew, wallet, visits, seals and next stop on the phone after each order and purchase. Pause on interruption. Return to the same guests and foam. One tap on the map replays a favourite or continues the route. After New York, drive home for a lantern supper with all six stamps and leave every stop open.

## Fifteen changes to make the room feel alive

Ranked by impact. Times in milliseconds from the trigger. One cutout per cat. Move it along a path, tilt slightly, swap a waiting face for a happy one. Keep tray, cup, shadow and any loose tail separate. No frame sequences. Use small pooled effects. Never make the thumb wait for a flourish.

|Rank|Trigger|Motion and feedback|
|---:|---|---|
|1|Chasen gets a job|Lean 80, walk the actual route in 550–950, bob on 150 steps, brake 100. Feet meet the shadow. Tray stays level and tea lags 60.|
|2|Whisk changes direction|Follow on the same frame, bristles lean over 45, curved wake spreads 180, matching swish softens with foam.|
|3|Paw commits a drink|Button sinks 55, bowl slides to Chasen or the rail in 170. Preserve milk art. Clean bowl ready immediately beneath it.|
|4|Cup reaches table|Guest leans in 110, raises cup 180, pauses 160, then swaps to happy for 900. A soft sip precedes the smile.|
|5|Free cushion tapped|Cushion dips 75. Cat pads from gate for 480, lands over 110. Next cat shuffles up 180 later.|
|6|Skewer turns gold|Three beads toast 70 apart. A 220 steam curl and two soft ticks signal the short bonus. Settle into a steady warm tint.|
|7|Guest requests food|Paw pose for 200. Slip unfurls in 150. Each dispatched piece gets a 90 check, then tucks away on arrival in 130.|
|8|Last part dispatched|A spark traces the route to one lantern in 240. Next linked delivery rings 80 later at a higher pitch.|
|9|Fifth light|Lanterns sweep 65 apart. Cats lean in a staggered 600 sway. Picnic settles over 350 at its end. No screen flash.|
|10|Foam crosses a stage|Large bubbles split over 160, tea lightens over 240, one silky crescent turns for 360. Keep the whisk visible.|
|11|Helper takes a job|Glance 90, two 130 sieve taps or a 460 kettle tilt, then a 120 nod to the next helper.|
|12|Guest reacts, then pays|Stamp first paw 160 after sip, others 120 apart. On departure the coin lands with a 100 bounce. On clear, dish slides 190 and cushion puffs up 110.|
|13|Kitten appears|Ears peek for 250, copy a zigzag over 650, linger 2200. A tap gets a 260 tail flick. Otherwise settle down in 360.|
|14|New part fitted|Pull back 320, click into place 180, springs settle 220. For the truck swap add a 900 roof-whisk lift.|
|15|Quiet gap or approaching group|After 1800 quiet, one cat blinks for 120 or the curtain lifts for 800. A train shadow takes 650 to cross before the bell. Stop idle motion on touch.|

Use the same information with sound off. Offer reduced motion with short fades and static marks. Prefer one strong response near the thumb and one at its destination. Hide background movement when three slips are up.

## First playable build and the ten-minute test

**Build days 1–8 and a ninth service using day 8’s ingredients.** At this pace day 8 ends at 10:50 and day 9 at 12:30. Give the ninth day a new arrival pattern and end it with a still of the long truck next to the old one. Keep the two-table home view, one Tokyo backdrop, train groups, third seat, all four drinks used there, one safe grill, the first two hires, two trays, yoke, lights, tips, one-tap replay and visible fittings. Use the existing cats, a carry pose, a few face swaps and the first six motion changes. Include the two 30-coin extras so there is one real spending choice. Keep other feedback simple and immediate.

**Defer** the kitten, full book, daily guest, optional decor shop, cutscenes, functioning second hatch, trailer, additional staff and remaining cities. Give the owner a fresh start and a direct jump to day 8 for repeat testing. No other menus needed.

**Test on phones.** First let the owner play cold. Then watch five new players separately, sound off for at least two. Do not explain the controls. Record elapsed time, deliberate forks using the [same definition](study-competitors.md), missed touches, and what each player chooses to buy or point at. Give a neutral chance to stop at the first close after minute ten. If someone finishes early, count the voluntary replay decision and observe through minute twelve if they continue.

**Go ahead if** at least four of five independently serve the first cup within 30 seconds, three of five voluntarily open another service after ten minutes and three can name a decision a fitting changed. Look for 10–14 forks per minute in minutes 8–10 with at least half outside foam. These are prototype thresholds, not retention evidence. If play collapses to repeated paw taps, change the spacing of mixed orders and the reward for personal finishes before drawing another city.
