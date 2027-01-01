# Matcha Whiskers 1.2.0 · The last invitation

[Play](https://eastworld-group.github.io/matcha-whiskers/) · [Illustrated pitch and demo guide](Matcha-Whiskers-Launch-Brief.pdf)

**Verdict**  Ready for a guided browser demo. Keep the film a surprise. For a broad mobile release, first verify performance and gestures on real phones and watch a small group play without coaching.

## What players get

| Feature | Original road | Version 1.2 |
| --- | --- | --- |
| Story | 10 chapters, 70 days | 12 chapters, 78 days including the same six-day prologue |
| Completion | 210 stars and 47 tasks | 234 stars and 49 tasks |
| Shop | 30 optional upgrade lines | 32 lines, with four new levels each for Mail round and Garden lights |
| Cast | 30 regular guests | The same regulars, new dialogue, and two animated hosts in Tea Pairs |
| Food | 15 drinks and nine snacks | The same menu with new orders and four more days of choosing six tastes |

The original story ends on Day 70. A returning player who has seen or skipped the film can drive to Day 71. The epilogue picks up a week later. Hana has answered 41 letters and has one invitation left.

- **Chapter 11 · Letter forty-two** takes the truck to the mail pier for four days. Squeeze lemons, keep guests happy, pair bowls and draw on chestnut cream. Each new seal leaves a tiny paw print over the counter.
- **Chapter 12 · A seat at four** brings the truck home. Choose the menu, wash two bowls with Hana and light the path to the tea garden. A particular guest finally arrives without a bag. Check Postie’s page after the last day.

Both chapters use original new music and revisit existing paintings. Their decorations react to service, with a still version for players who prefer reduced motion. The upgrades give extra tips for hearts and warm cups. Neither purchase is needed to finish.

## Show it in three minutes

1. Start with the first bowl in a separate browser profile. Let the player whisk. The green ring means the bowl can go out. Gold means silky foam.
2. Switch to a prepared profile. Tap the goal counter to pause, then open the recipe book to show outstanding orders. Return home and tap a regular’s portrait in the guest book.
3. Open Pairs, peek and try one match. Mame hops and Suzu bows. The cards draw from dishes the player has made and guests they have met. Chapter rewards add two more pictures. There is no timer, entry fee or streak to lose.
4. Finish on a night service in the garden. Leave viewers with a question. Who brings tea to the cat who delivers every invitation?

## Release checks

- An independent Codex reviewer found that the map could bypass the last conversation and film. The map now resumes the unfinished ending and keeps the epilogue closed until the film is seen or skipped. Detours through earlier days have regression coverage.
- Review also caught a practice retry that lost the query string, a refresh that could discard an offline file and a status indicator that forgot cached progress on reopening. Chromium checks confirmed that retry kept the practice URL, that an offline refresh preserved its file and that reopening reported 751 cached entries.
- A simulated completed save from the 70-day version reached both new chapters in touch-enabled Chromium. The reviewer earned three stars on each new day after a mid-service reload. Automated checks cover all 924 six-taste selections on each of the four new garden days.
- Run `npm ci` and `npm run check` to repeat the type check, automated tests and production build. All 2,365 tests passed across 67 files. TypeScript and the production build passed.
- See the earlier [interaction and save fixes](audit-1.0.1.md) and [guest book, Pairs and startup work](launch-audit-1.1.md) included here.

## Wider release

The main script is about 698 kB gzipped and exceeds the bundler’s size warning before compression. Measure a cold start on a mid-range Android phone and an iPhone on mobile data. Check audio on return from another app, rotation, gesture interruption, backup transfer and reopening offline. A saved stop can be ready offline while later art and the film still need a connection.

Watch five first-time players make a bowl without help and start the next day. Record where they hesitate, which taps miss and whether they want to play again. This audit has no retention measurements.
