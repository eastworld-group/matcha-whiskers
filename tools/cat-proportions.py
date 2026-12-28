#!/usr/bin/env python3
"""The build of a sitting cat, in numbers. Everything is a share of the head's width, without whiskers.

  python3 tools/cat-proportions.py assets/game/*-chat-*.png    measures, and fails when a cat is built differently
  python3 tools/cat-proportions.py --guide                     draws docs/cat-guide.png, the shape to draw on
                                                               (and docs/cat-guide-plain.png, without lines)

The numbers were measured on the paintings of Mt Fuji, the river and the table (story-sunrise, -river, -under).
"""
import math
import sys
from PIL import Image, ImageDraw, ImageFilter

# What a measured drawing may have, and what the guide shows.
RULES = {
    'tall': (1.44, 1.64, 1.54),   # from the ear tips to the ground
    'head': (0.78, 0.93, 0.86),   # from the ear tips to the chin
    'neck': (0.62, 0.90, 0.76),   # the narrowest place under the head
    'body': (0.92, 1.05, 0.99),   # the widest place of the body
    'low': (0.60, 1.00, 0.80),    # how far down the body its widest place is
}
CANVAS = (640, 760)
HEAD = 460
GROUND = 748


def solid(path):
    """The silhouette without whiskers and other thin things."""
    alpha = Image.open(path).convert('RGBA').getchannel('A').point(lambda a: 255 if a > 127 else 0)
    size = max(3, round(alpha.width * 0.05) | 1)
    wide = Image.new('L', (alpha.width + 2 * size, alpha.height + 2 * size))
    wide.paste(alpha, (size, size))
    wide = wide.filter(ImageFilter.MinFilter(size)).filter(ImageFilter.MaxFilter(size))
    return wide.crop(wide.getbbox())


def measure(path):
    shape = solid(path)
    w, h = shape.size
    data = shape.tobytes()
    rows = [data[y * w:(y + 1) * w] for y in range(h)]
    rows = [row.rfind(b'\xff') - row.find(b'\xff') + 1 if b'\xff' in row else 0 for row in rows]
    neck = min(range(int(h * 0.42), int(h * 0.72)), key=lambda y: rows[y])
    head, body = max(rows[:neck]), max(rows[neck:])
    lowest = neck + max(y for y, row in enumerate(rows[neck:]) if row >= body * 0.985)
    return {'tall': h / head, 'head': neck / head, 'neck': rows[neck] / head, 'body': body / head, 'low': (lowest - neck) / (h - neck)}


def guide(path, ruled=True):
    """Head, body, ears, paws and eyes of the right size, on the canvas every talking cat has."""
    fine = 4
    image = Image.new('RGBA', (CANVAS[0] * fine, CANVAS[1] * fine), (255, 255, 255, 255 if ruled else 0))
    pen = ImageDraw.Draw(image)
    ink, middle = '#5b3a26', CANVAS[0] / 2
    want = {name: rule[2] for name, rule in RULES.items()}
    top = GROUND - want['tall'] * HEAD
    chin = top + want['head'] * HEAD
    skull = chin - 0.72 * HEAD

    def shape(points, fill):
        points = [(x * fine, y * fine) for x, y in points]
        pen.polygon(points, fill=fill)
        for x, y in points:
            pen.ellipse([x - 4.5 * fine, y - 4.5 * fine, x + 4.5 * fine, y + 4.5 * fine], fill=ink)
        pen.line(points + points[:1], fill=ink, width=9 * fine, joint='curve')

    def curve(knots, steps=24):
        """A soft closed line through these points."""
        found = []
        for k in range(len(knots)):
            a, b, c, d = (knots[(k + n) % len(knots)] for n in (-1, 0, 1, 2))
            for step in range(steps):
                t = step / steps
                found.append(tuple(0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3) for i in (0, 1)))
        return found

    def both(right):
        return right + [(2 * middle - x, y) for x, y in reversed(right)]

    at = lambda x, y: (middle + x * HEAD, y)
    oval = lambda x, y, w, h: [at(x + math.cos(n / 60 * math.tau) * w / 2, y + math.sin(n / 60 * math.tau) * h / 2 * HEAD) for n in range(60)]
    room = GROUND - chin
    edge = 5 / HEAD
    # The body: a soft pear, narrow under the chin and widest low down.
    wide = want['body'] / 2 - edge
    shape(curve(both([at(0.12, chin - 40), at(want['neck'] / 2 - 0.02, chin - 2), at(wide * 0.93, chin + room * 0.42), at(wide, chin + room * want['low']), at(wide * 0.9, GROUND - 8), at(0.2, GROUND - 5)])), '#f3dfc4')
    for way in (-1, 1):
        shape(oval(way * 0.15, GROUND - 0.09 * HEAD, 0.24, 0.16), '#fff6e6')
        shape(curve([at(way * 0.45, chin - 0.42 * HEAD), at(way * 0.435, chin - 0.62 * HEAD), at(way * 0.37, top + 7), at(way * 0.31, top + 10), at(way * 0.17, skull + 6), at(way * 0.2, chin - 0.45 * HEAD)]), '#fbe6c8')
    # The head: wider than high, but round. Never flat.
    low, high = chin - 5, skull + 5
    shape(curve(both([at(0.13, high), at(0.36, high + 0.13 * HEAD), at(0.5 - edge, chin - 0.32 * HEAD), at(0.37, low - 0.075 * HEAD), at(0.13, low)])), '#fbe6c8')
    eyes = chin - 0.32 * HEAD
    for x, y, w, h in ((-0.19, eyes, 0.062, 0.075), (0.19, eyes, 0.062, 0.075), (0, eyes + 0.065 * HEAD, 0.05, 0.03)):
        pen.polygon([(a * fine, b * fine) for a, b in oval(x, y, w, h)], fill=ink)
    if ruled:
        for y in (top, chin, GROUND):
            pen.line([(0, y * fine), (CANVAS[0] * fine, y * fine)], fill='#e0605a', width=2 * fine)
        for way in (-0.5, 0.5):
            x = at(way, 0)[0] * fine
            pen.line([(x, 0), (x, CANVAS[1] * fine)], fill='#e0605a', width=2 * fine)
    image.resize(CANVAS, Image.LANCZOS).save(path)


if __name__ == '__main__':
    if sys.argv[1:] == ['--guide']:
        guide('docs/cat-guide.png')
        guide('docs/cat-guide-plain.png', ruled=False)
        sys.exit()
    wrong = 0
    print(f"{'':26}" + ''.join(f'{name:>8}' for name in RULES))
    for path in sys.argv[1:]:
        found = measure(path)
        off = [name for name, (least, most, _) in RULES.items() if not least <= found[name] <= most]
        wrong += bool(off)
        print(f"{path.split('/')[-1][:-4]:26}" + ''.join(f"{found[name]:7.2f}{'!' if name in off else ' '}" for name in RULES))
    print('All built alike.' if not wrong else f'{wrong} of {len(sys.argv) - 1} are built differently (marked !).')
    sys.exit(1 if wrong else 0)
