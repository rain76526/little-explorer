"""Offline picture converter (a developer tool; the game itself needs none of this).
Turns the artists' PNG files into the smaller WebP files the game loads, named <id>.webp.
    python tools/convert-art.py <kind> <source-folder> <output-folder> [--only name,name] [--prefix text]
(--prefix is put in front of the output name: area-home.png with --prefix icon. gives icon.area-home.webp)
kind:  card     longest side at most 512, alpha kept, lossy
       bg       opaque or soft-edged scene (map, living room): keeps size up to 1536 wide, lossy
       wall     wall strip: 1086 px wide (half of the 2172 source), lossy
       pattern  small tile for the water sort jars: at most 128 px, lossless (crisp edges)
       icon     small interface picture (stars, coin, lock, speaker...): at most 192 px, alpha kept, lossy
       cert     certificate badge: at most 256 px, alpha kept, lossy
       avatar   a character picture for a map place: trimmed to the drawing (transparent edge cut off), at most 256 px, lossy
       furn     a piece of furniture: trimmed to the drawing like avatar, at most 512 px on the long side, lossy
       sprite   the frames of one character (walk cycle, stand, cheer) as a set: every frame is placed on one common canvas with the
                feet on the same line and the body on the same centre line, the canvas is cut to what the frames use, and the
                height is 256 px; so frames do not jump when they are swapped
       favicon  the browser-tab picture: 64 px, PNG (WebP tab icons are not read by every browser)
Needs Pillow with WebP support. Prints each file's size and the total, and exits 1 if one is over its budget
(the same budgets as tests/unit/art-manifest.test.js)."""
import os, sys
from PIL import Image

KINDS = {
    'card':    {'max': 512,  'quality': 80, 'lossless': False, 'budget': 160 * 1024},
    'bg':      {'max': 1536, 'quality': 80, 'lossless': False, 'budget': 450 * 1024},
    'wall':    {'max': 1086, 'quality': 82, 'lossless': False, 'budget': 450 * 1024},
    'pattern': {'max': 128,  'quality': 100, 'lossless': True, 'budget': 40 * 1024},
    'icon':    {'max': 192,  'quality': 85, 'lossless': False, 'budget': 30 * 1024},
    'cert':    {'max': 256,  'quality': 85, 'lossless': False, 'budget': 40 * 1024},
    'avatar':  {'max': 256,  'quality': 85, 'lossless': False, 'budget': 40 * 1024},
    'furn':    {'max': 512,  'quality': 85, 'lossless': False, 'budget': 70 * 1024},
    'sprite':  {'max': 256,  'quality': 85, 'lossless': False, 'budget': 40 * 1024},
    'favicon': {'max': 64,   'quality': 100, 'lossless': True, 'budget': 12 * 1024, 'png': True},
}

def solid_box(im, thr=40):
    return im.getchannel('A').point(lambda v: 255 if v > thr else 0).getbbox()

def sprite_set(paths):
    # returns [(name, RGBA image)] on one common canvas, feet on one line, torso centre on one line (height 256)
    ims = [Image.open(p).convert('RGBA') for p in paths]
    info = []
    for im in ims:
        l, t, r, b = solid_box(im)
        tb = im.crop((l, t, r, t + int((b - t) * 0.55))).getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()   # head and torso rows only (legs swing)
        cx = l + (tb[0] + tb[2]) / 2.0
        info.append((l, t, r, b, cx))
    H = max(b - t for (l, t, r, b, cx) in info)
    half = max(max(cx - l, r - cx) for (l, t, r, b, cx) in info)
    W = int(round(half * 2)) + 2
    out = []
    for im, (l, t, r, b, cx) in zip(ims, info):
        canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        canvas.paste(im, (int(round(W / 2.0 - cx)), int(round(H - b))))
        out.append(canvas)
    scale = KINDS['sprite']['max'] / float(H)
    size = (max(1, round(W * scale)), KINDS['sprite']['max'])
    return [c.resize(size, Image.LANCZOS) for c in out]

def convert(kind, src, dst):
    k = KINDS[kind]
    im = Image.open(src)
    im = im.convert('RGBA')                       # palette files carry their transparency outside the bands: always go through RGBA
    if kind in ('avatar', 'furn'):
        l, t, r, b = solid_box(im, 24)
        m = int(0.03 * max(r - l, b - t))
        im = im.crop((max(0, l - m), max(0, t - m), min(im.size[0], r + m), min(im.size[1], b + m)))
    if im.getchannel('A').getextrema()[0] == 255: im = im.convert('RGB')
    w, h = im.size
    scale = min(1.0, k['max'] / float(max(w, h) if kind in ('card', 'pattern', 'icon', 'cert', 'favicon', 'avatar', 'furn') else w))
    if scale < 1.0:
        im = im.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    if k.get('png'):
        im.save(dst, 'PNG', optimize=True)
        return im.size
    kw = {'lossless': True, 'quality': 100, 'method': 6} if k['lossless'] else {'quality': k['quality'], 'method': 6}
    im.save(dst, 'WEBP', **kw)
    return im.size

def main(argv):
    args, only, prefix, k = [], None, '', 0
    while k < len(argv):                       # flags take the word after them; everything else is a plain argument
        if argv[k] == '--only': only = set(argv[k + 1].split(',')); k += 2
        elif argv[k] == '--prefix': prefix = argv[k + 1]; k += 2
        else: args.append(argv[k]); k += 1
    if len(args) != 3 or args[0] not in KINDS:
        print(__doc__); return 2
    kind, src_dir, out_dir = args
    os.makedirs(out_dir, exist_ok=True)
    total, bad, n = 0, 0, 0
    if kind == 'sprite':
        names = [f[:-4] for f in sorted(os.listdir(src_dir)) if f.lower().endswith('.png') and (not only or f[:-4] in only)]
        frames = sprite_set([os.path.join(src_dir, x + '.png') for x in names])
        for id_, im in zip(names, frames):
            dst = os.path.join(out_dir, prefix + id_ + '.webp')
            im.save(dst, 'WEBP', quality=KINDS[kind]['quality'], method=6)
            b = os.path.getsize(dst); total += b; n += 1; bad += b > KINDS[kind]['budget']
            print('%-40s %4dx%-4d %7d bytes%s' % (prefix + id_, im.size[0], im.size[1], b, '  OVER BUDGET' if b > KINDS[kind]['budget'] else ''))
        print('%d files, %d bytes (%.2f MB)' % (n, total, total / 1048576.0))
        return 1 if bad else 0
    for name in sorted(os.listdir(src_dir)):
        if not name.lower().endswith('.png'): continue
        id_ = name[:-4]
        if only and id_ not in only: continue
        dst = os.path.join(out_dir, prefix + id_ + ('.png' if KINDS[kind].get('png') else '.webp'))
        size = convert(kind, os.path.join(src_dir, name), dst)
        b = os.path.getsize(dst); total += b; n += 1
        over = b > KINDS[kind]['budget']
        bad += over
        print('%-40s %4dx%-4d %7d bytes%s' % (prefix + id_, size[0], size[1], b, '  OVER BUDGET' if over else ''))
    print('%d files, %d bytes (%.2f MB)' % (n, total, total / 1048576.0))
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
