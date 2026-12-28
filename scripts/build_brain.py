"""Turn FreeSurfer fsaverage into a compact, region-labelled brain for the game.
Run: .work/venv/bin/python scripts/build_brain.py   ->  data/brain.bin (+ data/brain.json summary)
     python scripts/build_brain.py --polish          ->  the same file with the cerebellum smoothed. Doesn't need the scans, only numpy and scipy."""
import json, struct, sys, numpy as np
if '--polish' not in sys.argv: import nibabel as nib, fast_simplification as fs
from pathlib import Path
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, zoom
from scipy.sparse import coo_matrix, csr_matrix
from scipy.sparse.csgraph import dijkstra
if '--polish' not in sys.argv: from skimage.measure import marching_cubes
ROOT = Path(__file__).resolve().parent.parent; F = ROOT / '.work/fs/fsaverage'
REG = ['prefrontal','orbital','cingulate','amygdala','insula','tpj','faces','broca','auditory','hippocampus','parietal','occipital','striatum','cerebellum','motor','precuneus','brainstem']
MAP = dict(prefrontal=['rostralmiddlefrontal','caudalmiddlefrontal','superiorfrontal','frontalpole'], orbital=['lateralorbitofrontal','medialorbitofrontal'],
  cingulate=['rostralanteriorcingulate','caudalanteriorcingulate'], insula=['insula'], tpj=['inferiorparietal','supramarginal'], faces=['fusiform','middletemporal','inferiortemporal','bankssts'],
  broca=['parsopercularis','parstriangularis','parsorbitalis'], auditory=['superiortemporal','transversetemporal'], hippocampus=['parahippocampal','entorhinal','temporalpole'], parietal=['superiorparietal'],
  occipital=['lateraloccipital','cuneus','lingual','pericalcarine'], motor=['precentral','postcentral','paracentral'], precuneus=['precuneus','posteriorcingulate','isthmuscingulate'])
P2R = {p: REG.index(r) for r, ps in MAP.items() for p in ps}
WALL = 255  # medial wall (corpus callosum)
def deci(v, f, target):
    v = v.astype(np.float32); f = f.astype(np.int32)
    for _ in range(4):
        if len(f) <= target * 1.06: break
        v, f = fs.simplify(v, f, target_reduction=max(0.02, 1 - target / len(f)), agg=7)
    return v, f
def adj(n, f):
    i = np.concatenate([f[:,0],f[:,1],f[:,2],f[:,1],f[:,2],f[:,0]]); j = np.concatenate([f[:,1],f[:,2],f[:,0],f[:,0],f[:,1],f[:,2]])
    a = coo_matrix((np.ones(len(i)), (i, j)), shape=(n, n)).tocsr(); a.data[:] = 1; return a
def majority(lab, a, it):
    ks = np.unique(lab)
    for _ in range(it):
        s = np.stack([a @ (lab == k).astype(float) + 1.01 * (lab == k) for k in ks], 1); lab = ks[s.argmax(1)]
    return lab
def smooth(v, a, it, l=.5, m=-.53):
    d = np.asarray(a.sum(1)).ravel(); d[d == 0] = 1
    for _ in range(it):
        v = v + l * ((a @ v) / d[:, None] - v); v = v + m * ((a @ v) / d[:, None] - v)
    return v
def normals(v, f):
    n = np.zeros_like(v); c = np.cross(v[f[:,1]] - v[f[:,0]], v[f[:,2]] - v[f[:,0]])
    for k in range(3): np.add.at(n, f[:, k], c)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
def orient(v, f):
    vol = np.einsum('ij,ij->i', v[f[:,0]], np.cross(v[f[:,1]], v[f[:,2]])).sum(); return f if vol > 0 else f[:, ::-1]
def border(v, f, lab):
    e = np.concatenate([f[:, [0,1]], f[:, [1,2]], f[:, [2,0]]]); w = np.linalg.norm(v[e[:,0]] - v[e[:,1]], axis=1)
    g = coo_matrix((np.r_[w, w], (np.r_[e[:,0], e[:,1]], np.r_[e[:,1], e[:,0]])), shape=(len(v), len(v))).tocsr(); g.sum_duplicates()
    cross = lab[e[:,0]] != lab[e[:,1]]; src = np.unique(e[cross])
    if not len(src): return np.full(len(v), 99.)
    return np.minimum(dijkstra(csr_matrix(g), indices=src, min_only=True, limit=12), 12) + 0.35
def polish(names=('cerebellum', 'brainstem'), rounds=40):
    """The scan is made of 1 mm blocks, and after decimating them you could still see them as terraces. Smooths them out without shrinking the shape."""
    import gzip
    path = ROOT / 'data/brain.bin.gz'; raw = bytearray(gzip.decompress(path.read_bytes()))
    n, = struct.unpack_from('<I', raw, 0); head = json.loads(raw[4:4 + n]); base = -(-(4 + n) // 4) * 4; body = raw[base:]
    for m in head['meshes']:
        if m['name'] not in names: continue
        nv, nf = m['nv'], m['nf']
        q = np.frombuffer(bytes(body[m['p']:m['p'] + nv * 6]), '<u2').reshape(3, nv).T.astype(float)
        lo, hi = np.array(m['lo']), np.array(m['hi']); v = lo + q / 65535 * (hi - lo)
        b = np.frombuffer(bytes(body[m['i']:m['i'] + nf * 9]), np.uint8).reshape(3, nf * 3).astype(np.int64)
        zz = b[0] | b[1] << 8 | b[2] << 16; f = np.cumsum((zz >> 1) ^ -(zz & 1)).reshape(-1, 3)
        a = adj(nv, f); before = rough(v, a); w = smooth(v, a, rounds); after = rough(w, a)
        lo, hi = w.min(0), w.max(0); q = np.round((w - lo) / (hi - lo) * 65535).astype('<u2')
        body[m['p']:m['p'] + nv * 6] = q[:, 0].tobytes() + q[:, 1].tobytes() + q[:, 2].tobytes()
        m['lo'], m['hi'] = [round(float(x), 5) for x in lo], [round(float(x), 5) for x in hi]
        size = np.linalg.norm(w.max(0) - w.min(0)) / np.linalg.norm(v.max(0) - v.min(0))
        print(m['name'], f'roughness {before:.4f} -> {after:.4f}, size {size:.3f} of what it was, moved at most {np.linalg.norm(w - v, axis=1).max() * 50:.2f} mm')
    h = json.dumps(head).encode(); out = struct.pack('<I', len(h)) + h; out += b'\0' * (-len(out) % 4)
    path.write_bytes(gzip.compress(bytes(out) + bytes(body), 9)); print('written', path, path.stat().st_size)
def rough(v, a):
    """How far every corner sticks out from the middle of its neighbors, in millimeters."""
    d = np.asarray(a.sum(1)).ravel(); return float(np.linalg.norm((a @ v) / d[:, None] - v, axis=1).mean() * 50)
if '--polish' in sys.argv: polish(); sys.exit()
def three(v): return np.stack([-v[:,0], v[:,2], v[:,1]], 1)  # RAS -> x = brain's left, y up, z front (right-handed, so not mirrored)
out = []
def add(name, v, f, lab, shade, bd):
    v = three(v); f = orient(v, f); out.append((name, v, f, np.broadcast_to(np.asarray(lab, np.uint8), len(v)).copy(), np.clip(shade * 255, 0, 255).astype(np.uint8), np.clip(bd / 12 * 255, 0, 255).astype(np.uint8))); print(name, len(v), len(f))
for h in ('lh', 'rh'):
    v, f = nib.freesurfer.read_geometry(str(F / f'surf/{h}.pial')); f = f.astype(np.int64); sulc = nib.freesurfer.read_morph_data(str(F / f'surf/{h}.sulc'))
    lab, _, names = nib.freesurfer.read_annot(str(F / f'label/{h}.aparc.annot')); names = [n.decode() for n in names]
    r = np.array([P2R.get(names[l], WALL) if l >= 0 else WALL for l in lab]); a = adj(len(v), f); r = majority(r, a, 14)
    s = smooth(sulc[:, None], a, 3)[:, 0]; v2 = smooth(v, a, 2)
    pv, pf = deci(v2, f, 56000)
    _, k = cKDTree(v2).query(pv); a2 = adj(len(pv), pf); pr = majority(r[k], a2, 2); ps = s[k]
    add(h, pv.astype(float), pf.astype(np.int64), pr, np.clip(0.5 - ps / 26, 0, 1), border(pv, pf, pr))
seg = nib.load(str(F / 'mri/aseg.mgz')); A = np.asarray(seg.dataobj); T = seg.header.get_vox2ras_tkr()
def vol(labels, sig, target, sm=8, up=1, thr=.5):
    m = np.isin(A, labels); ix = np.argwhere(m); lo = np.maximum(ix.min(0) - 6, 0); hi = ix.max(0) + 7; sub = m[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]].astype(np.float32)
    if up > 1: sub = zoom(sub, up, order=1)
    g = gaussian_filter(sub, sig * up); v, f, _, _ = marching_cubes(g, thr); v = v / up + lo; v = v @ T[:3, :3].T + T[:3, 3]; f = f.astype(np.int64); v = smooth(v, adj(len(v), f), sm)
    if len(f) > target: v, f = deci(v, f, target)
    return v.astype(float), f.astype(np.int64)
# cerebellum: real shape, folia added by hand because the averaged scan has none
v, f = vol([7, 8, 46, 47], 1.1, 16000, 14, up=2); c = v.mean(0); hil = np.array([0, c[1] + 16, c[2] + 6]); d = v - hil; th = np.arctan2(d[:,2], -d[:,1]); lat = np.abs(v[:,0]) / 55
n = normals(v, f); n *= np.sign(np.einsum('ij,ij->i', n, v - c).mean()); wob = .16 * np.sin(v[:,0] * .11) + .07 * np.sin(v[:,0] * .31 + 2 * th); ph = (th * (1 - .22 * lat ** 2) + wob * .35) * 27
ridge = np.abs(np.sin(ph)) ** .55; mid = np.exp(-(v[:,0] / 5.5) ** 2); deep = np.exp(-((th - .62) / .035) ** 2) + .8 * np.exp(-((th + .55) / .035) ** 2)
v = v - n * (mid * 2.4 + deep * 2.8)[:, None]; add('cerebellum', v, f, REG.index('cerebellum'), np.clip(.82 - .4 * mid - .5 * deep, 0, 1), np.full(len(v), 12.)); HIL = three(hil[None])[0]
v, f = vol([16], 1.0, 5000, 16); add('brainstem', v, f, REG.index('brainstem'), np.full(len(v), .72), np.full(len(v), 12.))
for name, labs, reg, cnt in [('amygdala', ([18],[54]), 'amygdala', 1100), ('hippocampus', ([17],[53]), 'hippocampus', 2400), ('caudate', ([11],[50]), 'striatum', 2200), ('putamen', ([12],[51]), 'striatum', 2000), ('accumbens', ([26],[58]), 'striatum', 700), ('thalamus', ([10],[49]), 'wall', 2000)]:
    for side, l in zip('lr', labs):
        v, f = vol(l, .8, cnt, 10, up=2); add(f'{name}_{side}', v, f, WALL if reg == 'wall' else REG.index(reg), np.full(len(v), .75), np.full(len(v), 12.))
allv = np.concatenate([o[1] for o in out]); mid = (allv.min(0) + allv.max(0)) / 2; S = 1 / 50.
buf = bytearray(); head = []
for name, v, f, lab, sh, bd in out:
    v = (v - mid) * S; lo, hi = v.min(0), v.max(0); q = np.round((v - lo) / (hi - lo) * 65535).astype('<u2')
    # order faces for better compression, delta-code the indices
    order = np.argsort(f.min(1), kind='stable'); f = f[order]; big = len(v) > 65535; flat = f.reshape(-1).astype(np.int64); delta = np.diff(flat, prepend=0); zz = ((delta << 1) ^ (delta >> 63)).astype('<u4' if big else '<u4')
    while len(buf) % 4: buf.append(0)
    off = len(buf); buf += q[:,0].tobytes() + q[:,1].tobytes() + q[:,2].tobytes()
    while len(buf) % 4: buf.append(0)
    oi = len(buf); zb = zz.view(np.uint8).reshape(-1, 4); buf += zb[:,0].tobytes() + zb[:,1].tobytes() + zb[:,2].tobytes()
    ol = len(buf); buf += lab.tobytes() + sh.tobytes() + bd.tobytes()
    head.append(dict(name=name, nv=len(v), nf=len(f), lo=[round(float(x), 5) for x in lo], hi=[round(float(x), 5) for x in hi], p=off, i=oi, a=ol))
cent = {}
for i, r in enumerate(REG):
    pts = [((o[1] - mid) * S)[o[3] == i] for o in out if (o[3] == i).any()]; cent[r] = [round(float(x), 3) for x in np.concatenate(pts).mean(0)]
h = json.dumps(dict(hil=[round(float(x), 4) for x in (HIL - mid) * S], regions=REG, meshes=head, centroids=cent)).encode(); (ROOT / 'data').mkdir(exist_ok=True)
import gzip; raw = struct.pack('<I', len(h)) + h; raw += b'\0' * (-len(raw) % 4); base = len(raw); blob = raw + bytes(buf)
(ROOT / 'data/brain.bin.gz').write_bytes(gzip.compress(blob, 9)); (ROOT / 'data/brain.json').write_text(json.dumps(dict(centroids=cent, meshes=[{k: m[k] for k in ('name','nv','nf')} for m in head]), indent=1)); print('raw', len(blob), 'gz', (ROOT / 'data/brain.bin.gz').stat().st_size)
