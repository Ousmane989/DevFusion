"""Vectorise outils/logo-vita.jpg et découpe l'arbre en parties animables -> outils/logo.json
   pip install numpy pillow scipy scikit-image potracer ; python outils/tracer-logo.py"""
import json, heapq, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.morphology import skeletonize, disk, opening
import potrace

ICI = Path(__file__).parent
Z = 3                                     # suréchantillonnage avant tracé
U, AXE, HAUT = 1.11, 1024, 446            # pixels du logo -> repère du SVG (0 0 600 960)
ux = lambda x: (x - AXE) * U + 300
uy = lambda y: (y - HAUT) * U + 12
im = Image.open(ICI / 'logo-vita.jpg').convert('L')
net = np.array(im)
for x, y in ((976, 1110), (1060, 1207)):   # deux bavures grises du fichier JPEG, dans les racines
    z = net[y - 12:y + 12, x - 12:x + 12]; z[z > 55] = 255
im = Image.fromarray(net)
X0, Y0, X1, Y1 = 740, 430, 1310, 1310
vue = im.crop((X0, Y0, X1, Y1))
noir = np.asarray(vue) < 110
fin = np.asarray(nd.gaussian_filter(np.asarray(vue.resize((vue.width * Z, vue.height * Z), Image.LANCZOS)).astype(float), 1.5)) < 110
gros = lambda m: np.kron(m, np.ones((Z, Z), bool))

def trace(m, ox=0, oy=0, tol=1.6):
    d = ''
    f = lambda p: f'{round(ux(p.x / Z + X0) - ox, 1):g} {round(uy(p.y / Z + Y0) - oy, 1):g}'
    for c in potrace.Bitmap(~m).trace(turdsize=30, alphamax=1.1, opttolerance=tol):
        d += 'M' + f(c.start_point)
        for s in c.segments:
            d += f'L{f(s.c)}L{f(s.end_point)}' if s.is_corner else f'C{f(s.c1)} {f(s.c2)} {f(s.end_point)}'
        d += 'Z'
    return d

L, n = nd.label(noir, np.ones((3, 3)))
aires = nd.sum(noir, L, range(1, n + 1))
corps = L == 1 + int(np.argmax(aires))
yy, xx = np.mgrid[:noir.shape[0], :noir.shape[1]]
autres = [i for i in range(1, n + 1) if aires[i - 1] > 200 and not (L == i)[corps].any()]
fourche = min(autres, key=lambda i: abs(xx[L == i].mean() + X0 - AXE) + abs(yy[L == i].mean() + Y0 - 535))
feuilles = [i for i in autres if i != fourche]

# ---- cœur : bande le long du contour extérieur
bas = nd.binary_fill_holes(corps & (yy + Y0 > 936))
d = nd.distance_transform_edt(np.pad(bas, 1))[1:-1, 1:-1]
Yp = yy + Y0
largeur = np.interp(Yp, [1040, 1200, 1289], [19, 13, 9])
anneau = corps & bas & (d <= largeur) & (np.abs(xx + X0 - AXE) > np.where(Yp < 1000, 62, 0)) & (Yp > 936)
La, na = nd.label(anneau); t = nd.sum(anneau, La, range(1, na + 1)); anneau = np.isin(La, [i + 1 for i in range(na) if t[i] > 300])
# ---- tronc : la partie épaisse
tronc = opening(corps & ~anneau, disk(17)) & (np.abs(xx + X0 - AXE) < 75)
tronc |= corps & ~anneau & (Yp > 760) & (Yp < 950) & (np.abs(xx + X0 - AXE) < 62)
Lt, nt = nd.label(tronc); tronc = Lt == 1 + int(np.argmax(nd.sum(tronc, Lt, range(1, nt + 1))))
reste = corps & ~anneau & ~tronc

def geodesique(depart, zone):
    D = np.full(zone.shape, np.inf); q = []
    for y, x in zip(*np.nonzero(depart)): D[y, x] = 0; q.append((0., y, x))
    heapq.heapify(q)
    while q:
        v, y, x = heapq.heappop(q)
        if v > D[y, x]: continue
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                a, b = y + dy, x + dx
                if (dy or dx) and zone[a, b] and v + (dy * dy + dx * dx) ** .5 < D[a, b]:
                    D[a, b] = v + (dy * dy + dx * dx) ** .5; heapq.heappush(q, (D[a, b], a, b))
    return D
def voisin(lab, zone):                     # étend les étiquettes à toute la zone, sans sauter les vides
    lab = lab.copy()
    while True:
        vide = zone & (lab == 0)
        m = nd.maximum_filter(lab, footprint=nd.generate_binary_structure(2, 1))
        if not (vide & (m > 0)).any(): return lab
        lab[vide] = m[vide]

D = geodesique(tronc, corps & ~anneau)
sq = skeletonize(reste)
nb = nd.convolve(sq.astype(int), np.ones((3, 3), int), mode='constant') - 1
noeuds = nd.binary_dilation(sq & (nb > 2), np.ones((3, 3)))
seg, ns = nd.label(sq & ~noeuds, np.ones((3, 3)))
tailles = nd.sum(seg > 0, seg, range(1, ns + 1))
for i, k in enumerate(tailles, 1):
    if k < 9: seg[seg == i] = 0
seg = voisin(seg, reste)
pieces = []
for i in np.unique(seg[seg > 0]):
    m = seg == i
    if m.sum() < 40 or not np.isfinite(D[m]).any(): continue
    dm = np.where(m & np.isfinite(D), D, np.inf); lo = dm.min(); pied = m & (dm < lo + 4)
    oy, ox = [v.mean() for v in np.nonzero(pied)]
    large = nd.binary_dilation(m, disk(3))
    pieces.append(dict(cime=bool(yy[m].mean() + Y0 < 900), o=[round(ux(ox + X0), 1), round(uy(oy + Y0), 1)], t0=float(lo), t1=float(D[m & np.isfinite(D)].max()), d=trace(fin & gros(large))))
print('pixels orphelins', int((reste & (seg == 0)).sum()))
fm = L == fourche
pieces.append(dict(cime=True, o=[round(ux(1024), 1), round(uy(564), 1)], t0=170., t1=250., d=trace(fin & gros(nd.binary_dilation(fm, disk(2))))))
for c in (True, False):
    g = [p for p in pieces if p['cime'] == c]; mx = max(p['t1'] for p in g)
    for p in g: p['t0'] = round(p['t0'] / mx, 3); p['t1'] = round(p['t1'] / mx, 3)
pieces.sort(key=lambda p: p['t0'])

fs = []
by, bx = np.nonzero(corps | fm)
for i in feuilles:
    m = L == i; y, x = np.nonzero(m); cy, cx = y.mean(), x.mean()
    _, _, v = np.linalg.svd(np.c_[x - cx, y - cy], full_matrices=False); pr = (x - cx) * v[0, 0] + (y - cy) * v[0, 1]
    bouts = [(x[k], y[k]) for k in (pr.argmin(), pr.argmax())]
    base = min(bouts, key=lambda p: np.hypot(bx - p[0], by - p[1]).min() + .15 * np.hypot(p[0] + X0 - AXE, p[1] + Y0 - 700))
    ox, oy = round(ux(base[0] + X0), 1), round(uy(base[1] + Y0), 1)
    fs.append(dict(x=ox, y=oy, c=[round(ux(cx + X0), 1), round(uy(cy + Y0), 1)], d=trace(fin & gros(nd.binary_dilation(m, disk(2))), ox, oy)))
fs.sort(key=lambda f: np.hypot(f['c'][0] - 300, f['c'][1] - 420))

tout = gros(nd.binary_dilation(corps | fm | np.isin(L, feuilles), disk(2)))
t2 = nd.binary_dilation(tronc, disk(3))
json.dump(dict(tronc=trace(fin & gros(t2 & (Yp < 992))), souche=trace(fin & gros(t2 & (Yp > 984))), coeur=trace(fin & gros(nd.binary_dilation(anneau, disk(2)))),
    pieces=pieces, feuilles=fs, silhouette=trace(fin & tout)), open(ICI / 'logo.json', 'w'), ensure_ascii=False)
print(len(pieces), 'rameaux et racines,', len(fs), 'feuilles')
# contrôle : toute la silhouette est couverte par les parties
couvert = anneau | tronc | (seg > 0); print('corps non couvert', int((corps & ~couvert).sum()), 'px sur', int(corps.sum()))
if len(sys.argv) > 1:
    r = np.random.default_rng(2).integers(60, 255, (seg.max() + 1, 3)); c = r[seg].astype(np.uint8); c[seg == 0] = 255; c[anneau] = (220, 0, 0); c[tronc] = (0, 0, 0)
    for i in feuilles: c[L == i] = (120, 120, 120)
    Image.fromarray(c).save(sys.argv[1])
