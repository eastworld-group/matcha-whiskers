# Hana and Tsuyu

## Drawing prompts

**Hana**  
Keep Grandma’s lilac-grey tabby cap, two stripes, cream eyebrows, round glasses, coral scarf and bow, plum dress and scalloped apron. Sit her on a plump coral cushion with cream piping. Hold a little cup of green tea against her tummy with both mitten paws. Leave the air above it clear. Close only the eyes for the blink. Look down at a sky-blue scarf with crossed needles and a ball of yarn. For the nap, tip her head, lower the glasses and set the cup at her side. For the laugh, lift one paw to her cheek. When she leaves, prop a cream note with two wavy marks against the cushion and lay a red pencil beside it.

**Tsuyu**  
A quiet rain guest with cloud-blue fur, pale cheeks and belly, one slate drop on the forehead and a small smile. Round the open eyes and make them about 35% taller. Use dark blue-grey (#435d71) with one small white light in each eye. Let a soft curved lid cover only the top fifth, dipping slightly at the outer corner. Keep the closed eyes unchanged. Wrap the body in a soft blue-teal haori (#6fa9a8) with a light collar (#9cc9c4), pale rain strokes (#e0f5eb) by the hem and a round moon brooch. Keep the pale centre narrow. Lift both paws to sip. Carry a closed pale-yellow paper umbrella across the tummy on both steps.

**Rain props**  
Open the yellow paper canopy towards the viewer, seen from slightly above. Curve brown ribs down to a folded lower edge and leave a short handle showing. Make one low blue-grey puddle with a pale rim and two broken reflections.

## Method

I drew SVG paths with round joins and caps, rendered at three times the final width and height with Sharp, then downsampled to RGBA PNG. The front guide, Grandma’s two portraits and the map painting established Hana’s face and build. I sampled her ink (#5b2c1a), fur (#cdabb7 and #ffeadd), scarf (#fd9183) and dress (#c2899f). The cushion uses one fixed set of paths. Its base sits on the same ground line as Yuki, with Hana’s feet resting higher on the piping.

I used Yuki’s corresponding alpha channel for each Tsuyu frame and retained the outer ink and whiskers from the pose guides. I drew the new features, jacket and props inside that contour. The chin centres are at y 318 seated, 273 walking and 429 in chat. The two steps keep the umbrella and front paws fixed while the leading foot changes.

## Checks

I inspected the 17 pictures at native size and on one sheet with Grandma and all nine Yuki poses. All PNGs have transparent backgrounds. Every Tsuyu alpha channel and bounding box matches its Yuki counterpart. Pixel differences in the three blink pairs fall inside the eye regions only. I compared each Hana image against the cushion alone, excluding the foreground and a three-pixel antialiasing margin. All 18,237 cushion pixels common to the six masks matched.

```sh
DEVELOPER_DIR=/Library/Developer/CommandLineTools python3 tools/cat-proportions.py assets/game/tsuyu-chat-*.png
```

All three passed with tall 1.53, head 0.79, neck 0.69, body 1.01, low 0.76, ears 0.57 and rise 0.14. I compared each revised pose beside its matching Yuki frame and checked the alpha channels against the original Tsuyu frames.
