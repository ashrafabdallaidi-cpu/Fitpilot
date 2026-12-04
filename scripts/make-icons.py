#!/usr/bin/env python3
"""Rebuilds every icon and the splash screen straight from assets/logo-source.jpg.

The logo is never redrawn, recoloured or re-centred: the launcher icons, favicon and splash are the picture itself,
resized. Run `python3 scripts/make-icons.py` after replacing assets/logo-source.jpg. Needs Pillow.
"""
import glob
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = Image.open(ROOT / 'assets' / 'logo-source.jpg').convert('RGB')
BG = (5, 5, 5)  # the picture's own background colour


def square(size):
    return SRC.resize((size, size), Image.LANCZOS)


def round_icon(size):
    big = size * 4
    mask = Image.new('L', (big, big), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, big - 1, big - 1), fill=255)
    out = square(size).convert('RGBA')
    out.putalpha(mask.resize((size, size), Image.LANCZOS))
    return out


def on_canvas(w, h, scale_of_short_side):
    """The picture, undistorted, centred on a canvas of its own background colour."""
    canvas = Image.new('RGB', (w, h), BG)
    side = round(min(w, h) * scale_of_short_side)
    canvas.paste(square(side), ((w - side) // 2, (h - side) // 2))
    return canvas


# Web and app-store sizes
SRC.save(ROOT / 'assets' / 'icon-only.png')
for name, size in [('icon-512', 512), ('icon-192', 192), ('apple-touch-icon', 180), ('favicon-32', 32)]:
    square(size).save(ROOT / 'public' / f'{name}.png')

# Android launcher icons: square for older phones, circular for round launchers
for density, size in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
    d = ROOT / 'native' / 'res' / f'mipmap-{density}'
    square(size).save(d / 'ic_launcher.png')
    round_icon(size).save(d / 'ic_launcher_round.png')

# Adaptive icon: Android masks the outer third, so the whole picture sits at 64% inside the safe zone.
# The layer behind it is the picture's own background colour, so the join cannot be seen.
on_canvas(432, 432, 0.64).save(ROOT / 'native' / 'res' / 'drawable-nodpi' / 'fp_icon_fg.png')
on_canvas(1024, 1024, 0.64).save(ROOT / 'assets' / 'icon-foreground.png')
(ROOT / 'native' / 'res' / 'values' / 'fp_icon.xml').write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="fp_icon_bg">#050505</color>\n</resources>\n')

# Splash: the picture at the full width (or height) of the screen
for f in glob.glob(str(ROOT / 'native' / 'res' / 'drawable*' / 'splash.png')):
    w, h = Image.open(f).size
    on_canvas(w, h, 1.0).save(f)

print('icons and splash rebuilt from assets/logo-source.jpg')
