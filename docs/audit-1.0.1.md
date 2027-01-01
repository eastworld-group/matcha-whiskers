# Matcha Whiskers 1.0.1

This update keeps the existing 70 days, balance, art and save format. It focuses on feedback while playing, protecting unfinished days and recovering from interruptions.

## What changed

- **Daily goals.** Tap the counter beside the coins or choose Goals from Pause. The clock stops while you check guests served, silky bowls, the daily challenge and the heart requirement for gold. Opening Goals directly returns straight to service.
- **Order counts.** The recipe book marks how many of each dish seated guests still need. It leaves out hidden orders and dishes already on their way.
- **Changing days.** The map asks first when leaving an unfinished day or buying a required part. The confirmation button sits away from the original tap. Continuing the same day and replaying a finished day from the evening stay quick.
- **Interrupted input.** Losing pointer capture releases a held control. Finishing a story action or replacing the bowl partway through a batch of movements stops that gesture.
- **Saves.** Practice mode explains that autosave is off. Paused play and recipe reading no longer write the same save every 1.5 seconds. A newer save from another tab takes priority if the game changes during import.
- **Offline play.** A hotspot returning HTML instead of a game file can no longer promote that file into an offline update. When a page without the game script arrives, a complete cached version takes priority.
- **Desktop.** Enter starts or continues. Enter and Space advance dialogue. G opens goals, R opens recipes, the arrow keys turn recipe pages, M toggles sound and Escape pauses or goes back. The save code dialog keeps control of its own keyboard input.

## Release checks

Run `npm ci` and `npm run check`. The suite includes full-road simulations and regression tests for the changes above. For browser checks use a disposable profile, including a normal URL for persistence checks.

1. From a mid-service save, open Chapters and choose an earlier day. Tap Play again twice in the same spot. The question should remain. Cancel and check that Continue returns to the original service.
2. With a guest waiting, open recipes, turn a page and check the order badge against the slips. Compare Goals before and after serving. Rotate the screen while paused and resume.
3. Open `?new` and check the practice notice. Return to the normal URL and confirm the original save is intact.
4. Allow the first offline installation to finish on localhost or HTTPS. Disconnect, reload and start the game.

## Remaining checks

Verify real iOS Safari and Android Chrome, especially long touches, audio after switching apps, file sharing and storage limits. The keyboard shortcuts cover navigation. Brewing still uses pointer input. The production JavaScript bundle exceeds Vite’s 2 MB warning threshold. Splitting it would require tracking all startup dependencies during offline installation and updates.
