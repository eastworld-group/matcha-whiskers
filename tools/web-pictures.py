#!/usr/bin/env python3
"""Makes the small WebP copies that the game loads from the painted PNG files.

Run `python3 tools/web-pictures.py` after adding or changing a picture in assets/game. Needs Pillow.
Each copy is lossless when that is smaller, otherwise at high quality. assets/web/index.json remembers
which painting each copy was made from, so a test can tell when one is out of date.
A talking cat that is built differently from the others (see docs/cat-proportions.md) is refused.
"""
import hashlib, io, json, pathlib, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE, TARGET = ROOT / 'assets/game', ROOT / 'assets/web'
INDEX = TARGET / 'index.json'
TALKING = re.compile(r'^(grandma|tetsu|take)-|-chat-')


def encode(path: pathlib.Path) -> bytes:
    image = Image.open(path)
    image = image.convert('RGBA' if 'A' in image.mode or 'transparency' in image.info else 'RGB')
    results = []
    for options in ({'lossless': True, 'quality': 90}, {'quality': 90, 'alpha_quality': 100}):
        out = io.BytesIO()
        image.save(out, 'WEBP', method=6, **options)
        results.append(out.getvalue())
    return min(results, key=len)


def main() -> None:
    TARGET.mkdir(exist_ok=True)
    known = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    now = {path.stem: hashlib.sha1(path.read_bytes()).hexdigest() for path in sorted(SOURCE.glob('*.png'))}
    todo = [name for name, mark in now.items() if known.get(name) != mark or not (TARGET / f'{name}.webp').exists()]
    talking = [str(SOURCE / f'{name}.png') for name in todo if TALKING.search(name)]
    if talking and subprocess.run([sys.executable, str(ROOT / 'tools/cat-proportions.py'), *talking]).returncode:
        sys.exit('Nothing was made. Redraw the marked cats first.')
    with ThreadPoolExecutor() as pool:
        for name, data in zip(todo, pool.map(lambda one: encode(SOURCE / f'{one}.png'), todo)):
            (TARGET / f'{name}.webp').write_bytes(data)
    for path in TARGET.glob('*.webp'):
        if path.stem not in now:
            path.unlink()
    INDEX.write_text(json.dumps(now, indent=1) + '\n')
    size = lambda folder, kind: sum(path.stat().st_size for path in folder.glob(kind)) // 1024
    print(f'{len(todo)} made. {len(now)} pictures: {size(SOURCE, "*.png")} KB painted, {size(TARGET, "*.webp")} KB for the web.')


main()
