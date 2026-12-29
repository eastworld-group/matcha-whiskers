# Okinawa guest and story art

## Guest study

The built-in image generator used `kumo-chat-idle.png` for this transparent study.

> Original game character studies. Three separate sitting cats in one horizontal row transparent background, match our reference Kumo exactly in silhouette proportions line weight, 2 whiskers each side, chestnut brown thick even ink, flat pastel fills. No tails, two short mitten paws touching at bottom, no arms. First elderly grumpy grey brown tabby farmer with sleepy lids small frown and mint green cotton neck towel tied at side and tiny flat straw hat between visible ears. Second smiling white orange and dark brown calico wearing turquoise wrap scattered with simple yellow and coral flowers, three small white shell necklace. Third eager cream seal point with light brown mask, brown paws, chocolate ears, blue goggles pushed up forehead and blue and white sailor stripes covering whole body. No writing or texture.

I drew the final frames in SVG paths and rendered them with Sharp at triple size before downsampling. I used the front and back cat guides and the nine Kumo frames for scale. The chat frames use Kumo’s alpha. The table poses share a chin line and paw placement, the blink swaps only the eyes, and the sip moves both paws to the bowl. The two walking poses exchange the leading foot.

- Goya has three crown stripes below a flat straw brim. A striped towel end hangs from the green knot. His mouth turns up for the closed-eye laugh.
- Umi has a dark left patch and an orange right ear. The three shells sit in the V of a turquoise wrap with alternating coral and yellow flowers.
- Nami has two glints in each open eye against a light cocoa mask. The blue goggles sit between the ears above the mask. The stripes follow the round belly.

I compared an in-memory contact sheet with Kumo, adjusted the walking collars, ear contours, whisker clearance and foot lines, then compared again.

## Story paintings

I drew each scene across one continuous canvas with SVG paths and rendered it at double size with Sharp. I checked all eight at native size and 850 px wide. The foreground occupies the indicated 1024-column side. The other side leaves 1300 columns for dialogue.

| File | Side | Drawing notes |
| --- | --- | --- |
| story-sea.png | Left | The rear views follow the sunrise painting. A broken line of dry seaweed separates the pair from the foam. |
| story-beach.png | Right | I placed the complete unflipped rig-7 on the sand in front of the stone wall, flowers and hut. No cats. |
| story-gate.png | Left | Two stone lion-cats frame Goya. Hana holds the leaf close to her shoulder above the wet path. |
| story-boat.png | Right | A single shaft of window light crosses the shed. The cloth lifts over a folded blue sail behind Goya and Hana. |
| story-paw.png | Left | A short ripple crosses one of Hana’s paws. Two splashes frame Nami and Chasen’s puffed tail curls over the dry rock. |
| story-cross.png | Right | I drew the island chain on folded paper after story-map, with four red crosses and a separate southern heart. |
| story-sail.png | Left | Five heads rise above the gunwale. The blue mainsail has three stitched patches and Hana’s shawl trails toward the stern. |
| story-towel.png | Right | A trace of green remains inside the empty bowl. Three red stitched waves sit on the folded towel beside a single coin. No cats. |

## File check

Run from the project root.

```sh
DEVELOPER_DIR=/Library/Developer/CommandLineTools python3 - <<'PY'
from pathlib import Path
from PIL import Image, ImageChops

root = Path('assets/game')
cats = 'goya umi nami'.split()
poses = 'wait wait-blink happy sip walk step chat-idle chat-idle-blink chat-happy'.split()
scenes = 'sea beach gate boat paw cross sail towel'.split()
expected = {f'{cat}-{pose}': (size, 'RGBA') for cat in cats
            for pose, size in zip(poses, [(529,560)]*4 + [(440,520)]*2 + [(640,760)]*3)}
expected.update({f'story-{s}': ((2324,1300), 'RGB') for s in scenes})
def read(name):
    return Image.open(root / (name + '.png'))
for name, spec in expected.items():
    with read(name) as im:
        im.load()
        print(name+'.png', im.size, im.mode)
        assert im.format == 'PNG' and (im.size, im.mode) == spec
        if im.mode == 'RGBA':
            pose = name.split('-', 1)[1]
            ref = read('kumo-'+pose)
            assert im.getbbox() == ref.getbbox()
            if pose.startswith('chat'):
                assert im.getchannel('A').tobytes() == ref.getchannel('A').tobytes()
for cat in cats:
    for pose, y, r in [('wait',202,27),('chat-idle',292,29)]:
        a, b = [read(cat+'-'+pose+suffix) for suffix in ['', '-blink']]
        assert a.getchannel('A').tobytes() == b.getchannel('A').tobytes()
        diff = ImageChops.difference(a.convert('RGB'), b.convert('RGB'))
        xs = [179,352] if pose == 'wait' else [229,411]
        for x in xs:
            box = (x-29,y-r,x+29,y+r)
            assert diff.crop(box).getbbox()
            diff.paste(0, box)
        assert not diff.getbbox()
assert len(expected) == 35
print('35 passed, including Kumo bounds, chat alpha and eye-only blinks.')
PY
```

## Portrait measurements

```sh
DEVELOPER_DIR=/Library/Developer/CommandLineTools python3 tools/cat-proportions.py assets/game/{goya,umi,nami}-chat*.png
```

```text
                              tall    head    neck    body     low    ears    rise
goya-chat-happy              1.53    0.79    0.67    1.01    0.76    0.57    0.14
goya-chat-idle-blink         1.53    0.79    0.67    1.01    0.76    0.57    0.14
goya-chat-idle               1.53    0.79    0.67    1.01    0.76    0.57    0.14
umi-chat-happy               1.53    0.79    0.67    1.01    0.76    0.57    0.14
umi-chat-idle-blink          1.53    0.79    0.67    1.01    0.76    0.57    0.14
umi-chat-idle                1.53    0.79    0.67    1.01    0.76    0.57    0.14
nami-chat-happy              1.53    0.79    0.67    1.01    0.76    0.57    0.14
nami-chat-idle-blink         1.53    0.79    0.67    1.01    0.76    0.57    0.14
nami-chat-idle               1.53    0.79    0.67    1.01    0.76    0.57    0.14
All built alike.
```
