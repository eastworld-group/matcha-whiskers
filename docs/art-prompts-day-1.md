# Matcha Whiskers Day 1 art prompts

2026-12-28 · Built-in image generation and editing tool `image_gen.imagegen`

All outputs are in `assets/game/`. Each file used one generation or edit. The references below are listed in input order. The code blocks preserve the prompts verbatim.

For the face changes, the first input was the untrimmed base illustration. The exports use the edited facial features over that same base. The crop, paw alignment and body are shared across each set. PNG processing used Node built-ins to normalize flat colors, clean up alpha, remove the cushion shadow, fit the counter edge and export the requested sizes with four transparent pixels on each side. The opaque story illustration was scaled from 932 × 1688 to 1024 × 1855 and saved with an indexed palette.

## chasen-idle.png

1. `assets/concepts/01-cat-cast.png`
2. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw just Chasen, the elderly cream cat in the very top left of image 1, sitting fully upright, entire body front-on, perfectly centered and symmetrical. Preserve his precise design, proportions and face (first face of middle row), except REMOVE THE TAIL completely. Round natural cat build, big wide soft head, pink inner ears, two simple white oval eyebrows, small dark brown dot eyes, two whiskers per cheek, tiny nose, small two-lobed matcha-green foam mustache on upper lip. Small gentle indigo bib apron with straps and white dashed hem. His two little cream paws rest together in front under the apron. No accessories or props. Use image 2 for light palette and rendering. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, symbols, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## kasa-wait.png

1. `assets/concepts/01-cat-cast.png`
2. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw Kasa, the fourth cat from left on the top row in image 1. Warm grey farmer cat with pink inner ears wearing the exact little golden straw rain cape tied with a simple bow at the neck, grey paws. Hopeful small smile, open small dark dot eyes, set wide and low. No hat. Use the last reference for the exact front-facing guest framing at the counter. Draw just a single cat from the chest up facing us, with a huge broad squishy head, tiny nose, two fine brown whiskers per side, short chest and two round separate mitten-like front paws resting on an invisible counter. Chest ends in a straight horizontal cut at the bottom level with the bottoms of the paws. No counter or line extending beyond the cat. No tail, hind legs or lower body. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, symbols, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## mochi-wait.png

1. `assets/concepts/light/08-new-cats-a.png`
2. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw Mochi, the pure white sleeping cat in the top left of image 1, but now sitting upright dozing, face straight ahead. Extra round plain white cat, tiny pink inner ears, drowsy closed eyes curving gently down like the reference, tiny contented cat mouth. No accessories, no sleep symbols. Fur and paws solid opaque warm white. Use the last reference for the exact front-facing guest framing at the counter. Draw just a single cat from the chest up facing us, with a huge broad squishy head, tiny nose, two fine brown whiskers per side, short chest and two round separate mitten-like front paws resting on an invisible counter. Chest ends in a straight horizontal cut at the bottom level with the bottoms of the paws. No counter or line extending beyond the cat. No tail, hind legs or lower body. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, symbols, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## postie-wait.png

1. `assets/concepts/01-cat-cast.png`
2. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw Postie, the second cat from left in the top row in image 1. Very dark warm charcoal black and white tuxedo with the same white blaze, muzzle, chest and two solid white paws. Visible golden tan canvas satchel strap diagonally across chest. Proud expression, chin raised up slightly, content closed short dark brown line eyes and a tiny smile, pink inner ears. No hat. Use the last reference for the exact front-facing guest framing at the counter. Draw just a single cat from the chest up facing us, with a huge broad squishy head, tiny nose, two fine brown whiskers per side, short chest and two round separate mitten-like front paws resting on an invisible counter. Chest ends in a straight horizontal cut at the bottom level with the bottoms of the paws. No counter or line extending beyond the cat. No tail, hind legs or lower body. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, symbols, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## chasen-blink.png

1. chasen-idle.png (original generated image before export)
2. `assets/concepts/01-cat-cast.png`

`transparent_background=true`

```text
Precision game sprite edit. Edit the single cat in image 1 IN PLACE. Change only the two eyes to short horizontal flat dark brown lines, blinking. Keep the mouth, nose and green foam exactly as they are. Use the second expression from the middle row of image 2. Keep everything else EXACTLY identical to image 1, including the exact pose, head angle, whiskers, ear tips, colors, line weight, body, paws, size, canvas, margins and alignment. Same flat clean fills, no texture, no grain. One cat only. Preserve real transparent background. No shadow or text.
```

## chasen-happy.png

1. chasen-idle.png (original generated image before export)
2. `assets/concepts/01-cat-cast.png`

`transparent_background=true`

```text
Precision game sprite edit. Edit the single cat in image 1 IN PLACE. Change only the eyes to closed happy upward arcs and the mouth to a happy open smile with pink tongue below the green foam. Keep white brows, both green foam lobes and tiny nose. Use third expression of middle row in image 2. Keep everything else EXACTLY identical to image 1, including the exact pose, head angle, whiskers, ear tips, colors, line weight, body, paws, size, canvas, margins and alignment. Same flat clean fills, no texture, no grain. One cat only. Preserve real transparent background. No shadow or text.
```

## chasen-sleep.png

1. chasen-idle.png (original generated image before export)
2. `assets/concepts/01-cat-cast.png`

`transparent_background=true`

```text
Precision game sprite edit. Edit the single cat in image 1 IN PLACE. Change only the eyes to short sleepy closed downturned curves and the mouth to a tiny round sleepy open mouth under the green foam. Keep white brows, both green foam lobes and tiny nose. Use fourth expression of middle row in image 2. Keep everything else EXACTLY identical to image 1, including the exact pose, head angle, whiskers, ear tips, colors, line weight, body, paws, size, canvas, margins and alignment. Same flat clean fills, no texture, no grain. One cat only. Preserve real transparent background. No shadow or text.
```

## kasa-happy.png

1. kasa-wait.png (original generated image before export)

`transparent_background=true`

```text
Precision game sprite edit. Edit the single cat in image 1 IN PLACE. Change only the expression to joyous, closed happy upside-down U arcs instead of dots, bigger open happy smile with pink tongue, a small flat soft pink blush oval below each eye. Keep everything else EXACTLY identical to image 1, including the exact pose, head angle, whiskers, ear tips, colors, line weight, body, paws, size, canvas, margins and alignment. Same flat clean fills, no texture, no grain. One cat only. Preserve real transparent background. No shadow or text.
```

## mochi-happy.png

1. mochi-wait.png (original generated image before export)

`transparent_background=true`

```text
Precision game sprite edit. Edit the single cat in image 1 IN PLACE. Change only the expression to wide awake and delighted, with open small round dark brown dot eyes and a smiling open mouth with pink tongue. No other marks. Keep everything else EXACTLY identical to image 1, including the exact pose, head angle, whiskers, ear tips, colors, line weight, body, paws, size, canvas, margins and alignment. Same flat clean fills, no texture, no grain. One cat only. Preserve real transparent background. No shadow or text.
```

## postie-happy.png

1. postie-wait.png (original generated image before export)

`transparent_background=true`

```text
Precision game sprite edit. Edit the single cat in image 1 IN PLACE. Change only the expression to open bright dark brown round dot eyes with one tiny white glint each on the charcoal fur, and a happy open smile with pink tongue. Keep chin up and the same white markings. Keep everything else EXACTLY identical to image 1, including the exact pose, head angle, whiskers, ear tips, colors, line weight, body, paws, size, canvas, margins and alignment. Same flat clean fills, no texture, no grain. One cat only. Preserve real transparent background. No shadow or text.
```

## chasen-tail.png

1. `assets/concepts/01-cat-cast.png`

`transparent_background=true`

```text
Draw ONLY one detached slim cream cat tail for the elderly cream cat in the top left of the reference. Plain smooth pastel warm cream matching his fur. Shape like a rounded elbow: its base joins the unseen body at the LOWER RIGHT, extends left horizontally then bends in a gentle continuous upward curl to a rounded tip at UPPER LEFT. Long slim tube of uniform thickness about one sixth of the overall length. Smooth simple neat joint. No cat body, markings, fluff, brush or whisk. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## sifter.png

1. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Enlarge the little round matcha tea sifter in the bottom LEFT button of our reference into a standalone drawing. Round pale taupe metal rim and shallow hemispherical basket with a simple brown criss-cross wire mesh over a light warm grey fill, short round-ended handle pointing RIGHT at a slight upward angle. Seen slightly from above, oval opening visible. Keep the same proportions and few details. No button, circle, spoon, tea or powder. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## kettle.png

1. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw just the squat round warm charcoal iron tea kettle from the second button from left along the bottom of our reference. Short upturned spout pointing LEFT, round little lid knob, high arch handle with an empty transparent space underneath. Front view, soft chubby form, concise thick brown linework exactly like the icon. No button or plate, no steam, no fire. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## whisk.png

1. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw just the bamboo matcha whisk from the big bowl in our reference but rotate it to stand PERFECTLY UPRIGHT. Front elevation, perfectly vertical symmetrical silhouette, centered cylindrical honey bamboo handle on TOP, simple binding band in middle, open flaring fan of about ten individually outlined rounded golden bamboo tines at BOTTOM. Tines end on a gently rounded arc centered below handle. Short and cute as in reference. No bowl, liquid, drips, foam, stand, hands or shadows. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## cushion.png

1. `assets/concepts/04-story-opening.png`
2. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw a single soft indigo Japanese zabuton floor cushion like the top cushion in image 1. Match rendering and lighter mid blue palette in image 2. A squat plump softly rounded square pillow seen from a low angle slightly above, wider than tall, front facing, with one soft blue shaded shape at base, very simple and plain, no tassels, pattern, other cushions, cat or objects. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## usucha.png

1. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw only one chubby tea bowl like the one on the left order card and the large matcha bowl in the reference. Small low foot, pale cream ceramic body, soft honey-gold dripping glaze band, filled with light fresh green foamy matcha and just a few pale bubbles and a single soft swirl. Slightly overhead front view, shallow oval opening, exact reference proportions. No whisk, card, tools, steam, plate, cup or other objects. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## coin.png

1. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw only the single small round gold coin at the top left corner of the reference. Front view, perfect circle, warm brown outline, golden raised rim, soft light yellow face, darker honey gold embossed paw print with four toe beans and large central pad. No other symbol, no numbers, panel, button, sparkles or shine rays. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## noren.png

1. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw only our very wide split blue noren above the guests from the reference. Landscape canvas. Horizontal bamboo rod with round ends, cloth tabs at top, three equal gentle mid-blue indigo fabric panels separated by two narrow inverted V slits as in reference, overall width about 3.8 times height. Dead straight front view, very simple flat shapes. Center panel bears ONLY our original white paw print with four white toe beans and one green tea leaf inside the white paw pad, exactly as in the reference. Side panels completely plain. No cords, slips, order tags, signs, walls, lanterns, background or hardware beyond rod. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## lantern.png

1. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=true`

```text
Draw only ONE little hanging coral Japanese paper lantern exactly like a single one of the five at top of reference. Short straight vertical dark brown hanging cord centered on top, simple brown top and bottom caps, chubby rounded soft coral lantern body with a few flat lighter horizontal peach bands. Centered front view. No dangling tassel, lettering, markings, glow or other objects. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, logos, numbers or watermarks. One isolated game sprite, centered and complete with a margin all around on genuine transparent alpha. No floor, cast shadow, halo, backdrop, sticker border, UI or other objects.
```

## story-wake.png

1. `assets/concepts/04-story-opening.png`
2. `assets/concepts/light/06-truck-gameplay.png`

`transparent_background=false`

```text
Create the finished opaque vertical opening story illustration for our original Japanese tea house cat game. Image 1 is our scene to edit. Preserve that exact staging and character design, but REMOVE the whole dialogue box, border and UI entirely. Extend the tabletop to fill all the bottom with plain pale honey wood. Image 2 is the target clean lighter palette and rendering. Tall narrow phone portrait 1024 x 1856, full bleed. Top quarter: softly glowing pale apricot evening light shining through the shoji screens, a few maple leaf silhouettes, one delicate cobweb in upper right. Middle half of image: Chasen, elderly round cream cat with white brows, tiny dark dot eyes, little green matcha foam moustache, short plain cream tail and small indigo apron, sitting ON the counter, head tilted toward us. Just as in image 1 he is gently pushing an old EMPTY cream tea bowl with dripping honey glaze toward us with one paw on its rim. A cold dark iron kettle on left with arch handle, no steam. Two stacked cushions behind him on right. Keep cat, bowl and kettle fully inside the middle half of the height. Lowest quarter completely empty calm light wooden counter surface continuing all the way to bottom edge, no panel, lines, frame, objects or decoration there. Light and airy, pale peach, muted periwinkle, light honey, cream. No dark brown or sepia wash. Match our own reference drawings precisely for this original Japanese tea house game. Clean hand-drawn 2D, even medium-weight warm dark brown outlines with rounded ends, light airy pastel flat opaque fills, at most one subtle flat shadow shape. No gradients, paper texture, cardboard, grain, painted texture, realism or 3D. No lettering, symbols, logos, numbers or watermarks.
```

## Ginger twins

2026-12-28 · Built-in image generation and editing tool `image_gen.imagegen`

Each sprite used one generation or edit. Goma’s base used Kuri’s original drawing. Each happy expression used the corresponding waiting drawing. The exports keep the original body and alpha mask and share one crop per twin.

## kuri-wait.png

1. `assets/concepts/01-cat-cast.png`
2. `assets/game/postie-wait.png`
3. `assets/game/kasa-wait.png`

`transparent_background=true`

```text
Draw Kuri, the ginger tabby kitten second from the right on the TOP row of our cast sheet (image 1), now as a single front-facing counter guest. Image 2 shows the precise desired pose, paw position, framing, straight bottom edge and rendering. Image 3 shows proportions for a guest wearing a neck accessory. Kuri has light golden ginger fur, three short rounded darker orange tabby stripes on the forehead, pink inner ears, an ivory cream blaze flowing into a cream muzzle and chest, orange shoulders with short darker orange stripes, and two cream paws. Tiny nose, two fine brown whiskers per cheek, small dark open dot eyes wide apart, little cheeky closed smile turned up a touch more on one side. A small chestnut-brown bow tie under the chin with two rounded loops and a round knot. No cape. Big broad squishy head, short chest, and two separate round smooth mitten paws resting on an invisible counter. The drawing ends in a single flat straight horizontal line at the very bottom of both paws as in image 2. No tail or lower body. Original Japanese tea-house mobile game sprite. Match the supplied game drawings exactly. Clean flat hand-drawn 2D, even medium dark chocolate brown outlines with round ends, light opaque pastel solid colors. No texture, grain, paper, brushwork, shading, gradients or glossy lighting. One single isolated character on real transparent alpha with a clear margin around the entire drawing. No background, shadow, white border, counter, objects, symbols, lettering or watermark.
```

## kuri-happy.png

1. kuri-wait.png (original generated image before export)

`transparent_background=true`

```text
Edit this one sprite in place. Change ONLY the expression. Kuri is delighted, with two closed happy upside-down U arcs replacing the dots, two small flat coral-pink oval blush marks below the eyes, and a joyful open smile with a pink tongue. Keep his chestnut bow tie. Keep every other pixel identical, especially the cat's outline, markings, eye spacing, ears, whiskers, body, neckwear, paws, flat bottom edge, pose, scale, margins and canvas. No tilt. Original Japanese tea-house mobile game sprite. Match the supplied game drawings exactly. Clean flat hand-drawn 2D, even medium dark chocolate brown outlines with round ends, light opaque pastel solid colors. No texture, grain, paper, brushwork, shading, gradients or glossy lighting. One single isolated character on real transparent alpha with a clear margin around the entire drawing. No background, shadow, white border, counter, objects, symbols, lettering or watermark.
```

## goma-wait.png

1. kuri-wait.png (original generated image before export)
2. `assets/concepts/01-cat-cast.png`

`transparent_background=true`

```text
Edit the single ginger tabby in image 1 to create his twin Goma. Image 2 is our cast sheet, Goma at the far right of the top row. Keep the exact front-facing counter framing of image 1. Change just two things. Replace the brown bow tie with a soft sage-green triangular neckerchief tied around the neck, a little side knot and two short ends. Give him a playfully sulky expression with small open dark dot eyes, two short slightly grumpy little brows sloping toward the nose, a little pursed pout and one distinctly puffed-out cheek on the viewer's right. Cute, never angry. Preserve everything else from image 1, same ginger fur, cream muzzle, three forehead stripes, striped shoulders, pink ears, whiskers, smooth cream paws, scale, pose, margins and straight horizontal bottom cut. No tail. Original Japanese tea-house mobile game sprite. Match the supplied game drawings exactly. Clean flat hand-drawn 2D, even medium dark chocolate brown outlines with round ends, light opaque pastel solid colors. No texture, grain, paper, brushwork, shading, gradients or glossy lighting. One single isolated character on real transparent alpha with a clear margin around the entire drawing. No background, shadow, white border, counter, objects, symbols, lettering or watermark.
```

## goma-happy.png

1. goma-wait.png (original generated image before export)

`transparent_background=true`

```text
Edit this one sprite in place. Change ONLY the expression. Goma is suddenly delighted, with bright open dark dot eyes with one small white glint each, and a big joyful open smile with a pink tongue. Remove the grumpy eyebrows completely, relax the puffed cheek into a smooth cream muzzle. Keep the sage-green neckerchief with knot on the right. Keep every other pixel identical, especially the cat's outline, markings, eye spacing, ears, whiskers, body, neckwear, paws, flat bottom edge, pose, scale, margins and canvas. No tilt. Original Japanese tea-house mobile game sprite. Match the supplied game drawings exactly. Clean flat hand-drawn 2D, even medium dark chocolate brown outlines with round ends, light opaque pastel solid colors. No texture, grain, paper, brushwork, shading, gradients or glossy lighting. One single isolated character on real transparent alpha with a clear margin around the entire drawing. No background, shadow, white border, counter, objects, symbols, lettering or watermark.
```

## Tea-house staff and Grandmother’s matcha truck

2026-12-28 · Built-in image generation and editing tool `image_gen.imagegen`

The two staff expressions for each cat share the same base, silhouette and crop. Sumi’s second waiting image replaces the first broad bib with a thin indigo neckerchief. Both earlier repair stages were edited directly from the finished truck. Node built-ins were used for color and alpha cleanup, compositing the edits over common body geometry, and exporting the trucks with one shared crop. The roof whisk changes angle in stage 2 and the collapsed tyre spreads beneath the fixed rear hub in stage 1.

## soba-wait.png

Attempt 1 (used)

1. `assets/concepts/light/08-new-cats-a.png`
2. `assets/game/kuri-wait.png`

`transparent_background=true`

```text
Draw Soba, the grey tabby in the bottom row second from left in image 1. Change to a front-facing tea-house staff portrait holding nothing. Warm soft grey coat with clear darker charcoal-grey tabby stripes on both sides of his face and shoulders. His white rolled Japanese headband runs across the forehead below the ears, tied off on the viewer's left with two short ends, like image 1. A small visible indigo half-apron strap across the lower chest. Focused friendly dark brown dot eyes wide apart, small determined cat smile. Use image 2 for precise pose, scale, line weight, guest framing and straight bottom edge. One cat only seen from the front at the counter, centered, broad squishy head, pink inner ears, two simple brown whiskers each side, tiny nose, short chest, two rounded mitten paws resting on an invisible edge, straight horizontal cut across the entire bottom under both paws like image 2. No tail, lower body, counter, cup, tools, objects, badges or symbols. Match our original Japanese tea-house game drawings precisely. Clean hand-drawn 2D, even medium chocolate brown outlines, light opaque pastel flat fills and at most one simple flat shadow shape per form. Absolutely no texture, grain, paper, painted brushwork, gradients or realism. Single isolated game sprite on genuine transparent alpha. Keep a clear margin around the complete silhouette. No ground, cast shadow, white border, glow, backdrop, lettering, numbers or watermark.
```

## soba-happy.png

Attempt 1 (used)

1. soba-wait.png (generated attempt 1 before export)

`transparent_background=true`

```text
Precision expression edit. Change ONLY the face of this single game sprite. Soba is pleased, with two closed happy upside-down U arcs instead of dot eyes and a joyful open smile with pink tongue. Keep the white headband, dark tabby stripes and indigo apron exactly as shown. Keep every other detail exactly the same including pose, silhouette, ears, whiskers, coat color, clothing, paws, straight bottom, scale, margins and canvas. No changes outside the face. No new elements or symbols. Match our original Japanese tea-house game drawings precisely. Clean hand-drawn 2D, even medium chocolate brown outlines, light opaque pastel flat fills and at most one simple flat shadow shape per form. Absolutely no texture, grain, paper, painted brushwork, gradients or realism. Single isolated game sprite on genuine transparent alpha. Keep a clear margin around the complete silhouette. No ground, cast shadow, white border, glow, backdrop, lettering, numbers or watermark.
```

## sumi-wait.png

Attempt 1 (superseded)

1. `assets/concepts/light/08-new-cats-a.png`
2. `assets/game/goma-wait.png`

`transparent_background=true`

```text
Draw Sumi, the third cat from the left on the top row of image 1, now as a front-facing tea-house staff portrait. Plain solid soft warm charcoal grey coat all over including both paws, bright golden amber dot eyes, calm tiny smile, thin indigo blue neckerchief tied to one side with two short ends like image 1. Keep fur a light enough mid charcoal grey so the dark chocolate outlines, tiny dark nose, mouth and whiskers stand out clearly at 80 pixels tall. Small round amber eyes should be solid dots without pupils. No stripes or patches. Use image 2 for precise pose, scale, line weight, guest framing and straight bottom edge. One cat only seen from the front at the counter, centered, broad squishy head, pink inner ears, two simple brown whiskers each side, tiny nose, short chest, two rounded mitten paws resting on an invisible edge, straight horizontal cut across the entire bottom under both paws like image 2. No tail, lower body, counter, cup, tools, objects, badges or symbols. Match our original Japanese tea-house game drawings precisely. Clean hand-drawn 2D, even medium chocolate brown outlines, light opaque pastel flat fills and at most one simple flat shadow shape per form. Absolutely no texture, grain, paper, painted brushwork, gradients or realism. Single isolated game sprite on genuine transparent alpha. Keep a clear margin around the complete silhouette. No ground, cast shadow, white border, glow, backdrop, lettering, numbers or watermark.
```

Attempt 2 (used)

1. sumi-wait.png (generated attempt 1 before export)
2. `assets/concepts/light/08-new-cats-a.png`

`transparent_background=true`

```text
Precise edit of image 1. Change ONLY the neckerchief. Remove the large blue triangular bib on the chest completely, revealing plain charcoal fur. Replace with a very thin, narrow indigo ribbon neckerchief hugging the chin with a tiny knot and two short ends on the right. Match the thinness and style of the blue neckerchief of the third cat from left on the top row in image 2. Keep the original soft charcoal cat from image 1, same amber dot eyes, smile and pose, paws resting on the straight horizontal edge. No extra objects. Match our original Japanese tea-house game drawings precisely. Clean hand-drawn 2D, even medium chocolate brown outlines, light opaque pastel flat fills and at most one simple flat shadow shape per form. Absolutely no texture, grain, paper, painted brushwork, gradients or realism. Single isolated game sprite on genuine transparent alpha. Keep a clear margin around the complete silhouette. No ground, cast shadow, white border, glow, backdrop, lettering, numbers or watermark.
```

## sumi-happy.png

Attempt 1 (used)

1. sumi-wait.png (generated attempt 2 before export)

`transparent_background=true`

```text
Precision expression edit. Change ONLY the face of this single game sprite. Sumi is happy. Replace both amber dots with thick dark chocolate brown closed happy upward arcs like inverted U shapes. Add two soft coral pink oval blush marks just below the eyes. Preserve the little calm cat smile and the thin indigo neckerchief. Excellent contrast on the charcoal fur when small. Keep every other detail exactly the same including pose, silhouette, ears, whiskers, coat color, clothing, paws, straight bottom, scale, margins and canvas. No changes outside the face. No new elements or symbols. Match our original Japanese tea-house game drawings precisely. Clean hand-drawn 2D, even medium chocolate brown outlines, light opaque pastel flat fills and at most one simple flat shadow shape per form. Absolutely no texture, grain, paper, painted brushwork, gradients or realism. Single isolated game sprite on genuine transparent alpha. Keep a clear margin around the complete silhouette. No ground, cast shadow, white border, glow, backdrop, lettering, numbers or watermark.
```

## truck-3.png

Attempt 1 (used)

1. `assets/concepts/light/05-truck.png`

`transparent_background=true`

```text
Edit our reference scene into one cutout of the same fully restored matcha truck. Keep the exact truck design, left-facing three-quarter view, big visible serving side, proportions, scale, details and perspective. Remove ALL cats from inside and outside, the drinks, bowl and kettle, and ALL scenery. Reconstruct the hidden back wheel matching the front wheel and leave the unobstructed wooden service counter empty. Empty cab with pale sky-blue glass. Keep the giant golden bamboo whisk mounted horizontally on the roof with tines on the left, its brackets, the roof rack and crate. Clean shiny warm cream and light matcha green body, rounded bumper, two round headlights, two good round wheels with cream hubs, extended blue-grey tiled awning, honey wooden service hatch, small split indigo noren with our white paw print containing one green tea leaf in the pad, and three little coral lanterns. The paw-leaf crest on the curtain is the only emblem. Preserve the simplicity and charming shapes, just a few clean highlights. Landscape format. No people, animals, sky, clouds, hills, floor, shadows beneath vehicle, labels or other logos. Match our original Japanese tea-house game drawings precisely. Clean hand-drawn 2D, even medium chocolate brown outlines, light opaque pastel flat fills and at most one simple flat shadow shape per form. Absolutely no texture, grain, paper, painted brushwork, gradients or realism. Single isolated game sprite on genuine transparent alpha. Keep a clear margin around the complete silhouette. No ground, cast shadow, white border, glow, backdrop, lettering, numbers or watermark.
```

## truck-2.png

Attempt 1 (used)

1. truck-3.png (generated attempt 1 before export)

`transparent_background=true`

```text
Edit this exact illustration IN PLACE to show the same truck at an earlier stage of repair. This is for a crossfade, keep every part in EXACTLY its original position and size, same framing, angle, cab, windows, mirror, door handle, headlights, bumpers, roof line, wooden side hatch, service counter, crate, roof rack, wheel hubs and wheelbase. Keep the transparent margins and same landscape canvas. Half repaired. Both tyres are fully round and good, and the body is clean with plain faded pale sage and ivory paint. Remove all lanterns and the entire noren and crest. Fold up the blue awning to a slim rolled strip just above the serving hatch with no extended supports. Add one neat small rectangular wooden repair patch with fasteners on the plain lower body between the two wheels. The giant golden bamboo whisk stays on its roof mounts with tines on the left but slightly crooked, handle raised a little. Keep it charming and minimal. No cats, people, objects on the counter, scenery, lettering, logos, ground or shadow. Match our original Japanese tea-house game drawings precisely. Clean hand-drawn 2D, even medium chocolate brown outlines, light opaque pastel flat fills and at most one simple flat shadow shape per form. Absolutely no texture, grain, paper, painted brushwork, gradients or realism. Single isolated game sprite on genuine transparent alpha. Keep a clear margin around the complete silhouette. No ground, cast shadow, white border, glow, backdrop, lettering, numbers or watermark.
```

## truck-1.png

Attempt 1 (used)

1. truck-3.png (generated attempt 1 before export)

`transparent_background=true`

```text
Edit this exact illustration IN PLACE to show the same truck at an earlier stage of repair. This is for a crossfade, keep every part in EXACTLY its original position and size, same framing, angle, cab, windows, mirror, door handle, headlights, bumpers, roof line, wooden side hatch, service counter, crate, roof rack, wheel hubs and wheelbase. Keep the transparent margins and same landscape canvas. Show it as first found behind a shed. Still charming, sweet and pale, long unused. Remove all lanterns and curtain and crest, awning folded away. Paint is very faded pale cream with the faintest dusty sage color and a few tiny flat soft beige dust smudges. Just the REAR tyre on the right is flat, squashed and spread at its base, hub unchanged. Keep front wheel round. One delicate visible cobweb in the upper right corner of the wooden serving hatch. A corner of soft warm ivory cloth hangs in simple folds over the right-hand end of the roof rack and down across a little of the top right of the hatch. The giant bamboo whisk stays fully visible on the left, on its mounts. No grime, distress, cracks, rust or scary details, no shed. No cats, people, objects on the counter, scenery, lettering, logos, ground or shadow. Match our original Japanese tea-house game drawings precisely. Clean hand-drawn 2D, even medium chocolate brown outlines, light opaque pastel flat fills and at most one simple flat shadow shape per form. Absolutely no texture, grain, paper, painted brushwork, gradients or realism. Single isolated game sprite on genuine transparent alpha. Keep a clear margin around the complete silhouette. No ground, cast shadow, white border, glow, backdrop, lettering, numbers or watermark.
```
