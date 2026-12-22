"""Makes the made-up hero sets the outfit tests use (tests only; the game's real pictures are in assets/art/hero).
Each set is six small PNG frames (stand, cheer, walk-1..4) drawn as a coloured doll with feet on one line, so a test
can tell the sets apart by colour and size. Run: python tests/fixtures/make-hero-fixtures.py (needs Pillow)."""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
FRAMES = ['stand', 'cheer', 'walk-1', 'walk-2', 'walk-3', 'walk-4']
# set -> (body colour, width)
SETS = {
    'boy': ((60, 120, 220), 150),
    'princess-a': ((240, 120, 190), 190),
    'princess-b': ((170, 90, 230), 200),
    'prince-a': ((220, 60, 60), 160),
    'prince-b': ((40, 160, 90), 170),
}


def frame(colour, w, name):
    h = 256
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    lean = {'walk-1': -6, 'walk-2': 0, 'walk-3': 6, 'walk-4': 0, 'cheer': 0, 'stand': 0}[name]
    d.ellipse([w // 2 - 30 + lean, 10, w // 2 + 30 + lean, 70], fill=(250, 220, 190, 255))
    d.rectangle([w // 2 - 36 + lean, 70, w // 2 + 36 + lean, 200], fill=colour + (255,))
    arm = 20 if name == 'cheer' else 0
    d.rectangle([w // 2 - 56 + lean, 80 - arm, w // 2 - 36 + lean, 150 - arm], fill=colour + (255,))
    d.rectangle([w // 2 + 36 + lean, 80 - arm, w // 2 + 56 + lean, 150 - arm], fill=colour + (255,))
    d.rectangle([w // 2 - 28, 200, w // 2 - 6, 248], fill=(60, 60, 60, 255))
    d.rectangle([w // 2 + 6, 200, w // 2 + 28, 248], fill=(60, 60, 60, 255))
    return im


for set_id, (colour, w) in SETS.items():
    out = os.path.join(HERE, 'hero', set_id)
    os.makedirs(out, exist_ok=True)
    for name in FRAMES:
        frame(colour, w, name).save(os.path.join(out, name + '.png'), optimize=True)
print('ok')
