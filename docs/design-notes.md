# Design notes from references

Written before the whisking prototype. We borrow principles, never characters, props or layouts.

## What the evidence says

| Finding | Source | Strength |
|---|---|---|
| Watching calm cats do small jobs is the main draw | [MSY review](https://m-s-y.com/en/app/review/cats-and-soup/), [App Store](https://apps.apple.com/us/app/id1581431235), [fan UI post](https://dev.to/jpdengler/exploring-the-charming-uiux-design-of-catssoup-3l9a) | Repeated |
| Cooking sounds mixed softly with music create calm | MSY review, App Store description | Repeated |
| Ads during events, long waits and wanting more to do | MSY review, App Store reviews | Ads repeated, the rest from few voices |
| A cat that answers a tap feels alive | MSY review | One source |
| Medium and high feedback beat both none and extreme | [Game feel survey](https://ar5iv.arxiv.org/html/2011.09201) | One cited study |
| Steady frame rate matters, and sound, motion and touch must agree | Game feel survey | Survey |
| Real usucha: quick wrist zigzag first, then slower near the surface to refine bubbles | [Tezumi](https://www.tezumi.com/blogs/tezumi-insights/how-to-make-matcha-usucha) | Expert guide |
| Cooking games lean on material sounds, foam and pouring | [TechRadar](https://www.techradar.com/gaming/taste-sensation-how-cooking-sim-developers-compensate-for-taste-and-smell) | Developer interviews |
| Controls that keep up with taps are praised | [Cooking Frenzy](https://apps.apple.com/us/app/id1471955633) | One reviewer |
| Missed touches spoil touch cooking, while simple drags and stirs feel easy | [Cooking Mama DS](https://nintendoworldreport.com/review/11902/cooking-mama-nintendo-ds) | One reviewer |
| A stew that changes colour and bubbles shows progress by itself | [Cooking Mama iPhone](https://www.pocketgamer.com/cooking-mama-iphone/review/) | One reviewer |
| Free-form latte art works with no time pressure or failure | [Coffee Talk](https://gamedeveloper.com/design/deep-dive-making-a-cozy-therapeutic-experience-in-i-coffee-talk-i-) | Developer account |
| Calm cooking can become too easy and boring | [ASMR Breakfast](https://apps.apple.com/app/id1484476175) | Some reviewers |
| Ads, paying to continue and difficulty spikes frustrate players | Cooking Frenzy, [Cooking Madness](https://apps.apple.com/us/app/id1323901884), [Cooking Fever](https://apps.apple.com/us/app/id714796093) | Repeated |

Limits: store pages show only a few reviews each, some review sites refused to load, and we found no player
comments on zigzag whisking in any game. The phone test is our first real evidence.

## What we do with it

1. **The hand is the game.** The idle reference leaves players waiting. Ours answers every stroke at once.
2. **Every stroke gets three matching answers:** whisk moves, tea ripples, soft sound follows the same speed.
3. **Keep effects moderate.** Sound-effect words appear on some strokes, not all of them.
4. **Chasen is company, not a coach.** He copies the player's rhythm and never looks disappointed.
5. **Foam change must be visible without a meter.** Colour, bubble size and texture tell the story.
6. **A splash is funny, not a failure.** It costs a little speed, never progress.
7. **Forgive the finger.** Drags that leave the bowl keep the whisk at the rim.
8. **No lost strokes.** The whisk sits under the finger on the same frame. Only the speed reading is smoothed.
9. **Rhythm adds depth.** Steady strokes make foam and sound richer. Losing the rhythm costs nothing already earned.

## To test later
- Real whisking slows down at the end. If players enjoy the basic stroke, try a gentler finish for silky foam.
