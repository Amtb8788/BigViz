"""Pack Poly Haven surfaces and skies for the web: python -I surfaces.py <assets> <out dir>

Reads  <assets>/texture/<id>/<id>_{diff,nor_gl,arm}_1k.jpg and <assets>/sky/<id>/{<id>_2k.hdr,<id>.jpg}
Writes <out>/textures/<name>/{color,normal,arm}.webp and <out>/sky/{day,night}.webp, then prints the
numbers the engine needs: mean colour (SURFACES in src/render/surfaces.js, which also sets the
metres per tile and the target tone), sun direction
and horizon / zenith light (src/render/sky-photo.js)."""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
src, out = sys.argv[1:3]

# engine surface -> Poly Haven id
SURFACES = {
    'asphalt': 'asphalt_02',
    'paving': 'rectangular_paving',
    'pavement': 'concrete_pavement_02',
    'concrete': 'concrete_wall_008',
    'slab': 'concrete_floor_worn_001',
    'soil': 'brown_mud_dry',
    'grass': 'leafy_grass',
    'gravel': 'gravel_floor_02',
    'granite': 'granite_tile',
    'plaster': 'grey_plaster',
    'rock': 'rock_face_03',
    'epoxy': 'hangar_concrete_floor',
    'corrugated': 'corrugated_iron_02',
    'plate': 'metal_plate',
}
# source map -> (file name, size, webp quality)
MAPS = {'diff': ('color', 1024, 78), 'nor_gl': ('normal', 1024, 80), 'arm': ('arm', 512, 80)}
SKIES = {'day': ('autumn_field_puresky', 8192), 'night': ('qwantani_night_puresky', 4096)}
KEEP = 0.53  # keep the sky down to just below the horizon; the ground hides the rest
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def surface(item):
    name, pid = item
    folder = f'{out}/textures/{name}'
    os.makedirs(folder, exist_ok=True)
    for part, (target, size, quality) in MAPS.items():
        im = Image.open(f'{src}/texture/{pid}/{pid}_{part}_1k.jpg').convert('RGB')
        if part == 'diff':
            mean = np.asarray(im).reshape(-1, 3).mean(0)
        if size != im.width:
            im = im.resize((size, size), Image.LANCZOS)
        im.save(f'{folder}/{target}.webp', quality=quality, method=6)
    return name, {'mean': [round(float(v), 1) for v in mean]}


def read_hdr(path):
    """Radiance RGBE (run-length encoded scanlines) -> linear float RGB."""
    with open(path, 'rb') as f:
        while f.readline().strip():
            pass
        dims = f.readline().split()
        h, w = int(dims[1]), int(dims[3])
        data = np.frombuffer(f.read(), np.uint8)
    img = np.zeros((h, w, 4), np.uint8)
    p = 0
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(data[p])
                p += 1
                if n > 128:
                    n -= 128
                    img[y, x:x + n, c] = data[p]
                    p += 1
                else:
                    img[y, x:x + n, c] = data[p:p + n]
                    p += n
                x += n
    return img[..., :3].astype(np.float32) * np.exp2(img[..., 3:].astype(np.float32) - 136)


def rounded(v):
    return [round(float(x), 4) for x in v]


def sky(item):
    key, (sid, width) = item
    hdr = read_hdr(f'{src}/sky/{sid}/{sid}_2k.hdr')
    h, w, _ = hdr.shape
    lum = hdr @ LUMA
    y, x = np.unravel_index(np.argmax(lum), lum.shape)
    os.makedirs(f'{out}/sky', exist_ok=True)
    im = Image.open(f'{src}/sky/{sid}/{sid}.jpg').convert('RGB').resize((width, width // 2), Image.LANCZOS)
    im.crop((0, 0, width, int(width // 2 * KEEP))).save(f'{out}/sky/{key}.webp', quality=82, method=6)
    return key, {
        'keep': KEEP,
        'sun_u': round((x + .5) / w, 4),
        'sun_elevation_deg': round(90 - (y + .5) / h * 180, 2),
        'horizon': rounded(np.median(hdr[int(h * .47):int(h * .5)].reshape(-1, 3), 0)),
        'zenith': rounded(np.median(hdr[:h // 8].reshape(-1, 3), 0)),
    }


with ThreadPoolExecutor(6) as pool:
    textures = pool.map(surface, SURFACES.items())
    skies = pool.map(sky, SKIES.items())
    print(json.dumps({'textures': dict(textures), 'sky': dict(skies)}, indent=1))
