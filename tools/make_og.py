#!/usr/bin/env python3
"""Image de partage (aperçu WhatsApp, réseaux) : logo koala + « kindayz ». Usage : python3 tools/make_og.py"""
import math, pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, H, S = 1200, 630, 3  # S : suréchantillonnage pour des traits lisses
FONTS = "/System/Library/Fonts/Supplemental/"
font = lambda name, size: ImageFont.truetype(FONTS + name, size * S)

img = Image.new("RGB", (W * S, H * S), "#311321")
glow = Image.new("RGB", (W * S, H * S), "#311321")
ImageDraw.Draw(glow).ellipse([700 * S, -80 * S, 1420 * S, 600 * S], fill="#7a3a55")
img = Image.blend(img, glow.filter(ImageFilter.GaussianBlur(120 * S)), 0.9)
d = ImageDraw.Draw(img)

def koala(x, y, k, color):
    """Tête de koala du logo (koala.svg, cadre 81×52), tracée à l'échelle k."""
    w = max(1, round(2.7 * k))
    P = lambda px, py: (x + px * k, y + py * k)
    def cubic(p0, p1, p2, p3, n=40):
        return [P(*[(1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * e for a, b, c, e in zip(p0, p1, p2, p3)]) for t in [i / n for i in range(n + 1)]]
    head = cubic((40.7, 4), (58, 4), (67, 16), (67, 30)) + cubic((67, 30), (67, 43), (56, 48), (40.7, 48)) + cubic((40.7, 48), (25, 48), (14.5, 43), (14.5, 30)) + cubic((14.5, 30), (14.5, 16), (23, 4), (40.7, 4))
    def arc(a, b, r, sweep):
        # Grand arc de cercle de rayon r entre a et b (comme la commande A du SVG).
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        dx, dy = b[0] - a[0], b[1] - a[1]; dist = math.hypot(dx, dy)
        h = math.sqrt(max(r * r - (dist / 2) ** 2, 0)); s = 1 if sweep else -1
        cx, cy = mx + s * h * dy / dist, my - s * h * dx / dist
        a0, a1 = math.atan2(a[1] - cy, a[0] - cx), math.atan2(b[1] - cy, b[0] - cx)
        if sweep:
            while a1 < a0: a1 += 2 * math.pi
        else:
            while a1 > a0: a1 -= 2 * math.pi
        return [P(cx + r * math.cos(a0 + (a1 - a0) * i / 60), cy + r * math.sin(a0 + (a1 - a0) * i / 60)) for i in range(61)]
    for line in (head, arc((23.5, 6), (10.5, 26.5), 12.6, False), arc((57.5, 6), (70.5, 26.5), 12.6, True)):
        d.line(line, fill=color, width=w, joint="curve")
        for p in (line[0], line[-1]): d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=color)
    d.ellipse([*P(35.5, 23.2), *P(45.5, 39.2)], outline=color, width=w)
    for ex in (28, 53): d.ellipse([*P(ex - 2.7, 21.5), *P(ex + 2.7, 26.9)], fill=color)

koala(92 * S, 150 * S, 2.5 * S, "#ffffff")
d.text((312 * S, 142 * S), "kindayz", font=font("Arial Rounded Bold.ttf", 108), fill="#ffffff")
d.text((94 * S, 318 * S), "Le CV du lien", font=font("Georgia.ttf", 38), fill="#e9bec8")
d.text((94 * S, 400 * S), "Vos proches vous présentent.", font=font("Georgia.ttf", 46), fill="#ffffff")
d.text((94 * S, 470 * S), "L’alternative aux applications de rencontre", font=font("Georgia.ttf", 30), fill="#e9bec8")
img.resize((W, H), Image.LANCZOS).save(ROOT / "dist" / "og-kindayz.png", optimize=True)
print("ok", (ROOT / "dist" / "og-kindayz.png").stat().st_size)
