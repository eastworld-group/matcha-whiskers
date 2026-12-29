#!/usr/bin/env python3
"""The build of a sitting cat, in numbers. Everything is a share of the head's width, without whiskers.

  python3 tools/cat-proportions.py assets/game/*-chat-*.png    measures, and fails when a cat is built differently

The numbers were measured on the paintings of Mt Fuji, the river and the table (story-sunrise, -river, -under).
"""
import sys
from PIL import Image, ImageFilter

# The least, the most, and the best.
RULES = {
    'tall': (1.44, 1.64, 1.54),   # from the ear tips to the ground
    'head': (0.78, 0.93, 0.86),   # from the ear tips to the chin
    'neck': (0.62, 0.90, 0.76),   # the narrowest place under the head
    'body': (0.92, 1.05, 0.99),   # the widest place of the body
    'low': (0.55, 0.90, 0.74),    # how far down the body its widest place is
    'ears': (0.48, 0.68, 0.57),   # from one ear tip to the other
    'rise': (0.09, 0.20, 0.14),   # how far the ears stand above the skull between them
}


# The canvas of a talking cat. The game sizes it by the canvas, so the head has to fill the same room in it.
CANVAS = (640, 760)
HEAD = (448, 472)
GROUND = (744, 752)
# A wide hat behind the head is not part of the cat: left of the first and right of the second column, above that row, nothing is measured.
BRIMS = {'fuku': (128, 512, 206)}


def solid(path):
    """The silhouette without whiskers and other thin things, and where its lowest point is in the picture."""
    alpha = Image.open(path).convert('RGBA').getchannel('A').point(lambda a: 255 if a > 127 else 0)
    brim = BRIMS.get(path.split('/')[-1].split('-')[0])
    if brim:
        left, right, low = brim
        alpha.paste(0, (0, 0, left, low))
        alpha.paste(0, (right, 0, alpha.width, low))
    size = max(3, round(alpha.width * 0.05) | 1)
    wide = Image.new('L', (alpha.width + 2 * size, alpha.height + 2 * size))
    wide.paste(alpha, (size, size))
    wide = wide.filter(ImageFilter.MinFilter(size)).filter(ImageFilter.MaxFilter(size))
    box = wide.getbbox()
    return wide.crop(box), box[3] - size, alpha.size


def measure(path):
    shape, ground, canvas = solid(path)
    w, h = shape.size
    data = shape.tobytes()
    rows = [data[y * w:(y + 1) * w] for y in range(h)]
    rows = [row.rfind(b'\xff') - row.find(b'\xff') + 1 if b'\xff' in row else 0 for row in rows]
    neck = min(range(int(h * 0.42), int(h * 0.72)), key=lambda y: rows[y])
    head, body = max(rows[:neck]), max(rows[neck:])
    # The ear tips are the highest points left and right, and the skull is the lowest edge between them.
    edge = [next((y for y in range(h) if data[y * w + x]), h) for x in range(w)]
    left = min(range(w // 2), key=lambda x: edge[x])
    right = min(range(w - 1, w // 2, -1), key=lambda x: edge[x])
    left, right = (left + max(x for x in range(w // 2) if edge[x] == edge[left])) / 2, (right + min(x for x in range(w // 2 + 1, w) if edge[x] == edge[right])) / 2
    between = max(edge[int(left):int(right) + 1])
    lowest = neck + max(y for y, row in enumerate(rows[neck:]) if row >= body * 0.985)
    placed = canvas == CANVAS and HEAD[0] <= head <= HEAD[1] and GROUND[0] <= ground <= GROUND[1]
    return {'placed': placed, 'canvas': canvas, 'head px': head, 'ground px': ground, 'tall': h / head, 'head': neck / head, 'neck': rows[neck] / head, 'body': body / head, 'low': (lowest - neck) / (h - neck),
            'ears': (right - left) / head, 'rise': (between - (edge[int(left)] + edge[int(right)]) / 2) / head}


if __name__ == '__main__':
    wrong = 0
    print(f"{'':26}" + ''.join(f'{name:>8}' for name in RULES))
    for path in sys.argv[1:]:
        found = measure(path)
        off = [name for name, (least, most, _) in RULES.items() if not least <= found[name] <= most]
        wrong += bool(off) or not found['placed']
        print(f"{path.split('/')[-1][:-4]:26}" + ''.join(f"{found[name]:7.2f}{'!' if name in off else ' '}" for name in RULES)
              + ('' if found['placed'] else f" canvas {found['canvas'][0]} x {found['canvas'][1]}, head {found['head px']} wide, ground at {found['ground px']}!"))
    print('All built alike.' if not wrong else f'{wrong} of {len(sys.argv) - 1} are built differently (marked !).')
    sys.exit(1 if wrong else 0)
