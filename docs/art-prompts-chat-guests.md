# Guest chat portraits

The built-in image generator made seven transparent studies. Five supplied the idle drawings and two supplied the expression details. Each finished guest has one fixed portrait with three expressions.

## Idle drawings

The references in order were `chasen-chat-idle.png`, `grandma-idle.png` and the guest’s `<name>-wait.png` from `assets/game`.

> Make a single transparent portrait sprite for our cat game. Redraw image 3 on the exact silhouette and proportions of image 1. Image 2 is a second model for the clean line and shape. Use image 3 ONLY for the identity, clothing and palette. [cat] No glasses, apron, moustache or eyebrows. Keep the silhouette of image 1 exactly: short broad ears close together, rounded tips, full low mochi cheeks with two thick short whiskers per side. Small pink inner ears. Low face with a tiny dark brown nose, wide gentle W smile, [eyes] and soft peach cheek ovals. At 640 x 760, ear tips at (189,40) and (451,40), crown y105, cheeks x90 to 550, chin y435, eye centers (230,292) (410,292). Big full sitting pear body with round shoulders swelling out to 455 wide three quarters down then curving in to a round bottom. Just two short round front paws side by side touching at the bottom y748 as in image 1. No arms or leg lines, no tail. Heavy even round chestnut #5b2c1a ink 12 px throughout. Simple flat pastel fills, no gradients, textures, shadows, lettering, floor or objects. Leave clear transparent margins.

### Guest descriptions for [cat]

- Tako is orange with a white blaze and muzzle, an arched red and white diagonally striped headband, a cornflower blue happi jacket with crossed navy lapels and thin white trim wrapping his whole body right to both outlines, no hanging sleeves, ivory paws.
- Yuki has snowy white fur with a pale grey parted cap, little fluffy cheek tufts and grey patches on the flanks, white paws and a chunky sky blue knitted scarf with darker blue V stitches and a short tucked end on our right.
- Kumo is a dreamy blue-grey cat with a scalloped cloud of white fur over the viewer's left ear and eye, white muzzle, round white tummy and white paws. Twisted coral red rope collar with one round gold bell.
- Sakura has pale cream fur, pink-brown ears and paws, a single pink five-petalled blossom with a yellow center at the base of the viewer's left ear and a lilac wrap shawl with a darker lilac stripe that wraps all the way to both outlines.
- Ohagi is a big jolly warm white cat with charcoal black patches on the viewer's left ear and forehead, right cheek and flanks. Bright red collar with one round golden bell and warm white paws.

### Eye descriptions for [eyes]

- Kumo used “sleepy half-closed dark brown half-circle eyes with horizontal lids”.
- The other four used “round dark brown eyes 36 px across with a single small glint each”.

## Blink and laugh

Both edits used the Ohagi idle study as image 1. Image 2 was `chasen-chat-idle-blink.png` for the blink and `grandma-happy.png` for the laugh.

> Edit image 1 to draw the guest expression in the style of image 2. [expression] Preserve image 1's nose, colors, markings, pose, whiskers, collar, silhouette, thick brown ink, flat fills and transparent background. One cat, no other details, no lettering or props.

### Blink

> Change only the eyes to two soft shallow U curves in a relaxed blink. Keep the smile exactly.

### Laugh

> Make the cat laugh out loud with large closed happy upward arches for eyes and a big wide open laughing mouth with the W smile at the top, dark inside and a large round pink tongue at the bottom.

## Fitting the portraits

I fitted the ears, cheeks, shoulders, belly and paws to Chasen’s outline, keeping Yuki’s cheek tufts. I inked the contours at 12 px in Hana’s `#5b2c1a` and used the waiting pictures for the flat colors. A single shadow behind the white paws separates them from the belly on Yuki, Kumo and Ohagi. Tako’s white trim crosses the jacket and Sakura’s shawl wraps to both sides.

I transferred the generated eyes, smiles, blush, scarf stitches and rope twists as smooth curves. I redrew Sakura’s five petals after the first pass left uneven edges and widened the selection around the left blink to keep both ends round. I fitted the two expression studies to each guest’s eye spacing and muzzle, with the widest laugh on Ohagi.

Each transparent 640 × 760 portrait has a 460 px head centered at x 320 and paws ending at y 748. The idle eye centers sit at y 292, 143 px above the chin. They are 176 px apart on Yuki and Sakura, 180 px on Tako and 182 px on Kumo and Ohagi.

All fifteen pictures passed `tools/cat-proportions.py`. Pixel comparisons showed identical alpha across each trio, with changes confined to the eyes for a blink and the eyes and muzzle for a laugh.
