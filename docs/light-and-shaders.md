# Light and shaders

Status: draft. The painted art carries the look. Shaders make it feel alive and tie the layers together.

| Effect | What the player sees | Where |
|---|---|---|
| Warm light | Soft light from the upper left that shifts from morning to dusk over the day | Whole scene |
| Paper grain | A still, fine washi grain, so separate layers read as one painting | Whole scene |
| Soft edges | A slight warm darkening towards the corners, keeping eyes on the bowl | Whole scene |
| Living matcha | Foam that swirls after the whisk, thickens and gains a soft sheen when silky | Bowl only |
| Steam | Slow, faint wisps | Bowl and kettle |
| Lantern glow | A gentle halo that breathes slowly | Evening scenes |

## Rules
- Grain never flickers or crawls.
- One full-screen pass for light, grain and edges together. The matcha is a second, small one.
- All strengths live in `src/config/tuning.ts`.
- If frame time is too long on the test phone, drop steam and glow first, then the full-screen pass. The game must still look right with all of them off.
- Reduced motion turns off the breathing glow and slow light drift.
