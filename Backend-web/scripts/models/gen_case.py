"""The PC case generator (used by gen_parts.py for kind "case").

A case is built at its real size from its layout and the features its photos show
(caseShapes.ts), around the motherboard, so whatever is mounted in it lines up:

  lay      single   tower: PSU under a shroud, board on the right-hand tray
           dual     two chambers: PSU upright behind the tray, open floor in front
           tower    upright show case: board faces the front glass, rear I/O up
           chimney  narrow upright: board on the right, rear I/O up
  corner   the front-left edge (both front edges on a tower): sharp, cut or round

World axes: glass side -X, front -Y, up +Z, floor centred on the origin.

The tray, the rear I/O wall and the slots are made in the *board's* frame (PCB in XZ,
parts towards -Y, rear I/O at x = X0, top edge at z = ZT) under one empty, so they fit
the board exactly in every layout. Besides the Mount_* points of the hand-made case it holds
  Fit_PSU                   the PSU's AC face, centred, on the case's rear wall
  Fit_Radiator(Edge)        where a radiator's outer face goes: the middle of it, or
                            (Edge) the middle of its glass-side long edge
which the 3D viewer (frontendweb components/build/assembleBuild.ts) prefers: they place
a part by its measured size, so 120/140 mm radiators and short/long PSUs all sit right.
"""
import colorsys
import math

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

from gen_common import (FACE, Mats, bevel, box, boolean, case_fan, cyl, empty, join, link, mesh_from_bm, pipe, prism,
                        rgba, rounded_rect, select_only, text, torus)

X0, ZT = -0.139, 0.305
PCIE_SLOT_Z = 0.1278
CPU = (-0.0003, 0.211)
BOARD = {'ATX': (0.244, 0.305), 'MATX': (0.244, 0.244), 'ITX': (0.170, 0.170)}
HP = math.pi / 2
WALL = 0.0012


# --------------------------------------------------------------------------- perforated sheets
def _pattern(kind):
    """(alpha image as a square numpy array, tile width, tile height in metres); 1 = metal."""
    n = 128
    y, x = np.mgrid[0:n * 2, 0:n * 2] / (n * 2.0)

    def hexes(px, py, r):
        a = np.ones_like(x)
        for cx, cy in ((0, 0), (1, 0), (0, 1), (1, 1), (0.5, 0.5)):
            dx, dy = np.abs((x - cx) * px), np.abs((y - cy) * py)
            a[np.maximum(dx * 0.866 + dy * 0.5, dy) < r] = 0
        return a

    def dots(px, py, r):
        a = np.ones_like(x)
        for cx, cy in ((0, 0), (1, 0), (0, 1), (1, 1), (0.5, 0.5)):
            a[((x - cx) * px) ** 2 + ((y - cy) * py) ** 2 < r * r] = 0
        return a

    if kind == 'hex':
        w, h = 0.0070, 0.0070 * math.sqrt(3) / 1.0
        w, h = h, w
        a = hexes(w, h, 0.0029)
    elif kind == 'fine':
        w, h = 0.0030, 0.0030
        a = dots(w, h, 0.00070)
    elif kind == 'sq':
        w = h = 0.0055
        a = np.where((np.abs(x - .5) < .34) & (np.abs(y - .5) < .34), 0.0, 1.0)
    elif kind == 'big':
        w, h = 0.021, 0.021
        a = np.where(((x - .5) * w) ** 2 + ((y - .5) * h) ** 2 < 0.0072 ** 2, 0.0, 1.0)
    elif kind == 'slot':          # long horizontal slots, staggered
        w, h = 0.030, 0.012
        a = np.ones_like(x)
        a[(np.abs(x - .5) < .43) & (np.abs(y - .25) < .14)] = 0
        a[(np.abs(((x + .5) % 1) - .5) < .43) & (np.abs(y - .75) < .14)] = 0
    elif kind == 'vslot':
        w, h = 0.0075, 0.046
        a = np.where((np.abs(x - .5) < .27) & (np.abs(y - .5) < .43), 0.0, 1.0)
    elif kind == 'tri':
        w, h = 0.016, 0.0139
        a = np.ones_like(x)
        yy = (y * 2) % 1
        xx = np.where(y < .5, x, (x + .5) % 1)
        a[(np.abs(xx - .5) < (0.40 * (1 - yy) - 0.02)) & (yy > .14)] = 0
    else:
        raise ValueError(kind)
    a = a.reshape(n, 2, n, 2).mean(axis=(1, 3))      # antialias
    return a, w, h


_tiles = {}


def perf(m, kind, base):
    """The material `base`, perforated with a pattern (alpha-blended, colour kept)."""
    name = f'{base}_{kind}'
    if name in m:
        return m[name]
    a, w, h = _pattern(kind)
    n = a.shape[0]
    img = bpy.data.images.new(name, n, n, alpha=True)
    px = np.ones((n, n, 4), dtype=np.float32)
    px[..., 3] = a
    img.pixels.foreach_set(px.ravel())
    img.pack()
    mat = m[base].copy()
    mat.name = name
    nt = mat.node_tree
    b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = img
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    colors = [s for s in mix.inputs if s.type == 'RGBA']
    colors[1].default_value = b.inputs['Base Color'].default_value
    nt.links.new(t.outputs['Color'], colors[0])
    nt.links.new([s for s in mix.outputs if s.type == 'RGBA'][0], b.inputs['Base Color'])
    nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    m[name] = mat
    _tiles[name] = (w, h)
    return mat


def sheet(name, corners, mat, root):
    """A flat quad (4 points, in order) with its texture at real size."""
    w, h = _tiles.get(mat.name, (0.01, 0.01))
    c = [Vector(p) for p in corners]
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UV')
    f = bm.faces.new([bm.verts.new(p) for p in c])
    du, dv = (c[1] - c[0]).length / w, (c[3] - c[0]).length / h
    for l, t in zip(f.loops, ((0, 0), (du, 0), (du, dv), (0, dv))):
        l[uv].uv = t
    return mesh_from_bm(name, bm, mat, root)


def ribbon_sheet(name, pts, z0, z1, mat, root):
    """A thin wall standing on a polyline, textured by the length along it."""
    w, h = _tiles.get(mat.name, (0.01, 0.01))
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UV')
    s = 0.0
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        f = bm.faces.new([bm.verts.new((*p, z)) for p, z in ((a, z0), (b, z0), (b, z1), (a, z1))])
        for l, t in zip(f.loops, ((s / w, z0 / h), ((s + L) / w, z0 / h), ((s + L) / w, z1 / h), (s / w, z1 / h))):
            l[uv].uv = t
        s += L
    return mesh_from_bm(name, bm, mat, root)


def poly_sheet(name, pts, z, mat, root):
    w, h = _tiles.get(mat.name, (0.01, 0.01))
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UV')
    f = bm.faces.new([bm.verts.new((x, y, z)) for x, y in pts])
    for l in f.loops:
        l[uv].uv = (l.vert.co.x / w, l.vert.co.y / h)
    return mesh_from_bm(name, bm, mat, root)


# --------------------------------------------------------------------------- outlines
def offset(pts, d, closed=False):
    """The polyline moved to its left by d (into the case: outlines run counter-clockwise)."""
    n = len(pts)
    out = []
    for i in range(n):
        dirs = []
        for j, k in ((i - 1, i), (i, i + 1)):
            if closed or (j >= 0 and k < n):
                a, b = pts[j % n], pts[k % n]
                L = math.dist(a, b)
                if L > 1e-7:
                    dirs.append(((b[0] - a[0]) / L, (b[1] - a[1]) / L))
        nx, ny = -sum(v[1] for v in dirs), sum(v[0] for v in dirs)
        L = math.hypot(nx, ny) or 1
        nx, ny = nx / L, ny / L
        cos = max(0.35, nx * -dirs[0][1] + ny * dirs[0][0])
        out.append((pts[i][0] + nx * d / cos, pts[i][1] + ny * d / cos))
    return out


def ribbon(name, pts, t, z0, z1, mat, root, closed=False, bev=0.0):
    """A solid wall of thickness t standing on a polyline, growing into the case."""
    inner = offset(pts, t, closed)
    bm = bmesh.new()
    rows = [[bm.verts.new((*p, z)) for p in line] for line, z in ((pts, z0), (pts, z1), (inner, z1), (inner, z0))]
    n = len(pts)
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for r in range(4):
            bm.faces.new((rows[r][i], rows[r][j], rows[(r + 1) % 4][j], rows[(r + 1) % 4][i]))
    if not closed:
        bm.faces.new([r[0] for r in rows])
        bm.faces.new([r[-1] for r in rows][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = mesh_from_bm(name, bm, mat, root)
    return bevel(o, bev, 2) if bev else o


def corner_pts(kind, x, y, size, side):
    """Points of a front corner at (x, y), from its side wall to its front (side -1 = left);
    given in counter-clockwise order for either side."""
    if not kind or not size:
        pts = [(x, y)]
    elif kind == 'cut':
        sx, sy = size if isinstance(size, (list, tuple)) else (size, size)
        pts = [(x, y + sy), (x - side * sx, y)]
    else:
        r = size
        cx, cy = x - side * r, y + r
        pts = [(cx + side * r * math.cos(a), cy - r * math.sin(a)) for a in (HP * k / 8 for k in range(9))]
    return pts if side < 0 else pts[::-1]


class Outline:
    """The footprint: left wall, left corner, front, right corner, right wall, open to the rear."""

    def __init__(self, W, yf, yr, left, right):
        x = W / 2
        self.cl = corner_pts(*(left[0], -x, yf, left[1], -1))
        self.cr = corner_pts(*(right[0], x, yf, right[1], 1))
        self.rl, self.rr = (-x, yr), (x, yr)
        self.path = [self.rl, *self.cl, *self.cr, self.rr]
        self.left = [self.rl, self.cl[0]]
        self.front = [self.cl[-1], self.cr[0]]
        self.right = [self.cr[-1], self.rr]


# --------------------------------------------------------------------------- fans
class Fans:
    """One modelled fan per size, placed as many times as needed (the .glb stores it once)."""

    def __init__(self, m, root, argb, glow=None):
        self.m, self.root, self.argb, self.glow, self.made, self.count = m, root, argb, glow, {}, 0

    def _make(self, size):
        m = self.m
        before = set(bpy.data.objects)
        case_fan('Fan', (0, 0, 0), size, 'Y', 0.025, m, None, frame='Fan_Frame', blades='Fan_Blades', hub='Fan_Hub', front_sign=-1,
                 blade_count=9, cable=False)
        if self.argb:
            r = size * 0.47
            n = 48
            hues = [f'Fan_RGB{k}' for k in range(8)]
            for face, y in (('F', -0.0129), ('B', 0.0129)):
                for ring, (r0, r1) in (('Outer', (r - 0.001, r + 0.0035)), ('Hub', (r * 0.30, r * 0.345))):
                    yy = y if ring == 'Outer' else (-0.0125 if face == 'F' else 0.0127)
                    bm = bmesh.new()
                    for k in range(n):
                        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
                        bm.faces.new([bm.verts.new((rr * math.cos(a), yy, rr * math.sin(a)))
                                      for rr, a in ((r0, a0), (r1, a0), (r1, a1), (r0, a1))])
                    o = mesh_from_bm(f'Fan_{ring}{face}', bm, None, None)
                    o.data.materials.clear()
                    for h in hues:
                        o.data.materials.append(m[h])
                    for k, poly in enumerate(o.data.polygons):
                        poly.material_index = int(k * 8 / n)
        parts = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
        bpy.ops.object.select_all(action='DESELECT')
        for o in parts:
            o.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        bpy.ops.object.convert(target='MESH')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        fan = join(parts, f'FanModel{int(size * 1000)}')
        mesh = fan.data
        mesh.use_fake_user = True
        bpy.data.objects.remove(fan, do_unlink=True)
        return mesh

    def add(self, loc, size, face, parent=None):
        """face: the side its blades show on, '-X', '-Y', '+Y', '+Z', '-Z' (or an Euler)."""
        if size not in self.made:
            self.made[size] = self._make(size)
        rot = {'-Y': (0, 0, 0), '+Y': (0, 0, math.pi), '-X': (0, 0, -HP), '+X': (0, 0, HP), '+Z': (-HP, 0, 0), '-Z': (HP, 0, 0)}.get(face, face)
        self.count += 1
        o = bpy.data.objects.new(f'Fan_{self.count}', self.made[size])
        bpy.context.collection.objects.link(o)
        o.parent = parent or self.root
        o.location, o.rotation_euler = loc, rot
        return o


def evenly(lo, hi, n, size):
    """Centres of n things of a size, side by side, centred in lo..hi (as many as fit)."""
    n = min(n, max(0, int((hi - lo + 0.004) / size)))
    mid = (lo + hi) / 2
    return [mid + (k - (n - 1) / 2) * size for k in range(n)]


def frame_at(name, origin, u, normal, root):
    """An empty whose X runs along u and Z along normal: flat things are made in it facing +Z."""
    u, n = Vector(u).normalized(), Vector(normal).normalized()
    v = n.cross(u)
    e = empty(name, parent=root)
    e.matrix_local = Matrix.Translation(origin) @ Matrix((u, v, n)).transposed().to_4x4()
    return e


# --------------------------------------------------------------------------- small assemblies
def io_strip(m, root, origin, u, normal, compact=False):
    """Front I/O in a row along u: power, reset, audio, 2 x USB-A, USB-C."""
    f = frame_at('Front_IO', origin, u, normal, root)
    z = 0.0004
    cyl('IO_Power', (0, 0, 0.0005), 0.0058, 0.0016, 'Z', m['Gloss'], f, verts=32)
    torus('IO_Power_Ring', (0, 0, 0.0012), 0.0061, 0.0006, 'Z', m['LED'], f, segs=32)
    x = 0.014
    if not compact:
        cyl('IO_Reset', (x, 0, 0.0004), 0.0024, 0.0012, 'Z', m['Gloss'], f, verts=20)
        x += 0.011
    cyl('IO_Audio', (x, 0, z), 0.0027, 0.0008, 'Z', m['Metal'], f, verts=24)
    cyl('IO_Audio_Hole', (x, 0, z + 0.0003), 0.0017, 0.0006, 'Z', m['Hole'], f, verts=20)
    x += 0.014
    for k in range(2):
        prism(f'IO_USB{k}', rounded_rect(0.0142, 0.0066, 0.0006, x, 0), 0, 0.0005, 'Z', m['Metal'], f)
        prism(f'IO_USB_Hole{k}', rounded_rect(0.0125, 0.0050, 0.0003, x, 0), 0.0003, 0.0007, 'Z', m['Hole'], f)
        box(f'IO_USB_Tongue{k}', x - 0.0055, x + 0.0055, 0.0002, 0.0018, 0.0006, 0.0009, m['USB_Blue'], f)
        x += 0.0185
    prism('IO_TypeC', rounded_rect(0.0098, 0.0040, 0.0019, x, 0), 0, 0.0005, 'Z', m['Metal'], f)
    prism('IO_TypeC_Hole', rounded_rect(0.0084, 0.0028, 0.0013, x, 0), 0.0003, 0.0007, 'Z', m['Hole'], f)


def tray(m, bf, x1, z0, z1, form, dual, routes=True):
    """The motherboard tray in the board's frame, from the I/O wall to x1: cut for the CPU
    backplate and cables, with grommets, standoffs, tie loops and SSD mounts."""
    bw, bh = BOARD[form]
    y0 = 0.0062
    t = box('Tray', X0 - 0.0055, x1, y0, y0 + WALL, z0, z1, m['Inner'], bf)
    holes = [(CPU[0] - 0.062, CPU[0] + 0.062, CPU[1] - 0.060, min(CPU[1] + 0.066, ZT - 0.018), 'cpu')]
    edge = X0 + bw
    if routes and x1 - edge > 0.024:                 # cable openings beside the board
        n = 3 if bh > 0.2 else 2
        span = (bh - 0.03) / n
        for k in range(n):
            c = ZT - bh + 0.015 + span * (k + 0.5)
            holes.append((edge + 0.006, edge + 0.0225, c - span * 0.40, c + span * 0.40, 'rubber'))
    if z1 - ZT > 0.016:                              # above: CPU power leads
        for c in (X0 + 0.030, X0 + 0.110):
            holes.append((c - 0.021, c + 0.021, ZT + 0.004, ZT + 0.0145, 'plain'))
    if ZT - bh - z0 > 0.022:                         # below: front-panel leads
        for c in (X0 + 0.05, X0 + 0.12, X0 + 0.19):
            if c + 0.02 < edge:
                holes.append((c - 0.018, c + 0.018, ZT - bh - 0.017, ZT - bh - 0.006, 'plain'))
    holes = [h for h in holes if h[2] > z0 + 0.003 and h[3] < z1 - 0.002 and h[1] < x1 - 0.002]
    boolean(t, [prism('cut', rounded_rect(b - a, d - c, 0.006, (a + b) / 2, (c + d) / 2, 3), y0 - 0.01, y0 + 0.01, 'Y', None, bf)
                for a, b, c, d, _ in holes])
    for k, (a, b, c, d, kind) in enumerate(holes):
        cx, cz, w, h = (a + b) / 2, (c + d) / 2, b - a, d - c
        # a pressed lip round each opening
        lip = prism(f'Tray_Lip{k}', rounded_rect(w + 0.004, h + 0.004, 0.0075, cx, cz, 3), y0 - 0.0009, y0 + 0.0002, 'Y',
                    m['Rubber' if kind == 'rubber' else 'Inner'], bf)
        boolean(lip, [prism('cut', rounded_rect(w, h, 0.0055, cx, cz, 3), y0 - 0.01, y0 + 0.01, 'Y', None, bf)])
        if kind == 'rubber':                         # split rubber flaps
            box(f'Grommet{k}a', a, cx - 0.0004, y0, y0 + 0.0008, c, d, m['Rubber'], bf)
            box(f'Grommet{k}b', cx + 0.0004, b, y0, y0 + 0.0008, c, d, m['Rubber'], bf)
        elif not dual:                               # the far side shows through as shadow, not the room
            box(f'Behind{k}', a - 0.004, b + 0.004, y0 + 0.010, y0 + 0.0105, c - 0.004, d + 0.004, m['Shadow'], bf)
    # standoffs at the board's own screw holes
    for zz in (ZT - 0.0102, ZT - 0.0102 - 0.1575, ZT - 0.0102 - 0.2272, ZT - 0.0102 - 0.2845):
        if zz < ZT - bh:
            continue
        for xx in (X0 + 0.0065, X0 + 0.0065 + 0.157, X0 + 0.0065 + 0.2276):
            if xx < edge:
                cyl('Standoff', (xx, y0 / 2 + 0.0002, zz), 0.0028, y0 - 0.0004, 'Y', m['Brass'], bf, verts=6)
    # tie loops and screw holes over the bare parts of the tray
    k = 0
    xx = edge + 0.034
    while xx < x1 - 0.012:
        for zz in np.arange(z0 + 0.03, z1 - 0.02, 0.055):
            cyl(f'Tray_Hole{k}', (xx, y0 - 0.0002, zz), 0.0022, 0.0006, 'Y', m['Shadow'], bf, verts=14)
            box(f'Tie_Loop{k}', xx - 0.0045, xx + 0.0045, y0 - 0.0018, y0, zz + 0.012, zz + 0.0145, m['Inner'], bf)
            k += 1
        xx += 0.040


def io_wall(m, bf, y0, y1, z0, z1, form, slots, fan, psu=None, body='Inner'):
    """The wall with the rear I/O, in the board's frame: y runs from the glass side (y0 < 0)
    to the right-hand side (y1), z along the board. fan = (y, z, size) or None."""
    xo, xi = X0 - 0.0070, X0 - 0.0070 + WALL
    w = box('IO_Wall', xo, xi, y0, y1, z0, z1, m[body], bf)
    cuts = [box('cut', xo - 0.01, xi + 0.01, -0.0465, 0.0015, ZT - 0.158, ZT - 0.003, None, bf)]
    zs = [PCIE_SLOT_Z + 0.009 - k * 0.02032 for k in range(slots)]
    zs = [z for z in zs if z - 0.010 > z0]
    sy0, sy1 = max(y0 + 0.012, -0.122), -0.010
    if zs:
        cuts.append(box('cut', xo - 0.01, xi + 0.01, sy0, sy1, zs[-1] - 0.0092, zs[0] + 0.0092, None, bf))
    vents = []
    if fan:
        fy, fz, fs = fan
        cuts.append(cyl('cut', (xo, fy, fz), fs * 0.47, 0.03, 'X', None, bf, verts=48))
        vents.append((fy - fs * 0.48, fy + fs * 0.48, fz - fs * 0.48, fz + fs * 0.48))
        for a in (-1, 1):
            for b in (-1, 1):
                cyl('Fan_Slot_Screw', (xo - 0.0006, fy + a * fs * 0.4375, fz + b * fs * 0.4375), 0.0032, 0.0012, 'X', m['Metal'], bf, verts=16)
    if sy0 - y0 > 0.030 and zs:                      # vents beside the slots
        v = (y0 + 0.008, sy0 - 0.008, zs[-1] - 0.006, zs[0] + 0.006)
        cuts.append(box('cut', xo - 0.01, xi + 0.01, *v, None, bf))
        vents.append(v)
    if psu:
        cuts.append(box('cut', xo - 0.01, xi + 0.01, *psu, None, bf))
    boolean(w, cuts)
    for k, (a, b, c, d) in enumerate(vents):
        x = xo + 0.0004
        sheet(f'IO_Wall_Vent{k}', ((x, a, c), (x, b, c), (x, b, d), (x, a, d)), perf(m, 'hex', body), bf)
    # slot covers: vented blanks held by thumbscrews on a ledge
    if zs:
        for k, z in enumerate(zs):
            x = xo + 0.0006
            sheet(f'Slot_Cover{k}', ((x, sy0, z - 0.0086), (x, sy1, z - 0.0086), (x, sy1, z + 0.0086), (x, sy0, z + 0.0086)),
                  perf(m, 'slot', 'SlotCover'), bf)
            for s in (-1, 1):
                box(f'Slot_Edge{k}{s}', xo, xi + 0.0006, sy0, sy1, z + s * 0.0088 - 0.0007, z + s * 0.0088 + 0.0007, m['SlotCover'], bf)
            cyl(f'Slot_Screw{k}', (xo - 0.0012, sy1 + 0.0050, z), 0.0033, 0.0026, 'X', m['Metal'], bf, verts=18)
        box('Slot_Ledge', xo - 0.0030, xo, sy1 + 0.0010, sy1 + 0.0100, zs[-1] - 0.011, zs[0] + 0.011, m[body], bf)
    # a rolled edge round the I/O opening
    for a, b, c, d in ((-0.0480, 0.003, ZT - 0.1595, ZT - 0.158), (-0.0480, 0.003, ZT - 0.003, ZT - 0.0015),
                       (-0.0480, -0.0465, ZT - 0.158, ZT - 0.003)):
        box('IO_Lip', xo - 0.0008, xi + 0.0004, a, b, c, d, m[body], bf)


def psu_frame(m, root, y, x0, x1, z0, z1):
    """The PSU opening's surround on the rear wall: raised edge and the four screws."""
    for a, b, c, d in ((x0 - 0.004, x1 + 0.004, z0 - 0.004, z0), (x0 - 0.004, x1 + 0.004, z1, z1 + 0.004), (x0 - 0.004, x0, z0, z1), (x1, x1 + 0.004, z0, z1)):
        box('PSU_Surround', a, b, y - 0.0004, y + 0.0010, c, d, m['Body'], root)
    for a in (x0 - 0.0002, x1 + 0.0002):
        for c in (z0 + 0.004, z1 - 0.004):
            cyl('PSU_Screw', (a, y + 0.0014, c), 0.0032, 0.0012, 'Y', m['Metal'], root, verts=16)


def slats(m, root, x0, x1, z0, z1, y, depth, pitch, width, mats):
    k = 0
    n = max(3, round((x1 - x0) / pitch))
    step = (x1 - x0) / n
    for k in range(n):
        c = x0 + step * (k + 0.5)
        b = box(f'Slat{k}', c - width / 2, c + width / 2, y, y + depth, z0, z1, m[mats[k % len(mats)]], root)
        bevel(b, min(0.0012, width * 0.2), 2)


def bars_in(m, root, name, lines, width, x0, x1, z0, z1, y, depth, mat):
    """Straight bars between points of the XZ plane, trimmed to a rectangle."""
    made = []
    for (ax, az), (bx, bz) in lines:
        L = math.hypot(bx - ax, bz - az)
        nx, nz = -(bz - az) / L * width / 2, (bx - ax) / L * width / 2
        made.append(prism('b', [(ax + nx, az + nz), (ax - nx, az - nz), (bx - nx, bz - nz), (bx + nx, bz + nz)], y, y + depth, 'Y', m[mat], root))
    for o in made:
        boolean(o, [box('cut', x0, x1, y - 0.01, y + depth + 0.01, z0, z1, None, root)], 'INTERSECT')
    o = join([o for o in made if len(o.data.vertices)], name)
    return bevel(o, 0.0008, 1) if o else None


def screen_image(name, w, h):
    """A picture for a case's own display: a colour sweep with dials, bright on dark."""
    H, W = 256, max(32, int(256 * w / h) // 4 * 4)
    if W > 512:
        H, W = max(32, int(512 * h / w) // 4 * 4), 512
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = x / W, y / H
    base = 0.5 + 0.5 * np.sin(6 * v + 3 * np.sin(4 * u + 2 * v))
    px = np.ones((H, W, 4), np.float32)
    px[..., 0] = 0.05 + 0.35 * base * v
    px[..., 1] = 0.08 + 0.30 * (1 - base)
    px[..., 2] = 0.30 + 0.60 * base
    asp = w / h
    dials = [(0.5, c) for c in (0.24, 0.5)] if asp < 1 else [(c, 0.5) for c in (0.2, 0.5, 0.8)]
    r = 0.30 * min(asp, 1) if asp < 1 else 0.34
    for i, (cu, cv) in enumerate(dials):
        dx, dy = (u - cu) * (asp if asp < 1 else asp), (v - cv)
        d, a = np.hypot(dx, dy), np.arctan2(dy, dx)
        px[d < r] *= (0.35, 0.35, 0.45, 1)
        ring = (np.abs(d - r * 0.82) < r * 0.10)
        on = ring & (a < 2.2 - i * 0.9)
        px[ring] = (0.12, 0.14, 0.22, 1)
        px[on] = ((0.2, 0.9, 1, 1), (1, 0.35, 0.75, 1), (0.6, 1, 0.4, 1))[i % 3]
    img = bpy.data.images.new(name, W, H, alpha=False)
    img.pixels.foreach_set(np.clip(px, 0, 1).ravel())
    img.pack()
    return img


def screen(m, root, name, origin, u, normal, w, h, label=None):
    """A lit display w x h centred on origin."""
    f = frame_at(name, origin, u, normal, root)
    prism(f'{name}_Bezel', rounded_rect(w + 0.005, h + 0.005, 0.002), -0.002, 0.0, 'Z', m['Gloss'], f)
    mat = bpy.data.materials.new(f'{name}_Picture')
    mat.use_nodes = True
    b = mat.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    b.inputs['Roughness'].default_value = 0.2
    t = mat.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = screen_image(f'{name}_img', w, h)
    mat.node_tree.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1.0
    o = sheet(f'{name}_Panel', ((-w / 2, -h / 2, 0.0004), (w / 2, -h / 2, 0.0004), (w / 2, h / 2, 0.0004), (-w / 2, h / 2, 0.0004)), mat, f)
    for l, uv in zip(o.data.uv_layers[0].data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        l.uv = uv
    if label:
        text(f'{name}_Text', label, h * 0.12, (0, h * 0.36 if h > w else 0, 0.0008), m['LED'], f, max_w=w * 0.8, max_h=h * 0.5, extrude=0.0001)


# --------------------------------------------------------------------------- the case
def palette(job):
    s = job['shape']
    white = job.get('white')
    pick = lambda b, w: w if white else b  # noqa: E731
    body = s.get('body') or pick('#1f2125', '#eff1f3')
    inner = s.get('inner') or s.get('body') or pick('#282a2f', '#e4e7eb')
    lum = sum(c * k for c, k in zip(rgba(body)[:3], (0.21, 0.72, 0.07)))
    dark = lum < 0.18
    fan = pick('#1b1c1f', '#f2f3f4')
    argb = job.get('argb')
    glow = s.get('glow')
    d = {
        'Body': (body, 0.25, 0.48), 'Inner': (inner, 0.2, 0.55), 'Trim': (s.get('trim') or body, 0.3, 0.4),
        'Front': (s.get('front_col') or body, 0.25, 0.5),
        'SlotCover': (inner, 0.3, 0.45), 'Shadow': ('#0b0c0e' if dark else '#6d7278', 0.0, 0.9), 'Hole': ('#050505', 0.0, 0.85),
        'Border': ('#0b0c0e' if dark else '#f4f5f6', 0.1, 0.25),
        'Glass': ('#5b6470' if dark else '#c9d6de', 0.0, 0.05), 'Metal': ('#b9bdc3', 1.0, 0.3), 'Brass': ('#c79a45', 1.0, 0.35),
        'Rubber': ('#17181a' if dark else '#a9adb3', 0.0, 0.9), 'Gloss': ('#0a0a0b', 0.3, 0.15), 'USB_Blue': ('#2b62d9', 0.0, 0.5),
        'LED': ('#ffffff', 0.0, 0.3, 2.0), 'Print': ('#e6e8ea' if dark else '#33363b', 0.0, 0.5),
        'Wood': (s.get('wood') or pick('#6b4327', '#c08a52'), 0.0, 0.65), 'Wood2': (s.get('wood2') or pick('#7a4e2f', '#cd9a63'), 0.0, 0.65),
        'Strip': (glow or '#a9c4ff', 0.0, 0.3, 2.2), 'Strip2': (glow or '#ff5fd0', 0.0, 0.3, 2.2),
        'Fan_Frame': (fan, 0.0, 0.5), 'Fan_Hub': (fan, 0.0, 0.45), 'Fan_Hub_Cap': ('#8d929a', 0.8, 0.3), 'Fan_Rubber': (pick('#2a2b2e', '#c3c6ca'), 0.0, 0.9),
        'Fan_Blades': ((glow or '#dfe6f5'), 0.0, 0.35, 0.22) if argb else (pick('#232529', '#f5f6f7'), 0.0, 0.4), 'Screw': ('#7c8087', 0.9, 0.35),
    }
    for k in range(8):
        r, g, b = colorsys.hsv_to_rgb(k / 8, 0.78, 1.0)
        d[f'Fan_RGB{k}'] = (glow or '#%02x%02x%02x' % (int(r * 255), int(g * 255), int(b * 255)), 0.0, 0.3, 1.7)
    return Mats(d)


def build_case(job):
    import gen_case_custom as custom                 # (it uses this module's parts)
    s = job['shape']
    if s.get('custom'):
        return custom.BUILD[s['custom']](job)
    m = palette(job)
    _tiles.clear()
    root = empty('Case_Root')
    D, W, H = job['d'], job['w'], job['h']
    lay = s.get('lay', 'single')
    form = job.get('form', 'ATX')
    bw, bh = BOARD[form]
    slots = job.get('slots', 7)
    upright = lay in ('tower', 'chimney')
    brand = job.get('brand')
    hw, hd = W / 2, D / 2
    fans = Fans(m, root, job.get('argb'))
    n_front, n_side, n_bottom, n_top = (s.get(k, 0) for k in ('ff', 'fs', 'fb', 'ft'))
    n_rear = s.get('fr', 0)
    fan_size = s.get('size', 0.12)
    rgb = s.get('rgb', '').split(',')
    feet_h = {'none': 0.004}.get(s.get('feet'), 0.018 if H > 0.36 else 0.012)
    front = s.get('front', 'glass')
    stage = s.get('stage', 0.0)

    # ---- heights: feet | plinth | glass | crown
    zf = feet_h                                     # underside of the body
    floor = zf + 0.006
    zc = H - 0.010                                  # ceiling: what a top radiator hangs from
    psu_top = s.get('psu') == 'top'
    if lay == 'single' and not psu_top:
        # a shroud tall enough for a PSU; more air above the board where the case has room
        room = zc - bh - floor
        shroud = floor + min(0.112, max(0.0915, room - 0.055))
        if n_side > 2:                              # leave room for the whole column of side fans
            shroud = max(floor + 0.0915, min(shroud, zc - 0.018 - n_side * (fan_size + 0.0005)))
    elif upright:
        shroud = floor + 0.096
    else:
        shroud = floor
    plinth_kind = s.get('plinth')
    zp = shroud if plinth_kind else floor + s.get('lip', 0.010)
    if s.get('plinth_h'):
        zp = floor + s['plinth_h']
    crown = s.get('crown', 0.016)
    if upright:
        crown = max(crown, 0.062)
    zg = H - crown                                  # top edge of the glass

    # ---- the board
    if lay == 'tower':                              # faces the front, I/O up, its top edge to the right
        bpos = Vector((min(hw - 0.074 - ZT, -(ZT - bh / 2) + 0.012), hd - 0.050, zg - 0.004 - 0.146))
        brot = Matrix(((0, 0, 1), (0, 1, 0), (-1, 0, 0)))
    elif lay == 'chimney':                          # faces the glass, I/O up, its top edge to the front
        bpos = Vector((hw - 0.022, -hd + s.get('front_gap', 0.062) + ZT, zg - 0.004 - 0.146))
        brot = Matrix(((0, 1, 0), (0, 0, -1), (-1, 0, 0)))
    else:
        tx = hw - (0.0985 if lay == 'dual' else 0.030)
        top_gap = min(0.060, max(0.010, zc - bh - shroud - (0.004 if lay == 'single' else 0.034)))
        if psu_top:
            top_gap = 0.108
        bpos = Vector((tx, hd - 0.0070 + X0, zc - top_gap - ZT))
        brot = Euler((0, 0, -HP)).to_matrix()
    bm4 = Matrix.Translation(bpos) @ brot.to_4x4()
    mount = empty('Mount_Motherboard')
    mount.matrix_world = bm4
    bf = empty('Board_Frame', parent=root)
    bf.matrix_local = bm4
    tray_x = bpos.x                                 # (standard layouts) the PCB's plane
    glass_in = -hw + 0.005
    cx = (glass_in + tray_x) / 2                    # the main chamber's centre line

    # ---- footprint
    kind, size = (s.get('corner') or [None, 0])[:2]
    left = (kind, size)
    rc = s.get('rcorner')
    right = left if lay == 'tower' else (rc[0], rc[1]) if rc else (None, 0)
    full = Outline(W, -hd, hd, left, right)
    walls = Outline(W, -hd + stage, hd, (None, 0) if stage else left, (None, 0) if stage else right) if stage else full
    closed = full.path

    def front_at(x, gap=0.005):
        """The furthest forward (smallest y) a part whose left edge is at x fits behind the front-left corner."""
        ck, cs = left
        if not ck or not cs:
            return -hd + gap
        sx, sy = cs if isinstance(cs, (list, tuple)) else (cs, cs)
        k = 1 - (x - gap + hw) / sx
        if k <= 0:
            return -hd + gap
        return -hd + gap + sy * (k if ck == 'cut' else 1 - math.sqrt(max(0.0, 1 - k * k)))

    # ---- base, feet
    prism('Floor', closed, zf, floor, 'Z', m['Body'], root)
    inset = 0.045
    foot = s.get('feet', 'block')
    places = [(sx * (hw - inset * (0.8 if W < 0.24 else 1)), sy * (hd - 0.050)) for sx in (-1, 1) for sy in (-1, 1)]
    if left[0] or right[0]:                         # keep the front feet under a cut or round corner
        places = [(x * (0.72 if y < 0 else 1), y * (0.94 if y < 0 else 1)) for x, y in places]
    if foot in ('skid', 'rail'):
        for sy in (-1, 1):
            y = sy * (hd - 0.075)
            b = box('Skid', -hw + 0.012, hw - 0.012, y - 0.014, y + 0.014, 0.0, 0.007, m['Trim'], root)
            bevel(b, 0.003, 2)
            for sx in (-1, 1):
                box('Skid_Post', sx * (hw - 0.040) - 0.012, sx * (hw - 0.040) + 0.012, y - 0.010, y + 0.010, 0.006, zf + 0.001, m['Trim'], root)
    elif foot != 'none':
        for k, (x, y) in enumerate(places):
            if foot == 'round':
                bevel(cyl(f'Foot{k}', (x, y, zf / 2 + 0.001), 0.0155, zf, 'Z', m['Trim'], root, verts=36), 0.0015, 2)
                torus(f'Foot_Ring{k}', (x, y, zf * 0.62), 0.0157, 0.0008, 'Z', m['Metal'], root, segs=36)
                cyl(f'Foot_Pad{k}', (x, y, 0.0008), 0.0135, 0.0016, 'Z', m['Rubber'], root, verts=32)
            else:
                lx, ly = (0.030, 0.040) if foot == 'wide' else (0.019, 0.027)
                if y < 0 and not upright:
                    y = max(y, front_at((x if x < 0 else -x) - lx, 0.002) + ly)
                sx, sy = math.copysign(1, x), math.copysign(1, y)
                b = box(f'Foot{k}', x - lx, x + lx, y - ly, y + ly, 0.0015, zf + 0.001, m['Body'], root)
                for v in b.data.vertices:           # tapers to the ground
                    if v.co.z < 0:
                        v.co.x -= sx * 0.004 * (1 if v.co.x * sx > 0 else -1)
                        v.co.y -= sy * 0.007 * (1 if v.co.y * sy > 0 else -1)
                bevel(b, 0.002, 2)
                box(f'Foot_Pad{k}', x - lx + 0.007, x + lx - 0.007, y - ly + 0.010, y + ly - 0.010, 0.0, 0.0018, m['Rubber'], root)
    # the slide-out dust filter underneath
    filt = perf(m, 'fine', 'Body')
    sheet('Bottom_Filter', ((-hw * 0.6, hd - 0.21, zf - 0.0006), (hw * 0.6, hd - 0.21, zf - 0.0006), (hw * 0.6, hd - 0.02, zf - 0.0006), (-hw * 0.6, hd - 0.02, zf - 0.0006)),
          filt, root)
    if lay == 'dual':                               # vented floor of the main chamber
        fy0, fy1 = max(-hd + 0.035, front_at(glass_in + 0.014)), hd - 0.03
        sheet('Floor_Vent', ((glass_in + 0.014, fy0, floor + 0.0005), (tray_x - 0.012, fy0, floor + 0.0005), (tray_x - 0.012, fy1, floor + 0.0005),
                             (glass_in + 0.014, fy1, floor + 0.0005)), perf(m, 'slot', 'Inner'), root)
        box('Floor_Shadow', glass_in + 0.016, tray_x - 0.014, fy0 + 0.002, fy1 - 0.002, floor + 0.0001, floor + 0.0003, m['Shadow'], root)

    # ---- plinth / lower rim
    visible = [walls.rl, *walls.cl, *walls.cr] if not upright else walls.path
    if front != 'glass':
        visible = [walls.rl, (-hw, -hd + 0.029)]       # the front panel covers the rest
    if plinth_kind and stage:
        visible = [full.rl, *full.cl, *full.cr]
    ribbon('Plinth', visible, 0.0022, floor - 0.001, zp, m['Body'], root)
    if plinth_kind:
        deck = offset(full.path, 0.0021) if not stage else full.path
        prism('Plinth_Deck', deck, zp - 0.0022, zp - 0.0002, 'Z', m['Inner' if not stage else 'Body'], root)
        a, b = (-hd + 0.05, hd - 0.075) if not left[0] else (full.left[1][1] + 0.012, hd - 0.075)
        z0, z1 = floor + 0.016, zp - (0.022 if lay == 'tower' else 0.018)
        if plinth_kind in ('mesh', 'louver', 'tt'):
            pat = {'mesh': 'fine', 'louver': 'vslot', 'tt': 'slot'}[plinth_kind]
            dark = box('Plinth_Dark', -hw - 0.0002, -hw, a, b, z0, z1, m['Shadow'], root)  # noqa: F841
            pm = perf(m, pat, 'Trim')
            sheet('Plinth_Vent', ((-hw - 0.0006, b, z0), (-hw - 0.0006, a, z0), (-hw - 0.0006, a, z1), (-hw - 0.0006, b, z1)), pm, root)
            for za, zb in ((z0 - 0.0025, z0), (z1, z1 + 0.0025)):
                box('Plinth_Vent_Edge', -hw - 0.0012, -hw, a - 0.002, b + 0.002, za, zb, m['Trim'], root)
            if lay == 'tower' or s.get('plinth_front'):
                xa, xb = walls.front[0][0] + 0.02, walls.front[1][0] - 0.02
                box('Plinth_Dark_Front', xa, xb, -hd - 0.0002, -hd, z0, z1, m['Shadow'], root)
                sheet('Plinth_Vent_Front', ((xa, -hd - 0.0006, z0), (xb, -hd - 0.0006, z0), (xb, -hd - 0.0006, z1), (xa, -hd - 0.0006, z1)), pm, root)
        # a seam under the glass
        ribbon('Plinth_Seam', offset(visible, -0.0004), 0.001, zp - 0.0052, zp - 0.0040, m['Shadow'], root)
    if 'plinth' in rgb:
        for dz in (0.30, 0.72):
            z = floor + (zp - floor) * dz
            ribbon('Plinth_Light', offset([(-hw, hd * 0.25), *walls.cl, (walls.front[1][0] - 0.03, -hd)], -0.0007), 0.0012, z - 0.0013, z + 0.0013,
                   m['Strip' if dz < 0.5 else 'Strip2'], root)
    if 'gap' in rgb:
        ribbon('Gap_Light', offset(visible, -0.0008), 0.0020, zp - 0.013, zp - 0.008, m['Strip'], root)
    if 'under' in rgb:
        ribbon('Under_Light', offset(visible, 0.006), 0.0020, zf - 0.0035, zf - 0.0005, m['Strip'], root)
        ribbon('Under_Light2', offset(visible, 0.0085), 0.0020, zf - 0.0035, zf - 0.0005, m['Strip2'], root)

    # ---- PSU shroud inside a single-chamber case
    fpan = 0.030 if front != 'glass' else 0.0       # depth of a front panel module
    side_zone = (hd - 0.007 - bw - 0.012, -hd + stage + fpan + 0.008)   # (rear, front) y of the tray beyond the board
    if lay == 'single' and not psu_top:
        cut = 0.052 if front == 'glass' and n_side else fpan + (0.030 if n_front else 0.004)
        if left[0] == 'cut':
            cut = max(cut, 0.07)
        elif left[0] == 'round':
            cut = max(cut, size * 0.45)
        ys = -hd + stage + cut
        if not plinth_kind:
            box('Shroud_Side', glass_in + 0.002, glass_in + 0.0032, ys, hd - 0.003, floor, shroud, m['Inner'], root)
            box('Shroud_Front', glass_in + 0.002, hw - 0.004, ys, ys + 0.0012, floor, shroud, m['Inner'], root)
            top_plate = box('Shroud_Top', glass_in + 0.002, hw - 0.004, ys, hd - 0.003, shroud - 0.0012, shroud, m['Inner'], root)
            va, vb = ys + 0.03, ys + 0.03 + min(0.16, D * 0.35)
            sheet('Shroud_Side_Vent', ((glass_in + 0.0014, vb, floor + 0.022), (glass_in + 0.0014, va, floor + 0.022),
                                       (glass_in + 0.0014, va, shroud - 0.022), (glass_in + 0.0014, vb, shroud - 0.022)), perf(m, 'hex', 'Inner'), root)
            box('Shroud_Side_Dark', glass_in + 0.0016, glass_in + 0.0019, va + 0.001, vb - 0.001, floor + 0.023, shroud - 0.023, m['Shadow'], root)
        # vents and cable openings on the shroud's top
        for k, y in enumerate(evenly(ys + 0.012, hd - 0.02, 2, 0.13)):
            x0, x1 = cx - 0.056, cx + 0.050
            box(f'Shroud_Top_Dark{k}', x0, x1, y - 0.054, y + 0.054, shroud, shroud + 0.0003, m['Shadow'], root)
            sheet(f'Shroud_Top_Vent{k}', ((x0, y - 0.054, shroud + 0.0006), (x1, y - 0.054, shroud + 0.0006), (x1, y + 0.054, shroud + 0.0006),
                                          (x0, y + 0.054, shroud + 0.0006)), perf(m, 'slot', 'Inner'), root)
        for k, y in enumerate((hd - 0.09, hd - 0.17)):
            b = box(f'Shroud_Pass{k}', tray_x - 0.030, tray_x - 0.012, y - 0.020, y + 0.020, shroud, shroud + 0.0010, m['Rubber'], root)
            bevel(b, 0.0004, 1)
        if brand and not plinth_kind:
            text('Shroud_Brand', brand, 0.016, (glass_in + 0.0011, hd - 0.075, (floor + shroud) / 2), m['Print'], root, rot=FACE['-X'],
                 max_w=0.10, max_h=0.018, extrude=0.0002)
    if psu_top:                                     # PSU chamber above the board, at the rear
        z0 = zc - 0.100
        yb = hd - 0.215
        b = box('PSU_Cover', glass_in + 0.003, hw - 0.004, yb, hd - 0.003, z0, zc - 0.001, m['Inner'], root)
        boolean(b, [box('cut', glass_in + 0.006, hw - 0.006, yb + 0.003, hd + 0.01, z0 + 0.0015, zc + 0.01, None, root)])
        bevel(b, 0.004, 3)
        if brand:
            text('Shroud_Brand', brand, 0.014, (glass_in + 0.0026, (yb + hd) / 2, z0 + 0.05), m['Print'], root, rot=FACE['-X'], max_w=0.11, max_h=0.016,
                 extrude=0.0002)

    # ---- tray and I/O wall, in the board's frame
    if upright:
        # board-frame extents: x runs down from the I/O deck, z across
        x_down = (zg - 0.004) - 0.0072 - X0 * 0       # noqa: F841
        xmax = bpos.z - (shroud + 0.001)
        if lay == 'tower':
            za, zb = -hw + 0.004 - bpos.x, hw - 0.004 - bpos.x
            tray(m, bf, xmax, za, zb, form, True)
            # the deck stops short of the cut corners
            io_wall(m, bf, walls.cl[0][1] + 0.004 - bpos.y, hd - 0.004 - bpos.y, za, zb, form, slots, None)
        else:
            za, zb = bpos.y - (hd - 0.004), bpos.y + hd - 0.004
            tray(m, bf, xmax, za, zb, form, False)
            io_wall(m, bf, -hw + 0.004 - bpos.x, hw - 0.004 - bpos.x, za, zb, form, slots, None)
    else:
        tray_front = -hd + stage + fpan + (0.012 if front == 'glass' else 0.004)
        x1 = -(tray_front - bpos.y)                  # board x runs towards the front
        side_hole = None
        if n_side:                                   # leave the tray open where side fans sit
            room = (bpos.y - (X0 + bw) - 0.004, tray_front)
            if room[0] - room[1] >= fan_size:
                side_hole = room
                x1 = X0 + bw + 0.026 if room[0] - room[1] > fan_size + 0.030 else X0 + bw + 0.003
        tray(m, bf, x1, (shroud if lay == 'single' and not psu_top else floor) - bpos.z, zc - bpos.z - 0.001, form, lay == 'dual')
        fz_top = min(zc - bpos.z - 0.056 - 0.002, ZT + 0.004)
        rs = s.get('rsize', 0.14 if W > 0.24 and lay == 'single' and H > 0.5 else 0.12)
        fy = max(-0.052 - rs / 2, -(tray_x - glass_in) + rs / 2 + 0.003)
        fz = fz_top - rs / 2 if not psu_top else ZT - 0.012 - rs / 2
        if lay == 'dual' or psu_top:
            fz = min(fz, ZT - 0.006 - rs / 2)
        fz = max(fz, PCIE_SLOT_Z + 0.0195 + rs / 2)
        if lay == 'single' and not psu_top:
            px0, px1 = -0.0745, 0.0745
            pz0, pz1 = floor + 0.0025, floor + 0.0865
        elif psu_top:
            px0, px1 = -0.0745, 0.0745
            pz0, pz1 = zc - 0.0925, zc - 0.0085
        else:
            px0, px1 = tray_x + 0.0092, tray_x + 0.0932
            pz0 = floor + max(0.012, min(0.05, (zc - floor - 0.149) * 0.25))
            pz1 = pz0 + 0.149
        # in the board's frame: y = x - tray_x, z = z - bpos.z
        io_wall(m, bf, -hw - tray_x, hw - tray_x, floor - 0.001 - bpos.z, zc + 0.002 - bpos.z, form, slots, (fy, fz, rs),
                psu=(px0 - tray_x, px1 - tray_x, pz0 - bpos.z, pz1 - bpos.z), body='Body' if s.get('body') else 'Inner')
        psu_frame(m, root, hd, px0, px1, pz0, pz1)
        if n_rear:
            fans.add((tray_x + fy, hd - 0.0070 + 0.0058 - 0.0135, bpos.z + fz), rs, '-Y')
        # a cable cover between the board and the front, or side fans on their bracket
        if side_hole:
            yb, ya = side_hole
            yc = (max(ya, yb - (yb - ya)) + yb) / 2 if yb - ya < fan_size + 0.06 else ya + fan_size / 2 + 0.018
            if x1 > X0 + bw + 0.01:
                yb = bpos.y - x1
                yc = max(ya + fan_size / 2 + 0.002, (ya + yb) / 2)
            zlo = (shroud if plinth_kind or psu_top else floor) + 0.006
            zhi = zc - 0.012
            tight = n_side * (fan_size + 0.0005) - (zhi - zlo)
            if tight > 0:                           # a snug column may use the clearance at both ends
                zlo, zhi = zlo - min(0.005, tight / 2 + 0.0005), zhi + min(0.010, tight / 2 + 0.0055)
            # a case only just tall enough: slightly smaller fans rather than one too few
            fsz = fan_size if tight <= 0.015 else max(0.112, min(fan_size, (zhi - zlo) / n_side - 0.0005))
            zs = evenly(zlo, zhi, n_side, fsz + 0.0005)
            xx = tray_x + 0.0075
            holes = [cyl('cut', (xx, yc, z), fsz * 0.475, 0.05, 'X', None, root, verts=48) for z in zs]
            br = box('Side_Bracket', xx - 0.0006 + 0.0128, xx + 0.0006 + 0.0128, ya, yb, floor, zc, m['Inner'], root)
            boolean(br, holes)
            for z in zs:
                fans.add((xx, yc, z), fsz, '-X')
            for y in (ya + 0.001, yb - 0.001):       # the bracket's upright rails
                box('Side_Rail', tray_x + 0.0062, xx + 0.0134, y - 0.001, y + 0.001, floor, zc, m['Inner'], root)
        elif lay in ('single', 'dual') and bpos.y - (X0 + bw) - tray_front > 0.075:
            y0 = bpos.y - (X0 + bw) - 0.030
            zlo = max(shroud, floor) + 0.012
            b = box('Cable_Cover', tray_x - 0.010, tray_x + 0.004, y0 - 0.030, y0, zlo, zc - 0.050, m['Inner'], root)
            bevel(b, 0.002, 2)
            if y0 - 0.045 - tray_front > 0.03 and front == 'glass':
                yy0, yy1 = tray_front + 0.006, y0 - 0.040
                box('Side_Vent_Dark', tray_x + 0.0052, tray_x + 0.0056, yy0 + 0.001, yy1 - 0.001, zlo + 0.001, zc - 0.031, m['Shadow'], root)
                sheet('Side_Vent', ((tray_x + 0.0048, yy1, zlo), (tray_x + 0.0048, yy0, zlo), (tray_x + 0.0048, yy0, zc - 0.03), (tray_x + 0.0048, yy1, zc - 0.03)),
                      perf(m, 'slot', 'Inner'), root)

    # ---- skins: right side, then glass
    ribbon('Right_Panel', offset(walls.right, 0.0), 0.0016, floor, zg if upright else H - 0.004, m['Body'], root)
    if not upright or lay == 'chimney':
        ra, rb = hd - 0.03, max(-hd + stage + 0.03, hd - (0.24 if lay != 'dual' else 0.22))
        z0, z1 = floor + 0.02, floor + (0.16 if lay == 'dual' else 0.075)
        rp = perf(m, 'hex', 'Body')
        for k, (ya, yb, za, zb) in enumerate(((ra, rb, z0, z1), *([(side_zone[0], side_zone[1], z1 + 0.03, zc - 0.03)] if n_side and side_zone[0] - side_zone[1] > 0.06 else []))):
            box(f'Right_Vent_Dark{k}', hw, hw + 0.0002, min(ya, yb), max(ya, yb), za, zb, m['Shadow'], root)
            sheet(f'Right_Vent{k}', ((hw + 0.0006, yb, za), (hw + 0.0006, ya, za), (hw + 0.0006, ya, zb), (hw + 0.0006, yb, zb)), rp, root)
    seam = s.get('window', 0.0)

    def glazing(name, pts, z0, z1, edge=0.007):
        """A pane with its printed border along the top and bottom."""
        ribbon(f'Glass_{name}', pts, 0.0035, z0, z1, m['Glass'], root)
        inner = offset(pts, 0.0037)
        for nm, a, b in (('Low', z0, z0 + edge), ('Top', z1 - edge, z1)):
            ribbon(f'Border_{name}_{nm}', inner, 0.0004, a, b, m['Border'], root)

    def upright_border(name, x, y, along, z0, z1, w=0.007):
        if along == 'y':
            box(f'Border_{name}', x + 0.0037, x + 0.0041, min(y, y + w), max(y, y + w), z0, z1, m['Border'], root)
        else:
            box(f'Border_{name}', min(x, x + w), max(x, x + w), y + 0.0037, y + 0.0041, z0, z1, m['Border'], root)

    yfr = -hd + stage                                # the glass's own front plane
    if lay == 'tower':                               # glass on the front and both cut corners, vented sides
        glazing('Corner_L', walls.cl, zp, zg)
        glazing('Front', walls.front, zp, zg)
        glazing('Corner_R', walls.cr, zp, zg)
        for nm, (a, b) in (('L', walls.left), ('R', walls.right)):
            x = a[0]
            ya, yb = max(a[1], b[1]), min(a[1], b[1])
            sgn = -1 if nm == 'L' else 1
            ribbon(f'Side_{nm}', [a, b], 0.0016, zp, zg, m['Body'], root) if nm == 'L' else None
            sheet(f'Side_Vent_{nm}', ((x + sgn * 0.0006, ya - 0.018, zp + 0.02), (x + sgn * 0.0006, yb + 0.014, zp + 0.02),
                                      (x + sgn * 0.0006, yb + 0.014, zg - 0.02), (x + sgn * 0.0006, ya - 0.018, zg - 0.02)), perf(m, 'hex', 'Trim'), root)
            box(f'Side_Vent_Dark_{nm}', x - 0.0002 if sgn < 0 else x, x if sgn < 0 else x + 0.0002, yb + 0.015, ya - 0.019, zp + 0.021, zg - 0.021, m['Shadow'], root)
        for p in (walls.cl[0], walls.cl[-1], walls.cr[0], walls.cr[-1]):       # posts between the panes
            box('Post', p[0] - 0.0022, p[0] + 0.0022, p[1] - 0.0008, p[1] + 0.0036, zp, zg, m['Trim'], root)
        ribbon('Rear_Panel', [walls.rr, walls.rl], 0.0014, floor, zg, m['Body'], root)
        sheet('Rear_Vent', ((hw * 0.7, hd + 0.0006, zp + 0.05), (-hw * 0.7, hd + 0.0006, zp + 0.05), (-hw * 0.7, hd + 0.0006, zg - 0.05), (hw * 0.7, hd + 0.0006, zg - 0.05)),
              perf(m, 'hex', 'Trim'), root)
    else:
        if lay == 'chimney':
            ribbon('Rear_Panel', [walls.rr, walls.rl], 0.0014, floor, zg, m['Body'], root)
            sheet('Rear_Vent', ((hw - 0.02, hd + 0.0006, zp + 0.02), (-hw + 0.02, hd + 0.0006, zp + 0.02), (-hw + 0.02, hd + 0.0006, zg - 0.02),
                                (hw - 0.02, hd + 0.0006, zg - 0.02)), perf(m, 'fine', 'Body'), root)
        ly = walls.left[1][1] if front == 'glass' else yfr + fpan
        lpts = [walls.rl, (-hw, ly)]
        if s.get('side') == 'mesh':                  # a perforated side instead of glass
            ribbon_sheet('Left_Mesh', lpts, zp, zg, perf(m, 'fine', 'Body'), root)
            for y in (hd - 0.010, ly):
                box('Left_Edge', -hw, -hw + 0.003, y, y + 0.010, zp, zg, m['Body'], root)
        elif seam:                                   # a metal panel with a window in it
            pl = box('Side_Panel', -hw - 0.0002, -hw + 0.0018, ly, hd, zp, zg, m['Body'], root)
            wz0 = max(zp, shroud if not plinth_kind else zp) + (seam if plinth_kind or lay != 'single' else 0.006)
            cutp = rounded_rect(hd - ly - 2 * seam, zg - seam - wz0, 0.010, (hd + ly) / 2, (zg - seam + wz0) / 2)
            boolean(pl, [prism('cut', cutp, -hw - 0.01, -hw + 0.01, 'X', None, root)])
            prism('Glass_Left', rounded_rect(hd - ly - 2 * seam + 0.008, zg - seam - wz0 + 0.008, 0.012, (hd + ly) / 2, (zg - seam + wz0) / 2),
                  -hw + 0.0020, -hw + 0.0048, 'X', m['Glass'], root)
        else:
            glazing('Left', lpts, zp, zg)
            upright_border('Left_Rear', -hw, hd - 0.0072, 'y', zp, zg)
            if front != 'glass':
                upright_border('Left_Front', -hw, ly + 0.0002, 'y', zp, zg)
        if not seam:                                 # rear edge post and the panel's thumbscrews
            box('Post_Rear', -hw, -hw + 0.0045, hd - 0.0035, hd, floor, zg, m['Body'], root)
        for z in (zp + 0.028, zg - 0.028):
            for x in (-hw + 0.0045, hw - 0.0045):
                cyl('Thumbscrew', (x, hd + 0.0030, z), 0.0046, 0.0060, 'Y', m['Metal'], root, verts=20)
                torus('Thumbscrew_Knurl', (x, hd + 0.0052, z), 0.0046, 0.0006, 'Y', m['Metal'], root, segs=20)

    # ---- the front
    pane_x = hw - s.get('pillar', 0.016) if lay in ('single', 'chimney') else (tray_x + 0.004 if lay == 'dual' else hw)
    if s.get('pane_x') is not None:
        pane_x = -hw + W * s['pane_x']
    if lay != 'tower' and front == 'glass':
        fx0, fx1 = walls.cl[-1][0], pane_x
        if not stage:
            if left[0]:
                glazing('Corner', walls.cl, zp, zg)
            if left[0] == 'cut':                     # slim joints where the panes meet
                for p in (walls.cl[0], walls.cl[-1]):
                    box('Joint', p[0] - 0.0007, p[0] + 0.0010, p[1] - 0.0006, p[1] + 0.0036, zp, zg, m['Border'], root)
            glazing('Front', [(fx0, yfr), (fx1, yfr)], zp, zg)
            if s.get('post'):                        # a real post at the corner (not a frameless one)
                b = box('Corner_Post', -hw, -hw + 0.012, yfr, yfr + 0.012, floor, H - 0.004, m['Body'], root)
                bevel(b, 0.002, 2)
        upright_border('Front_Right', fx1 - 0.007, yfr, 'x', zp, zg)
        # the opaque part right of the glass: a slim pillar, or a dual-chamber case's own panel
        pane = s.get('pane', 'solid')
        ptop = zg if s.get('crown', 0) > 0.03 else H - 0.004
        far = [(fx1, yfr), *walls.cr] if not right[0] or lay == 'single' else [(fx1, yfr), walls.cr[0]]
        width = far[-1][0] - fx1
        if pane in ('mesh', 'hex', 'vslot', 'tri') and width > 0.03:
            pat = {'mesh': 'fine'}.get(pane, pane)
            ribbon('Pane_Frame_L', [(fx1, yfr), (fx1 + 0.006, yfr)], 0.010, floor, ptop, m['Body'], root)
            ribbon('Pane_Frame_R', [(far[-1][0] - 0.006, yfr), far[-1]], 0.010, floor, ptop, m['Body'], root)
            for a, b in ((floor, zp + 0.004), (ptop - 0.010, ptop)):
                ribbon('Pane_Frame', [(fx1, yfr), far[-1]], 0.010, a, b, m['Body'], root)
            ribbon_sheet('Pane_Mesh', [(fx1, yfr + 0.002), (far[-1][0], yfr + 0.002)], zp, ptop - 0.008, perf(m, pat, 'Trim'), root)
            box('Pane_Dark', fx1 + 0.002, far[-1][0] - 0.002, yfr + 0.012, yfr + 0.013, zp, ptop - 0.01, m['Shadow'], root)
        else:
            o = ribbon('Pane', far, 0.010 if width < 0.03 else 0.003, floor, ptop, m['Body'], root)
            if width > 0.03:
                ribbon('Pane_Seam', [(fx1 + 0.0004, yfr - 0.0003), (fx1 + 0.0016, yfr - 0.0003)], 0.001, zp, ptop, m['Shadow'], root)
        if right[0] and lay != 'single':             # an angled right-hand corner (NZXT H6): mesh with fans behind it
            a, b = Vector((*walls.cr[0], 0)), Vector((*walls.cr[-1], 0))
            if s.get('rcorner_mesh'):
                ribbon_sheet('Angle_Mesh', walls.cr, zp, ptop - 0.004, perf(m, 'fine', 'Trim'), root)
                for q0, q1 in ((floor, zp + 0.004), (ptop - 0.008, ptop)):
                    ribbon('Angle_Frame', walls.cr, 0.004, q0, q1, m['Body'], root)
                mid, d = (a + b) / 2, (b - a).normalized()
                n = Vector((-d.y, d.x, 0))
                ang = math.atan2(d.y, d.x)
                for z in evenly(zp + 0.01, zc - 0.01, s.get('fa', 0), 0.1205):
                    # seen through the front glass: the blades show inwards
                    fans.add(tuple(mid + n * 0.018 + Vector((0, 0, z))), 0.12, (0, 0, ang + math.pi))
            else:
                ribbon('Angle', walls.cr, 0.003, floor, ptop, m['Body'], root)
    elif lay != 'tower':
        # a front panel module: frame, infill, fans behind
        x0, x1, z0, z1 = -hw + 0.0002, hw - 0.0002, zf + 0.002, H - 0.002
        fr = s.get('frame', 0.012)
        lowlip = s.get('chin', 0.030)
        r = s.get('radius', 0.010)
        body = prism('Front_Frame', rounded_rect(x1 - x0, z1 - z0, r, 0, (z0 + z1) / 2), -hd, -hd + fpan - 0.002, 'Y', m['Front' if front != 'glass' else 'Body'], root)
        ix0, ix1, iz0, iz1 = x0 + fr, x1 - fr, z0 + lowlip, z1 - s.get('brow', fr)
        boolean(body, [prism('cut', rounded_rect(ix1 - ix0, iz1 - iz0, max(0.002, r * 0.6), (ix0 + ix1) / 2, (iz0 + iz1) / 2), -hd - 0.01, -hd + 0.05, 'Y', None, root)])
        bevel(body, 0.0014, 2)
        back = {'mesh': 'sq', 'holes': 'big', 'tri': 'tri', 'fine': 'fine', 'hex': 'hex'}.get(front, 'fine')
        depth = {'mesh': 0.003, 'holes': 0.002, 'tri': 0.002, 'fine': 0.002, 'hex': 0.003}.get(front, 0.016)
        if front == 'solid':
            p = prism('Front_Solid', rounded_rect(ix1 - ix0 + 0.002, iz1 - iz0 + 0.002, max(0.002, r * 0.6), (ix0 + ix1) / 2, (iz0 + iz1) / 2), -hd + 0.0016, -hd + 0.006, 'Y',
                      m['Front'], root)
            bevel(p, 0.001, 2)
        elif front == 'tinted':
            prism('Glass_Front', rounded_rect(ix1 - ix0 + 0.004, iz1 - iz0 + 0.004, max(0.002, r * 0.6), (ix0 + ix1) / 2, (iz0 + iz1) / 2), -hd + 0.002, -hd + 0.0055, 'Y',
                  m['Glass'], root)
        else:
            y = -hd + depth
            sheet('Front_Mesh', ((ix0 - 0.001, y, iz0 - 0.001), (ix1 + 0.001, y, iz0 - 0.001), (ix1 + 0.001, y, iz1 + 0.001), (ix0 - 0.001, y, iz1 + 0.001)),
                  perf(m, back, 'Front' if front in ('mesh', 'holes', 'tri', 'fine', 'hex') else 'Inner'), root)
        cxf, czf, iw, ih = (ix0 + ix1) / 2, (iz0 + iz1) / 2, ix1 - ix0, iz1 - iz0
        if front == 'slats':
            slats(m, root, ix0, ix1, iz0, iz1, -hd + 0.0008, 0.012, s.get('pitch', 0.012), s.get('slat', 0.0045), ['Trim'])
        elif front == 'wood':
            slats(m, root, ix0, ix1, iz0, iz1, -hd - 0.001, 0.013, s.get('pitch', 0.020), s.get('slat', 0.0125), ['Wood', 'Wood2'])
        elif front == 'chevron':
            lines = []
            for k in range(-14, 40):
                z = iz0 + k * 0.014
                lines += [((ix0, z + iw * 0.45), (cxf, z)), ((cxf, z), (ix1, z + iw * 0.45))]
            bars_in(m, root, 'Front_Chevrons', lines, 0.0050, ix0, ix1, iz0, iz1, -hd + 0.0008, 0.010, 'Trim')
        elif front == 'diag':
            lines = [((ix0, iz0 - iw + k * 0.0125), (ix1, iz0 + k * 0.0125)) for k in range(int((ih + iw) / 0.0125) + 1)]
            bars_in(m, root, 'Front_Diagonals', lines, 0.0050, ix0, ix1, iz0, iz1, -hd + 0.0008, 0.008, 'Trim')
        if front == 'x' or s.get('xbars'):           # a braced front (HAF, Hyperion, Warthog)
            lines = [((ix0, iz1), (cxf, czf)), ((ix1, iz1), (cxf, czf)), ((ix0, iz0), (cxf, czf)), ((ix1, iz0), (cxf, czf))]
            bars_in(m, root, 'Front_Brace', lines, s.get('xbars') or 0.020, ix0 - 0.004, ix1 + 0.004, iz0 - 0.004, iz1 + 0.004, -hd - 0.010, 0.016, 'Trim')
            bevel(cyl('Front_Brace_Hub', (cxf, -hd - 0.004, czf), 0.019, 0.016, 'Y', m['Trim'], root, verts=6), 0.002, 2)
        if 'edge' in rgb:
            for x in (ix0 - 0.004, ix1 + 0.004):
                box('Front_Light', x - 0.0011, x + 0.0011, -hd - 0.0007, -hd + 0.001, iz0, iz1, m['Strip'], root)
        for z in evenly(iz0 - 0.004, iz1 + 0.004, n_front, fan_size + 0.001):
            fans.add((0 if W < 0.26 else cxf, -hd + fpan + 0.0125, z), fan_size, '-Y')
        if s.get('chin_wood'):
            b = box('Chin_Wood', ix0, ix1, -hd - 0.0016, -hd + 0.002, z0 + 0.008, iz0 - 0.006, m['Wood'], root)
            bevel(b, 0.0015, 2)
        if brand and lowlip >= 0.024 and s.get('io') != 'front':
            text('Front_Logo', brand, 0.010, (0, -hd - 0.0002, z0 + lowlip * 0.5), m['Print'], root, rot=FACE['-Y'], max_w=W * 0.4, max_h=0.010)

    # ---- bottom and top fans
    if n_bottom and not upright:
        y0, y1 = -hd + stage + fpan + (size if left[0] == 'cut' and not isinstance(size, (list, tuple)) else 0) * 0.4 + 0.012, hd - 0.012
        zb = max(floor, shroud if lay == 'single' else floor, zp if plinth_kind else 0)
        for y in evenly(y0, y1, n_bottom, fan_size + 0.0005):
            fans.add((cx, y, zb + 0.0140), fan_size, '+Z')
    rad = s.get('rad', {'tower': 'right', 'chimney': 'front'}.get(lay, 'top'))
    if n_top:
        if upright:
            fs = 0.14 if lay == 'tower' else 0.12
            ty = bpos.y - 0.052 - fs / 2 if lay == 'tower' else 0.0
            for c in evenly(-hw + 0.02 if lay == 'tower' else -hd + 0.01, hw - 0.02 if lay == 'tower' else hd - 0.01, n_top, fs + 0.001):
                fans.add((c, ty, H - 0.034) if lay == 'tower' else (-hw + 0.066, c, zg - 0.018), fs, '-Z')

    # ---- crown and top
    ring = [full.rl, *full.cl, *full.cr, full.rr]
    ribbon('Crown', ring, 0.0022, zg, H - 0.0015, m['Body'], root, closed=True)
    if crown > 0.03 and not upright:                 # a deep band hides what hangs from the top
        ribbon('Crown_Seam', offset([full.rl, *full.cl, *full.cr], -0.0004), 0.001, zg + 0.003, zg + 0.0042, m['Shadow'], root)
    top_kind = s.get('top', 'mesh')
    rim = 0.012 if W < 0.3 else 0.016
    if upright and lay == 'tower':                   # sloped cap: smaller at the very top
        lo, hi = ring, offset(ring, 0.022, True)
        bm = bmesh.new()
        a = [bm.verts.new((*p, H - 0.026)) for p in offset(lo, -0.0005, True)]
        b = [bm.verts.new((*p, H)) for p in hi]
        for i in range(len(a)):
            j = (i + 1) % len(a)
            bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(b)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bevel(mesh_from_bm('Top_Cap', bm, m['Body'], root), 0.0015, 2)
        inner = offset(hi, 0.014, True)
        poly_sheet('Top_Dark', offset(inner, 0.001, True), H + 0.0003, m['Shadow'], root)
        poly_sheet('Top_Mesh', inner, H + 0.0007, perf(m, 'hex', 'Trim'), root)
    else:
        inner = offset(ring, rim, True)
        ribbon('Top_Rim', ring, rim, H - 0.0045, H, m['Body'], root, closed=True, bev=0.0012)
        # main vent over the main chamber, plain over the back of a dual-chamber case
        split = tray_x + 0.006 if lay == 'dual' else None
        if top_kind in ('mesh', 'hex', 'slots', 'holes', 'vslot'):
            pat = {'mesh': 'fine', 'hex': 'hex', 'slots': 'slot', 'holes': 'big', 'vslot': 'vslot'}[top_kind]
            poly_sheet('Top_Mesh', inner, H - 0.0022, perf(m, pat, 'Trim'), root)
            ribbon('Top_Filter_Rim', offset(ring, rim - 0.0006, True), 0.0030, H - 0.0030, H - 0.0010, m['Trim'], root, closed=True)
        elif top_kind == 'glass':
            prism('Glass_Top', inner, H - 0.0045, H - 0.0010, 'Z', m['Glass'], root)
        else:
            prism('Top_Solid', inner, H - 0.0040, H - 0.0006, 'Z', m['Body'], root)
        if split and top_kind != 'solid':
            x_in = hw - rim
            box('Top_Back', split, x_in + 0.001, -hd + rim + (0.07 if right[0] else 0), hd - rim, H - 0.0040, H - 0.0006, m['Body'], root)
        if not upright:                              # the bracket a top radiator or fans screw to
            bx0, bx1 = glass_in + 0.004, min(tray_x - 0.012, glass_in + 0.150)
            by0, by1 = max(-hd + stage + max(0.028, fpan) + (0.03 if left[0] else 0), front_at(bx0)), hd - 0.022
            br = box('Top_Bracket', bx0, bx1, by0, by1, zc - 0.0012, zc, m['Inner'], root)
            mid = (bx0 + bx1) / 2
            cut = [box('cut', bx0 + 0.013, bx1 - 0.013, y - 0.055, y + 0.055, zc - 0.01, zc + 0.01, None, root) for y in evenly(by0, by1, 3, 0.119)]
            boolean(br, cut)
            for sx in (bx0 + 0.0065, bx1 - 0.0065):   # screw slots along both rails
                for y in np.arange(by0 + 0.02, by1 - 0.01, 0.030):
                    box('Bracket_Slot', sx - 0.0017, sx + 0.0017, y - 0.010, y + 0.010, zc - 0.0016, zc - 0.0011, m['Shadow'], root)

    # ---- radiator and PSU places
    R0 = Euler((HP, 0, -HP)).to_matrix()             # Mount_Radiator's turn: length along -Y, outer face up
    if rad == 'top':
        clear = (zc - bpos.z - ZT) >= 0.052
        if clear and tray_x - glass_in > 0.160:
            pos, name = Vector((cx, 0, 0)), 'Fit_Radiator'
        else:
            pos, name = Vector((glass_in + 0.0035, 0, 0)), 'Fit_RadiatorEdge'
        # Keep a 360 mm radiator behind the front wall and behind a cut or rounded corner.
        ahead = -hd + stage + (fpan if fpan else 0.004) + (0.026 if n_front else 0)
        left_edge = pos.x - (0.061 if name == 'Fit_Radiator' else 0.0)
        room = tray_x - 0.004 - 0.122 - left_edge
        while room > 0 and hd - 0.004 - max(ahead, front_at(left_edge)) < 0.410 and max(ahead, front_at(left_edge)) > ahead:
            pos.x, left_edge, room = pos.x + 0.002, left_edge + 0.002, room - 0.002
        pos.y, pos.z = (max(ahead, front_at(left_edge)) + hd - 0.004) / 2, zc - 0.0014
        rot = R0
    elif rad == 'bottom':
        pos, name, rot = Vector((cx, 0, floor + 0.002)), 'Fit_Radiator', Matrix(((0, 0, 1), (-1, 0, 0), (0, -1, 0)))
    elif rad in ('front', 'right', 'left'):
        # upright: length along Z (hoses at the bottom), outer face to that wall
        zz = {'front': (zp + zc) / 2, 'right': (shroud + zg) / 2, 'left': (zg + shroud) / 2}[rad]
        if rad == 'front':
            pos = Vector((cx if not upright else 0, -hd + stage + (fpan or 0.0) + (0.0275 if n_front else 0.006), zz))
            rot = Matrix(((0, 0, -1), (0, -1, 0), (-1, 0, 0)))
        elif rad == 'right':
            pos = Vector((hw - 0.006, bpos.y - 0.068, zz))
            rot = Matrix(((0, 1, 0), (0, 0, -1), (-1, 0, 0)))
        else:
            pos = Vector((-hw + 0.006, 0, zz))
            rot = Matrix(((0, -1, 0), (0, 0, 1), (-1, 0, 0)))
        name = 'Fit_Radiator'
    fit = empty(name)
    fit.matrix_world = Matrix.Translation(pos) @ rot.to_4x4()
    # the older mount, for anything that places parts without measuring them (a 120 mm radiator)
    mr = empty('Mount_Radiator')
    shift = Vector((0, -0.027, -0.061)) if name == 'Fit_Radiator' else Vector((0, -0.027, -0.122))
    mr.matrix_world = fit.matrix_world @ Matrix.Translation(shift)

    if lay == 'dual':                                # upright, its fan to the right-hand vent
        prot = Matrix(((0, 0, 1), (0, -1, 0), (1, 0, 0)))
        ppos = Vector((tray_x + 0.0085, hd - 0.0012, (pz0 + pz1) / 2))
    else:                                            # lying, fan down
        prot = Euler((math.pi, 0, 0)).to_matrix()
        ppos = Vector((0, hd - 0.0012, zc - 0.006 if psu_top else floor + 0.0895))
        if upright:
            ppos = Vector((0, hd - 0.0016, floor + 0.0895))
    pf = empty('Fit_PSU')
    pf.matrix_world = Matrix.Translation(ppos) @ prot.to_4x4()
    pm = empty('Mount_PSU')
    pm.matrix_world = pf.matrix_world @ Matrix.Translation((0, 0.080, 0))

    # ---- front I/O
    io = s.get('io', 'top')
    if lay == 'tower':
        io_strip(m, root, (-0.045, -hd + 0.0085, H - 0.0135), (1, 0, 0), (0, -0.76, 0.65))
    elif io == 'plinth':
        yy = (walls.left[1][1] if front == 'glass' else yfr + fpan) + 0.105
        io_strip(m, root, (-hw - 0.0003, yy, (floor + zp) / 2 + 0.002), (0, -1, 0), (-1, 0, 0))
    elif io == 'front':
        zz = (zf + 0.002 + s.get('chin', 0.030) / 2) if front != 'glass' else (floor + zp) / 2
        io_strip(m, root, (-0.036, -hd - (0.0018 if s.get('chin_wood') else 0.0003), zz), (1, 0, 0), (0, -1, 0))
    elif io == 'pane':
        io_strip(m, root, ((pane_x + hw) / 2, yfr - 0.0003, zc - 0.05), (0, 0, -1), (0, -1, 0), True)
    else:
        io_strip(m, root, (hw - (0.030 if lay == 'dual' else 0.017) - 0.0, -hd + max(0.026, rim + 0.012) + (0.05 if right[0] else 0), H + 0.0001), (0, 1, 0), (0, 0, 1), True)
        b = box('IO_Plate', hw - (0.040 if lay == 'dual' else 0.026), hw - (0.020 if lay == 'dual' else 0.008), -hd + 0.014 + (0.05 if right[0] else 0),
                -hd + 0.130 + (0.05 if right[0] else 0), H - 0.0035, H, m['Trim'], root)  # noqa: F841

    # ---- signature features
    if s.get('handle') == 'bars':                    # a tube handle across the front and rear of the top
        for y in (-hd + 0.030, hd - 0.030):
            a, h = hw * 0.62, 0.032
            pipe('Handle', [(-a, y, H - 0.002), (-a, y, H + h * 0.7), (-a * 0.97, y, H + h), (-a * 0.8, y, H + h), (0, y, H + h), (a * 0.8, y, H + h),
                            (a * 0.97, y, H + h), (a, y, H + h * 0.7), (a, y, H - 0.002)], 0.0045, m['Metal' if not s.get('trim') else 'Trim'], root)
            for sx in (-1, 1):
                cyl('Handle_Foot', (sx * a, y, H + 0.001), 0.0075, 0.003, 'Z', m['Body'], root, verts=24)
    elif s.get('handle') == 'rails':                 # full-length grab rails above the case
        for sx in (-1, 1):
            x = sx * (hw - 0.012)
            pipe('Rail', [(x, -hd + 0.01, H - 0.02), (x, -hd + 0.004, H + 0.012), (x, -hd + 0.03, H + 0.026), (x, 0, H + 0.026), (x, hd - 0.05, H + 0.026),
                          (x, hd - 0.015, H + 0.012), (x, hd - 0.015, H - 0.004)], 0.0065, m['Trim'], root)
    if s.get('spotlights'):                          # the stage's lamps under its canopy
        for x in (-hw * 0.45, hw * 0.45):
            cyl('Lamp', (x, -hd + stage * 0.55, zg - 0.012), 0.008, 0.022, 'Z', m['Trim'], root, verts=24)
            cyl('Lamp_Light', (x, -hd + stage * 0.55, zg - 0.0236), 0.0065, 0.001, 'Z', m['LED'], root, verts=24)
    if 'corner' in rgb:                              # a light line between glass and panel
        box('Corner_Light', pane_x - 0.0012, pane_x + 0.0012, yfr - 0.0012, yfr + 0.001, zp, H - 0.006, m['Strip'], root)
        box('Corner_Light_Top', pane_x - 0.0012, pane_x + 0.0012, yfr, yfr + 0.09, H - 0.0005, H + 0.0008, m['Strip2'], root)
    if 'frame' in rgb:                               # a light line round the glass
        ribbon('Frame_Light', offset(visible, -0.0005), 0.0012, zp + 0.0005, zp + 0.0022, m['Strip'], root)
        ribbon('Frame_Light_Top', offset(visible, -0.0005), 0.0012, zg - 0.0022, zg - 0.0005, m['Strip'], root)
    if s.get('shelf'):                               # a stepped inner deck behind the front glass
        b = box('Inner_Deck', glass_in + 0.006, tray_x - 0.004, yfr + 0.008, yfr + 0.055, zp, zp + 0.018, m['Inner'], root)
        bevel(b, 0.003, 2)
        if 'shelf' in rgb:
            for k in range(8):
                xa = glass_in + 0.010 + k * (tray_x - glass_in - 0.018) / 8
                box(f'Deck_Light{k}', xa, xa + (tray_x - glass_in - 0.018) / 8, yfr + 0.0072, yfr + 0.0082, zp + 0.003, zp + 0.015, m[f'Fan_RGB{k}'], root)
    scr = s.get('screen')
    if scr == 'corner':                              # a tall touch display on the cut corner
        a, b = Vector((*walls.cl[0], 0)), Vector((*walls.cl[-1], 0))
        d = (b - a).normalized()
        c = (a + b) / 2 + Vector((d.y, -d.x, 0)) * 0.0024
        screen(m, root, 'Display', (c.x, c.y, (zp + zg) / 2), tuple(d), (d.y, -d.x, 0), (b - a).length - 0.012, zg - zp - 0.012, '10:09')
    elif scr == 'matrix':                            # a dot-matrix band low on the side
        z0, z1 = zp + 0.004, zp + 0.050
        box('Matrix_Band', -hw + 0.0045, -hw + 0.0060, -hd + 0.02, hd - 0.012, z0, z1, m['Gloss'], root)
        text('Matrix_Text', 'MATRIX 900', 0.030, (-hw + 0.0043, 0.0, (z0 + z1) / 2), m['LED'], root, rot=FACE['-X'], max_w=D * 0.72, max_h=0.026)
    elif scr == 'inner':                             # a wide display on the band above the board
        screen(m, root, 'Display', (tray_x - 0.012, bpos.y - 0.02, zc - 0.034), (0, -1, 0), (-1, 0, 0), 0.22, 0.050)
    elif scr == 'front':
        screen(m, root, 'Display', ((-hw + pane_x) / 2, yfr - 0.0006, (zp + zg) / 2), (1, 0, 0), (0, -1, 0), pane_x + hw - 0.030, zg - zp - 0.030, '10:09')
    elif scr == 'mirror':
        box('Mirror', -hw + 0.012, pane_x - 0.012, yfr - 0.0012, yfr - 0.0004, zp + 0.010, zg - 0.010, m['Metal'], root)
    elif scr == 'mini':                              # a small temperature read-out by the board
        screen(m, root, 'Display', (tray_x - 0.004, bpos.y - 0.06, floor + 0.026), (0, -1, 0), (-1, 0, 0), 0.055, 0.018, '35°C')
    elif scr == 'temp':                              # segments shining through the plinth
        text('Digital_Temp', '47°C   52°C', 0.014, (-hw - 0.0006, 0, (floor + zp) / 2 + 0.004), m['Strip'], root, rot=FACE['-X'], max_w=D * 0.6, max_h=0.014)
    if s.get('emblem') and brand:                    # name down the front pillar or on the plinth
        text('Emblem', brand, 0.013, (hw * 0.55 if lay != 'tower' else 0, -hd - 0.0003, (floor + zp) / 2 if lay != 'tower' else zp - 0.010), m['Print'], root, rot=FACE['-Y'], max_w=W * 0.3,
             max_h=min(0.012, (zp - floor) * 0.7))
    if front == 'glass' and brand and not s.get('emblem') and lay != 'tower' and io != 'front':
        text('Emblem', brand, 0.010, (cx, -hd - 0.0003, (floor + min(zp, floor + 0.03)) / 2 if not plinth_kind else floor + (zp - floor) * 0.45), m['Print'], root,
             rot=FACE['-Y'], max_w=W * 0.3, max_h=0.0075 if not plinth_kind else 0.011)
    if s.get('kit'):
        custom.KITS[s['kit']](dict(m=m, root=root, s=s, job=job, D=D, W=W, H=H, hw=hw, hd=hd, zf=zf, floor=floor, zp=zp, zg=zg, zc=zc,
                                   tray_x=tray_x, glass_in=glass_in, stage=stage, fpan=fpan, fans=fans, white=job.get('white')))
    if s.get('lift'):                                # raised off the ground by its own frame
        for o in bpy.data.objects:
            if o.parent is None:
                o.location.z += s['lift']
    bpy.context.view_layer.update()
    return {'view': (-1.1, -1.35, 0.6), 'hide': ('Glass',)}
