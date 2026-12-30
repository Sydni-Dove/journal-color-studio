"""Original leopard-rosette ink map, drawn from scratch (no source image): open, broken dark rings around a
softer fill, plus small spots, scattered on a sheet that wraps. Grey: 0 = ground, 128 = fill, 255 = ring/spot."""
import sys, os, math, numpy as np
E=lambda k,d: float(os.environ.get(k,d))
from PIL import Image, ImageDraw
# Run from product-studio/: python3 tools/build_leopard_patterns.py  (needs numpy, Pillow; seeded, rebuilds the same files)
# Variants Sydni chose (2026-12-30): large = bigger rosettes, fewer; small = smaller, more; classic = fewer little dots.
VARIANTS = {"large": {"SCALE": "1.35", "MIND": "200"}, "small": {"SCALE": "0.75", "MIND": "112"}, "classic": {"SPOTS": "0.6"}}
if len(sys.argv) < 2:
    import subprocess
    for name, env in VARIANTS.items():
        subprocess.run([sys.executable, __file__, f"src/design-library/assets/pattern-leopard-{name}.png"], env={**os.environ, **env}, check=True)
        Image.open(f"src/design-library/assets/pattern-leopard-{name}.png").crop((0, 0, 1856, 1856)).resize((160, 160), Image.LANCZOS).save(f"src/design-library/assets/thumbs/pattern-leopard-{name}.png", optimize=True)
    sys.exit(0)
OUT = sys.argv[1]
rng = np.random.default_rng(11)
W, H, S = 1856, 2560, 2          # final size, supersampling
w, h = W * S, H * S
img = Image.new("L", (w, h), 0); d = ImageDraw.Draw(img)
def noisy(r, n=5):
    ph = rng.uniform(0, 2 * math.pi, n); am = rng.uniform(0.03, 0.10, n) / np.arange(1, n + 1) ** 0.6
    return lambda t: r * (1 + sum(a * math.sin((k + 2) * t + p) for k, (a, p) in enumerate(zip(am, ph))))
def poly(cx, cy, pts, val):
    for ox in (-w, 0, w):
        for oy in (-h, 0, h):
            q = [(x + cx + ox, y + cy + oy) for x, y in pts]
            if max(x for x, _ in q) < 0 or min(x for x, _ in q) > w or max(y for _, y in q) < 0 or min(y for _, y in q) > h: continue
            d.polygon(q, fill=val)
def blob(r, sx=1.0, sy=1.0, rot=0.0, n=60):
    f = noisy(r); c, s = math.cos(rot), math.sin(rot)
    out = []
    for i in range(n):
        t = 2 * math.pi * i / n; rr = f(t); x, y = rr * math.cos(t) * sx, rr * math.sin(t) * sy
        out.append((x * c - y * s, x * s + y * c))
    return out
def arc(R, th, a0, a1, sx, sy, rot, n=40):
    fo, fi = noisy(R), noisy(R - th)
    c, s = math.cos(rot), math.sin(rot)
    ts = np.linspace(a0, a1, n)
    taper = lambda u: min(1, 4 * min(u, 1 - u) + 0.35)
    outer, inner = [], []
    for i, t in enumerate(ts):
        u = i / (n - 1); ro, ri = fo(t), fo(t) - (fo(t) - fi(t)) * taper(u)
        mid = (ro + ri) / 2; half = (ro - ri) / 2
        for rr, L in ((mid + half, outer), (mid - half, inner)):
            x, y = rr * math.cos(t) * sx, rr * math.sin(t) * sy
            L.append((x * c - y * s, x * s + y * c))
    return outer + inner[::-1]
# rosette centres: dart throwing on the torus
cells, minD = [], E("MIND",150) * S
for _ in range(20000):
    p = rng.uniform(0, 1, 2) * (w, h)
    if all(min(abs(p[0] - q[0]), w - abs(p[0] - q[0])) ** 2 + min(abs(p[1] - q[1]), h - abs(p[1] - q[1])) ** 2 > minD ** 2 for q in cells): cells.append(p)
for cx, cy in cells:
    R = rng.uniform(52, 74) * E("SCALE",1) * S; th = R * rng.uniform(0.34, 0.46) * E("TH",1); rot = rng.uniform(0, math.pi)
    sx, sy = 1.0, rng.uniform(0.72, 1.0)
    # fill: slightly off-centre, sometimes peeking out of the ring (as leopard rosettes do)
    fo = rng.uniform(0, 0.28) * R; fa = rng.uniform(0, 2 * math.pi)
    poly(cx + fo * math.cos(fa), cy + fo * math.sin(fa), blob((R - th) * rng.uniform(0.95, 1.2) * E("FILL",1), sx, sy, rot), 128)
    # ring: 1–3 gaps
    gaps = sorted(rng.uniform(0, 2 * math.pi, rng.integers(1, 4)))
    start = rng.uniform(0, 2 * math.pi)
    cuts = [start + g for g in gaps] + [start + gaps[0] + 2 * math.pi]
    for a, b in zip(cuts[:-1], cuts[1:]):
        gap = rng.uniform(0.35, 0.75)
        if b - a - gap > 0.5: poly(cx, cy, arc(R, th, a + gap / 2, b - gap / 2, sx, sy, rot), 255)
# small solid spots in the gaps
spots = 0
for _ in range(40000):
    if spots > len(cells) * E("SPOTS",2.2): break
    p = rng.uniform(0, 1, 2) * (w, h)
    if all(min(abs(p[0] - q[0]), w - abs(p[0] - q[0])) ** 2 + min(abs(p[1] - q[1]), h - abs(p[1] - q[1])) ** 2 > (95 * E("SCALE",1) * S) ** 2 for q in cells):
        poly(p[0], p[1], blob(rng.uniform(9, 20) * S, 1, rng.uniform(0.6, 1), rng.uniform(0, math.pi), 24), 255); spots += 1
img.resize((W, H), Image.LANCZOS).save(OUT, optimize=True)
print(len(cells), spots)
