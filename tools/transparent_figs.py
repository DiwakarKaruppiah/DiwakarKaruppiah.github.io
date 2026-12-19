"""Make transparent versions of the white-background research figures.

For each figure it writes two WebP files next to the original JPG:
  <name>-t.webp       white background removed, original colours (light theme)
  <name>-t-dark.webp  same, with thin black text and lines recoloured to the page ink (dark theme)

How it works:
  - The background is the near-white area connected to the image edges, plus small white
    holes enclosed by dark strokes (the insides of letters such as o, e, a).
  - A 2 px band around the background is "colour-to-alpha"-unmixed against white, so
    anti-aliased edges blend into any page colour without a white fringe.
  - For the dark variant, only thin dark strokes (text, leader lines) are recoloured;
    large dark shapes (shaded sides of objects) stay as they are.

Run: python tools/transparent_figs.py
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIGS = ['llzo-cell-schematic', 'lnco-3in1', 'geo2-ballmill']
INK_DARK = np.array([246, 245, 241], dtype=np.float32)  # --ink in the dark theme


def process(name):
    src = os.path.join(ROOT, 'assets', 'research', name + '.jpg')
    rgb = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    h, w, _ = rgb.shape
    mn, mx = rgb.min(2), rgb.max(2)
    luma = rgb @ np.array([0.299, 0.587, 0.114], dtype=np.float32)

    # 1. background: near-white, low-saturation pixels connected to the border
    whiteish = (mn > 215) & ((mx - mn) < 35)
    lab, n = ndi.label(whiteish)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, border[border > 0])

    # 2. enclosed white areas: large ones (zoom wedges, insides of outlines) are background;
    #    small ones count only when mostly surrounded by dark pixels (letter counters),
    #    so specular highlights inside shaded objects stay white
    dark = luma < 110
    sizes = ndi.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1))
    for i, sz in enumerate(sizes, start=1):
        if i in border:
            continue
        if sz > 4000:
            bg |= lab == i
            continue
        comp = lab == i
        ring = ndi.binary_dilation(comp, iterations=2) & ~comp
        if ring.sum() and ((luma[ring] < 170).mean() > 0.5):
            bg |= comp

    # 3. alpha: 0 on background, colour-to-alpha (against white) in a 2 px edge band
    alpha = np.ones((h, w), dtype=np.float32)
    alpha[bg] = 0.0
    band = ndi.binary_dilation(bg, iterations=2) & ~bg
    a_band = np.clip((255.0 - mn[band]) / 255.0, 0.0, 1.0)
    a_band = np.clip(a_band * 1.15, 0.0, 1.0)
    alpha[band] = a_band
    out = rgb.copy()
    safe = np.maximum(alpha[band], 1e-3)[:, None]
    out[band] = np.clip(255.0 - (255.0 - rgb[band]) / safe, 0, 255)

    def save(arr, a, suffix):
        im = np.dstack([arr, a * 255.0]).round().clip(0, 255).astype(np.uint8)
        path = os.path.join(ROOT, 'assets', 'research', name + suffix + '.webp')
        Image.fromarray(im, 'RGBA').save(path, quality=92, alpha_quality=100, method=6)
        return path

    p1 = save(out, alpha, '-t')

    # 4. dark variant: thin, dark, neutral strokes -> ink colour
    sat = (out.max(2) - out.min(2))
    luma2 = out @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    stroke = (luma2 < 85) & (sat < 45) & (alpha > 0.05)
    stroke &= ~ndi.binary_dilation(sat > 70, iterations=2)  # leave coloured text (e.g. purple) alone
    thick = ndi.binary_opening(stroke, structure=np.ones((11, 11)))
    thin = stroke & ~ndi.binary_dilation(thick, iterations=1)
    dk = out.copy()
    # keep the stroke's darkness as a blend factor so anti-aliasing stays smooth
    t = np.clip((140.0 - luma2[thin]) / 140.0, 0.0, 1.0)[:, None]
    dk[thin] = dk[thin] * (1 - t) + INK_DARK * t
    p2 = save(dk, alpha, '-t-dark')
    for p in (p1, p2):
        print(os.path.relpath(p, ROOT), round(os.path.getsize(p) / 1024), 'KB')


if __name__ == '__main__':
    for f in FIGS:
        process(f)
