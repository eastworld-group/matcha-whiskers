# Every day at four

I drew rounded SVG paths with brown outlines and flat colour. Sharp reduced the new drawings from triple size. I kept the original pixels for the terrace floors and used the existing stand and truck as bases. All coordinates below start at the top left of the full PNG, including any clear margin. A foot is the placement point, which can fall below the last painted pixel.

## Chiyo and Mugi

I used the 640 × 760 front and back cat guides for the ears, cheeks, low belly and two mitten paws. I matched Sasa and Ringo for the view over the table and the sideways step, with Kiku as a colour reference.

**Chiyo** counts with a little open smile. Let both ears poke through a low straw hat. Taper the ends of the brim, leave a grey cap below it and tie the green cloth under her chin. Show the straps on the lilac apron and just a few leaves over her shoulder. Turn the basket into view when she walks.

**Mugi** has one raised brow, sandy stripes, oversized ears and a cream sash slipping sideways on his green coat. Keep the warm white paws close to his tummy. On the first sip, tip the cup down, spread his ears sideways and squeeze his eyes, cheeks and mouth together.

| Poses for both cats | Frame | Foot in pixels | Origin |
| --- | --- | --- | --- |
| `chat-idle`, `chat-idle-blink`, `chat-happy`, `chat-sad` | 640 × 760 | 320, 760 | 0.5, 1 |
| `wait`, `wait-blink`, `happy`, `sad`, `sip` | 529 × 560 | 264.5, 560 | 0.5, 1 |
| `walk`, `step` | 440 × 520 | 220, 512.2 | 0.5, 0.985 |

All eight chat paintings pass `tools/cat-proportions.py`. Chiyo measures 1.53 head widths tall and Mugi 1.55. Each blink changes only the eyes.

The wait pictures put the eyes at (180, 194) and (349, 194). Chiyo’s eyes are 28 px wide and Mugi’s are 44 px. In the form used by `src/config/eyes.ts` these are

```ts
  chiyo: { left: { x: 0.3403, y: 0.3464 }, right: { x: 0.6597, y: 0.3464 }, size: 0.0529 },
  mugi: { left: { x: 0.3403, y: 0.3464 }, right: { x: 0.6597, y: 0.3464 }, size: 0.0832 },
```

## Two leaves and a bud

| Picture | Frame | Placement in pixels | Drawing |
| --- | --- | --- | --- |
| `spring` | 260 × 219 | Foot 130, 219 | Float the two leaves and pale bud on the foam in the honey-glazed chestnut bowl. |
| `spring-branch` | 520 × 300 | Foot 260, 300 | Bend the wood over the bowl. Leave three short green joints among the older leaves. |
| `spring-shoot` | 120 × 160 | Foot 60, 160 | Stagger the leaves on a short stem. The painted stem ends at (60, 144) before the clear margin. |
| `spring-leaf` | 120 × 110 | Centre 60, 55 | Fan the picked pair out with the bud between them. |
| `spring-twig` | 220 × 220 | Centre 110, 110 | Tilt the shoot and thicken the outline for the button. |
| `teadumpling` | 380 × 340 | Foot 190, 340 | Lay three green dumplings on a short stick across a cream saucer. |
| `teadumpling-0` to `teadumpling-3` | 420 × 360 | Foot 210, 360 | Reuse the empty zunda stand, inset slightly for the clear border. Add the centre stick first, then the left and right sticks. |

At original size put the visible stems at (109, 180), (254, 140) and (400, 165) on the branch. With a bottom-centre origin place the three full shoot frames at (109, 196), (254, 156) and (400, 181). The tips reach 132 px above the visible stem ends.

## The shop

Every shop picture is 300 × 300 with centre (150, 150) and bottom middle (150, 300).

- **basket-1 to basket-4** — Start with a shallow wicker basket. Add a carrying hoop, then a green grip and cloth band with the first leaves. Fill the last basket and tie a coral bow above an indigo flower band.
- **doorbell-1 to doorbell-4** — Polish the spotted copper bell to brass. Give the gold bell a bow, a flower and a red clapper. Hang Kumo’s big round bell beside it by its coral cord.
- **ladder-1 to ladder-4** — Straighten the uneven rungs. Add bolts and feet, then back legs and a broad top step. Hang a flowered cloth and a pot of tea leaves on the indigo ladder.
- **menu-board** — Paint the shoot, the bowl and a dumpling stick above six empty hooks. Their round mounts are at x = 80, 150 and 220 in rows y = 138 and 193.

## Places

All six paintings are opaque 2000 × 1000 RGB with the usual top centre (1000, 0). The curb begins at y = 449. I used the boards from `wide-sendai`, `wide-sendai-night` and `wide-yame-rain` for the corresponding light. The points below are fractions of the full painting, before the camera crops it.

**wide-uji and wide-uji-night** share the same long rounded tea rows, two-leaf shoots and little drying shed. Bring the morning sun low between the hills. At night put a crescent in its place and leave the rows dark. The eight points mark the centres of the lamp shades, climbing the left hill and descending the right. The preview uses 34 × 40 shades and extends each pole 45 px below its centre.

| Lamp | x | y |
| --- | ---: | ---: |
| 1 | 0.2315 | 0.344 |
| 2 | 0.2910 | 0.301 |
| 3 | 0.3500 | 0.270 |
| 4 | 0.4085 | 0.252 |
| 5 | 0.5970 | 0.251 |
| 6 | 0.6590 | 0.277 |
| 7 | 0.7170 | 0.297 |
| 8 | 0.7730 | 0.320 |

**wide-hill** bends the tree over the valley on the left. Follow the stream and the little bridge to the blue tiled roof and indigo curtain. Light two windows in each of four cottages, saving the two at home for last. Centre a 14 × 12 rectangle in each cottage pane and a 20 × 16 rectangle at home.

| Window | x | y |
| --- | ---: | ---: |
| 1 | 0.2595 | 0.281 |
| 2 | 0.2755 | 0.281 |
| 3 | 0.3675 | 0.266 |
| 4 | 0.3835 | 0.266 |
| 5 | 0.7745 | 0.262 |
| 6 | 0.7585 | 0.262 |
| 7 | 0.6650 | 0.281 |
| 8 | 0.6490 | 0.281 |
| 9 | 0.5210 | 0.296 |
| 10 | 0.5610 | 0.296 |

**wide-porch-rain, wide-porch and wide-porch-night** use one drawing looking out from the house. Reverse the garden view so the red maple and koi pond are on the right. Lead the stepping stones to the gate from `wide-hills`. Keep the porch posts at the far edges. The garden reference in this checkout is `garden-back` with `garden-maple`, `garden-pond` and `garden-lantern`. Cool the colours and put little rings on the pond in rain. Warm the stone lantern at night.

## The new paint

**rig-new, rig-new-blue and rig-new-cherry** use the 900 × 620 frame of `rig-8`, foot (450, 620). Keep its whisk, curtains, pennants, gold trim and exact alpha channel. That leaves the same four clear columns on the right of the bumper. All other new cutouts have at least eight clear pixels on every side.

Repaint the lower body spring green `#70b47d`, evening blue `#5e90c2` or cherry rose `#dd7d90`. Set a wooden sign above the centre post with Chasen in his indigo apron holding a bamboo whisk. Keep the old indigo `#4c6192` in a small patch above the bamboo step, roughly (367, 463) to (481, 490). The patch is blank in all three PNGs.

| Print | Centre in pixels | x share | y share | Suggested box |
| --- | --- | ---: | ---: | --- |
| First | 391, 476 | 0.4344 | 0.7677 | 22 × 20 |
| Smaller | 424, 478 | 0.4711 | 0.7710 | 17 × 16 |
| Chasen | 457, 476 | 0.5078 | 0.7677 | 21 × 20 |
