"""Pack the avatar textures into one atlas per person: python -I people.py <assets>/people <out dir>
Cells must match CELL in people.mjs."""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw

src, out = sys.argv[1:3]
PEOPLE = {'worker-a': 'Construction_Male_01', 'worker-b': 'Construction_Male_04', 'guard': 'Security_Male_01',
          'office-m': 'Business_Male_01', 'office-f': 'Business_Female_01'}
CELL = {'body': (0, 0, .5, 1), 'head': (.5, 0, .375, .75), 'helmet': (.5, .75, .25, .25),
        'tools': (.75, .75, .125, .25), 'equipment': (.5, .75, .25, .25), 'opacity': (.875, 0, .125, .25), 'vest': (.875, .25, .125, .375)}
VEST = ('worker-a', 'worker-b')


def vest(w, h):
    """Reflective vest: white cloth (the shader tints it), silver bands, dark front zip."""
    im = Image.new('RGBA', (w, h), (245, 245, 245, 255))
    d = ImageDraw.Draw(im)
    band = lambda box: d.rectangle([round(box[0] * w), round(box[1] * h), round(box[2] * w), round(box[3] * h)], fill=(178, 182, 186, 255))
    for y in (.52, .76):
        band((0, y, 1, y + .075))
    for x in (.36, .64, .14, .86):
        band((x - .018, 0, x + .018, .52))
    d.rectangle([round(.494 * w), 0, round(.506 * w), h], fill=(60, 60, 60, 255))
    return im


def pack(pid, name, kind, w, h, quality):
    d = f'{src}/{name}'
    base = (128, 128, 255, 255) if kind == 'normal' else (90, 90, 90, 255)
    sheet = Image.new('RGBA', (w, h), base)
    for f in sorted(os.listdir(d)):
        if not f.endswith(f'_{kind}.tga'):
            continue
        x, y, cw, ch = CELL[f.split('_')[1]]
        im = Image.open(f'{d}/{f}').convert('RGBA').resize((round(cw * w), round(ch * h)), Image.LANCZOS)
        if '_opacity_' not in f:
            im.putalpha(255)
        sheet.paste(im, (round(x * w), round(y * h)))
    if kind == 'color' and pid in VEST:
        x, y, cw, ch = CELL['vest']
        sheet.paste(vest(round(cw * w), round(ch * h)), (round(x * w), round(y * h)))
    if kind == 'normal':
        sheet = sheet.convert('RGB')
    p = f'{out}/{pid}{"-n" if kind == "normal" else ""}.webp'
    sheet.save(p, quality=quality, alpha_quality=90, method=6)
    return f'{p} {os.path.getsize(p) // 1024} KB'


os.makedirs(out, exist_ok=True)
with ThreadPoolExecutor(6) as ex:
    jobs = [ex.submit(pack, i, n, k, w, h, q) for i, n in PEOPLE.items() for k, w, h, q in (('color', 2048, 1024, 84), ('normal', 1024, 512, 82))]
    for j in jobs:
        print(j.result())
