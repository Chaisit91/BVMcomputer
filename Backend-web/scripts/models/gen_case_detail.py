"""Details read off the product photos, shared by every case of gen_case.py: lit fans, the
printed border of the glass, front ports, right-hand vents, feet, words printed on the case and
small signature parts. What each case has is listed in caseShapes.ts.

Lights are textures: a fan's blades and the glow behind them take one small picture of the
photo's colours, so seven fans of different colours still make a small file.
"""
import colorsys
import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

import gen_case as g
from gen_common import Mats, bevel, boolean, box, case_fan, cyl, join, mesh_from_bm, pipe, prism, rounded_rect, torus

HP = math.pi / 2
RED = '#e0262e'


def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def add_mat(m, name, spec):
    if name not in m:
        m[name] = Mats({name: spec})[name]
    return m[name]


# --------------------------------------------------------------------------- lit pictures
def picture(name, px):
    h, w = px.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=px.shape[2] == 4 and bool((px[..., 3] < 1).any()))
    img.pixels.foreach_set(np.clip(px, 0, 1).astype(np.float32).ravel())
    img.pack()
    return img


def lit_material(name, px, strength=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = mat.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1)
    b.inputs['Roughness'].default_value = 0.35
    t = mat.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = picture(name, px)
    mat.node_tree.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = strength
    return mat


def fan_picture(look, colours, n=128):
    """Colours over a fan's face: `colours` from its top to its bottom, or round the clock for
    'conic'. Blender wants linear values in an sRGB picture's pixels to be given as sRGB."""
    y, x = (np.mgrid[0:n, 0:n] + 0.5) / n * 2 - 1
    r, a = np.hypot(x, y), np.arctan2(y, x)
    px = np.ones((n, n, 4))
    if not colours:                                      # all round the rainbow
        h = (a / (2 * math.pi)) % 1
        for c in range(3):
            px[..., c] = 0.30 + 0.70 * np.clip(np.abs((h * 6 + (0, 4, 2)[c]) % 6 - 3) - 1, 0, 1)
    else:
        cs = np.array([hexrgb(c) for c in (colours or ['#ffffff'])])
        t = ((a / (2 * math.pi) + 0.75) % 1 if 'conic' in look else (1 - y) / 2) * (len(cs) - 1 if 'conic' not in look else len(cs))
        if 'conic' in look:
            cs = np.vstack([cs, cs[:1]])
        for c in range(3):
            px[..., c] = np.interp(t, np.arange(len(cs)), cs[:, c])
    k = 0.80 + 0.20 * np.cos((r - 0.62) * 3.2)          # brightest along the middle of the blades
    if 'glow' in look:                                   # a bright inner ring, blades fading out
        k = 0.30 + 0.95 * np.exp(-((r - 0.46) / 0.16) ** 2)
        white = np.exp(-((r - 0.44) / 0.07) ** 2)[..., None] * 0.45
        px[..., :3] = px[..., :3] * (1 - white) + white
    px[..., :3] *= k[..., None]
    return px


def uv_face(o, size):
    """UVs of anything lying across a fan: the fan's square is the whole picture."""
    me = o.data
    uv = me.uv_layers.get('UV') or me.uv_layers.new(name='UV')
    for l in me.loops:
        co = me.vertices[l.vertex_index].co
        uv.data[l.index].uv = (co.x / size + 0.5, co.z / size + 0.5)


def annulus(name, outer, inner, y, mat):
    """A flat ring between two closed outlines of the same length, in the plane y."""
    bm = bmesh.new()
    a, b = ([bm.verts.new((p[0], y, p[1])) for p in pts] for pts in (outer, inner))
    n = len(a)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return mesh_from_bm(name, bm, mat, None)


def circle(r, n=40):
    return [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]


class Fans:
    """The case's fans. `look` joins what the photo shows: plain, disc (blades lit in `colours`),
    conic (a rainbow round the clock), ring / square (only the rim is lit), glow (a bright inner
    ring), octa (a neon line on the frame), bars (lit edges), hub (a white line round the hub)."""

    def __init__(self, m, root, look='plain', colours=None, hub=None):
        self.m, self.root, self.hub = m, root, hub
        self.look = set((look or 'plain').split('+'))
        self.colours = colours or {}
        self.made, self.count, self.used = {}, 0, {}

    def _base(self, size):
        before = set(bpy.data.objects)
        case_fan('Fan', (0, 0, 0), size, 'Y', 0.025, self.m, None, front_sign=-1, blade_count=9, cable=False)
        parts = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
        for o in parts:
            bpy.ops.object.select_all(action='DESELECT')
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.convert(target='MESH')
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        blades = next(o for o in parts if o.name.startswith('Fan_Blades'))
        rest = [o for o in parts if o is not blades]
        if self.hub:
            words(self.m, None, [(self.hub, None)], (0, -0.0125, 0), (1, 0, 0), (0, -1, 0), size * 0.050, size * 0.20, 'HubPrint', out=rest)
        frame = join(rest, f'FanModel{int(size * 1000)}')
        out = (frame.data, blades.data)
        for o in (frame, blades):
            o.data.use_fake_user = True
            bpy.data.objects.remove(o, do_unlink=True)
        return out

    def _lights(self, size, key):
        look, n = self.look, len(self.made)
        px = fan_picture(look, [c for c in key.split('>') if c])
        mat = lit_material(f'Fan_Light{n}', px, 1.15)
        parts, r = [], size * 0.47
        if look & {'disc', 'conic', 'glow'}:
            o = bpy.data.objects.new('Blades', self.made[size][1].copy())
            bpy.context.collection.objects.link(o)
            o.data.materials.clear()
            o.data.materials.append(mat)
            uv_face(o, size)
            parts.append(o)
            dim = px.copy()
            dim[..., :3] *= 0.70
            back = annulus('Glow', circle(r * 0.97), circle(r * 0.30), 0.0075, lit_material(f'Fan_Glow{n}', dim, 0.9))
            uv_face(back, size)
            parts.append(back)
        if 'ring' in look:
            o = annulus('Ring', circle(size * 0.497), circle(r * 0.93), -0.0135, mat)
            uv_face(o, size)
            parts.append(o)
        if 'square' in look:
            o = annulus('Square', rounded_rect(size * 0.985, size * 0.985, size * 0.10), rounded_rect(size * 0.90, size * 0.90, size * 0.16), -0.0137, mat)
            uv_face(o, size)
            parts.append(o)
        if 'octa' in look:
            s, c = size * 0.485, size * 0.36
            line = lambda k: [(a * k, b * k) for a, b in ((s, c), (c, s), (-c, s), (-s, c), (-s, -c), (-c, -s), (c, -s), (s, -c))]  # noqa: E731
            parts.append(annulus('Neon', line(1.0), line(0.965), -0.0136, self.m['LED']))
        if 'hub' in look:
            parts.append(annulus('HubRing', circle(r * 0.355), circle(r * 0.325), -0.0127, self.m['LED']))
        if 'bars' in look:                               # lit side edges of the frame
            for sx in (-1, 1):
                b = box('Bar', sx * size * 0.5 - 0.0005, sx * size * 0.5 + 0.0005, -0.0125, -0.0065, -size * 0.27, size * 0.27, self.m['Strip'] if 'octa' in look else mat, None)
                g.select_only(b)
                bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
                uv_face(b, size)
                parts.append(b)
        for o in parts:                                  # one UV layer name, so the join keeps them all
            if not o.data.uv_layers:
                o.data.uv_layers.new(name='UV')
        o = join(parts, 'Lights')
        me = o.data
        me.use_fake_user = True
        bpy.data.objects.remove(o, do_unlink=True)
        return me

    def add(self, loc, size, face, parent=None, at='s'):
        """at: which group of `colours` it takes its light from, in the order the fans are added."""
        if size not in self.made:
            self.made[size] = self._base(size)
        rot = face if not isinstance(face, str) else {'-Y': (0, 0, 0), '+Y': (0, 0, math.pi), '-X': (0, 0, -HP), '+X': (0, 0, HP), '+Z': (-HP, 0, 0), '-Z': (HP, 0, 0)}[face]
        lit = self.look & {'disc', 'conic', 'ring', 'square', 'glow'} and at not in self.colours.get('plain', '')
        meshes = [self.made[size][0]]
        if lit:
            cs = self.colours.get(at) or self.colours.get('all') or ['']
            i = self.used.get(at, 0)
            self.used[at] = i + 1
            key = (size, cs[i % len(cs)])
            if key not in self.made:
                self.made[key] = self._lights(*key)
            meshes.append(self.made[key])
        if not lit or not self.look & {'disc', 'conic', 'glow'}:
            meshes.append(self.made[size][1])
        self.count += 1
        for k, me in enumerate(meshes):
            o = bpy.data.objects.new(f'Fan_{self.count}' + ('_Light' if k else ''), me)
            bpy.context.collection.objects.link(o)
            if k:                                    # goes wherever the fan goes (the web page hides fans a radiator replaces)
                o.parent = fan
                continue
            fan = o
            o.parent = parent or self.root
            o.location, o.rotation_euler = loc, rot
        return fan


# --------------------------------------------------------------------------- words
def words(m, root, spans, origin, u, normal, h, max_w, name='Print', out=None):
    """A line of text in several colours ([(text, hex or material name)]), centred on origin and
    reading along u. Letters are flat (they are prints), a hair off the surface."""
    made, x = [], 0.0
    for body, col in spans:
        bpy.ops.object.text_add(location=(0, 0, 0))
        t = bpy.context.active_object
        t.data.body, t.data.size, t.data.resolution_u = body, h * 1.35, 3
        t.data.align_x, t.data.align_y = 'LEFT', 'CENTER'
        bpy.context.view_layer.update()
        wid = t.dimensions.x
        bpy.ops.object.convert(target='MESH')
        o = bpy.context.active_object
        o.name = name
        mat = m['Print'] if not col else m[col] if col in m else add_mat(m, f'Ink_{col[1:]}', (col, 0.0, 0.5))
        o.data.materials.clear()
        o.data.materials.append(mat)
        made.append((o, x))
        x += wid + h * 0.10
    total = x - h * 0.10
    k = min(1.0, max_w / total) if total > 0 else 1.0
    U, N = Vector(u).normalized(), Vector(normal).normalized()
    R = Matrix((U, N.cross(U), N)).transposed().to_4x4()
    for o, x0 in made:
        M = Matrix.Translation(Vector(origin) + N * 0.0002) @ R @ Matrix.Scale(k, 4) @ Matrix.Translation((x0 - total / 2, 0, 0))
        o.data.transform(M)
        o.matrix_world = Matrix.Identity(4)
        o.parent = root
        if out is not None:
            out.append(o)


def spans_of(body):
    """A print's coloured parts: '#rrggbb|words' colours all of it."""
    if body.startswith('#'):
        col, body = body.split('|', 1)
        return [(body, col)]
    plain, _, red = body.partition('~')              # what follows a ~ is printed red
    return [(plain, None)] + ([(red, RED)] if red else [])


# --------------------------------------------------------------------------- flat frames
def border(m, root, name, plane, at, u0, u1, v0, v1, top, low, a, b, r=0.007, mat='Border'):
    """The printed border of a pane with rounded inner corners. plane 'x' or 'y' at `at`;
    u runs along the pane, v up; a and b are its widths at u0 and u1."""
    top, low, a, b = (max(w, 0.0004) for w in (top, low, a, b))
    pts = rounded_rect(u1 - u0 - a - b, v1 - v0 - top - low, r, (u0 + a + u1 - b) / 2, (v0 + low + v1 - top) / 2, 4)
    outer = [(u1, v1)] * 5 + [(u0, v1)] * 5 + [(u0, v0)] * 5 + [(u1, v0)] * 5
    bm = bmesh.new()
    P = lambda p: (at, p[0], p[1]) if plane == 'x' else (p[0], at, p[1])  # noqa: E731
    vi = [bm.verts.new(P(p)) for p in pts]
    co = {p: bm.verts.new(P(p)) for p in dict.fromkeys(outer)}
    vo = [co[p] for p in outer]
    n = len(vi)
    for i in range(n):
        j = (i + 1) % n
        q = [vi[i], vi[j], vo[j], vo[i]]
        bm.faces.new(q if vo[i] is not vo[j] else q[:3])
    return mesh_from_bm(f'Border_{name}', bm, m[mat], root)


def vent(m, root, name, plane, at, out, u0, u1, v0, v1, pat, base='Body', edge=True, dark=True):
    """A perforated area on a flat wall: shadow behind, the pattern, a thin raised edge."""
    def P(u, v, d):
        return (at + out * d, u, v) if plane == 'x' else (u, at + out * d, v)
    quad = lambda d: (P(u0, v0, d), P(u1, v0, d), P(u1, v1, d), P(u0, v1, d))  # noqa: E731
    if dark:
        g.sheet(f'{name}_Dark', quad(0.0003), m['Shadow'], root)
    g.sheet(name, quad(0.0007), g.perf(m, pat, base), root)
    if edge:
        t = 0.0016
        outer = [(u1 + t, v1 + t), (u0 - t, v1 + t), (u0 - t, v0 - t), (u1 + t, v0 - t)]
        inner = [(u1, v1), (u0, v1), (u0, v0), (u1, v0)]
        bm = bmesh.new()
        a, b = ([bm.verts.new(P(*p, 0.0011)) for p in q] for q in (outer, inner))
        c = [bm.verts.new(P(*p, 0.0)) for p in outer]
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]))
            bm.faces.new((c[i], c[j], a[j], a[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh_from_bm(f'{name}_Edge', bm, m[base], root)


def band(m, root, name, pts, z0, z1, pat, base='SlotCover'):
    """A perforated or ribbed strip running round the case on a polyline."""
    g.ribbon_sheet(f'{name}_Dark', g.offset(pts, -0.0003), z0, z1, m['Band_Back'], root)
    g.ribbon_sheet(name, g.offset(pts, -0.0008), z0, z1, g.perf(m, pat, base), root)


# --------------------------------------------------------------------------- front ports
def io_row(m, root, origin, u, normal, layout='P r a u u c', centred=False):
    """Front ports along u, one letter each: P round power, S square power, H pill button, r reset,
    a audio, u USB-A, b blue USB-A, v / w upright USB-A (black / blue), c USB-C, o a small lamp."""
    wide = {'P': 0.0125, 'S': 0.0115, 'H': 0.020, 'r': 0.0055, 'a': 0.0062, 'u': 0.0142, 'b': 0.0142, 'v': 0.0066, 'w': 0.0066, 'c': 0.0098, 'o': 0.003}
    keys = [k for k in layout if k in wide]
    gap = 0.0052
    total = sum(wide[k] for k in keys) + gap * (len(keys) - 1)
    f = g.frame_at('Front_IO', origin, u, normal, root)
    prism('IO_Inset', rounded_rect(total + 0.010, 0.0205 if {'v', 'w'} & set(keys) else 0.0165, 0.005, (total / 2) if not centred else 0, 0), -0.0002, 0.0002, 'Z', m['Trim'], f)
    x = -total / 2 if centred else 0.0
    for i, k in enumerate(keys):
        c = x + wide[k] / 2
        if k == 'P':
            cyl('IO_Power', (c, 0, 0.0007), 0.0056, 0.0016, 'Z', m['Gloss'], f, verts=32)
            torus('IO_Power_Ring', (c, 0, 0.0013), 0.0059, 0.0006, 'Z', m['LED'], f, segs=32)
        elif k in 'SH':
            w = wide[k]
            bevel(prism('IO_Power', rounded_rect(w, 0.0105 if k == 'S' else 0.0075, 0.0022 if k == 'S' else 0.0036, c, 0), 0, 0.0016, 'Z', m['Gloss'], f), 0.0004, 1)
            box('IO_Power_Mark', c - 0.0016, c + 0.0016, -0.0004, 0.0004, 0.0016, 0.0018, m['LED'], f)
        elif k == 'r':
            cyl('IO_Reset', (c, 0, 0.0006), 0.0024, 0.0012, 'Z', m['Gloss'], f, verts=18)
        elif k == 'o':
            cyl('IO_Lamp', (c, 0, 0.0004), 0.0011, 0.0006, 'Z', m['LED'], f, verts=12)
        elif k == 'a':
            cyl('IO_Audio', (c, 0, 0.0003), 0.0030, 0.0008, 'Z', m['Metal'], f, verts=22)
            cyl('IO_Audio_Hole', (c, 0, 0.0006), 0.0018, 0.0006, 'Z', m['Hole'], f, verts=18)
        elif k == 'c':
            prism('IO_TypeC', rounded_rect(0.0098, 0.0040, 0.0019, c, 0), 0, 0.0005, 'Z', m['Metal'], f)
            prism('IO_TypeC_Hole', rounded_rect(0.0084, 0.0028, 0.0013, c, 0), 0.0003, 0.0007, 'Z', m['Hole'], f)
        else:
            up = k in 'vw'
            a, b = (0.0066, 0.0142) if up else (0.0142, 0.0066)
            prism(f'IO_USB{i}', rounded_rect(a, b, 0.0006, c, 0), 0, 0.0005, 'Z', m['Metal'], f)
            prism(f'IO_USB_Hole{i}', rounded_rect(a - 0.0016, b - 0.0016, 0.0003, c, 0), 0.0003, 0.0007, 'Z', m['Hole'], f)
            tongue = m['USB_Blue' if k in 'bw' else 'SlotCover']
            if up:
                box(f'IO_USB_Tongue{i}', c + 0.0002, c + 0.0018, -0.0055, 0.0055, 0.0006, 0.0009, tongue, f)
            else:
                box(f'IO_USB_Tongue{i}', c - 0.0055, c + 0.0055, 0.0002, 0.0018, 0.0006, 0.0009, tongue, f)
        x += wide[k] + gap
    return total


# --------------------------------------------------------------------------- the right-hand panel
def right_panel(m, root, kind, pat, hw, y0, hd, z0, z1, dual):
    """kind: plain · strip (beside the side fans, and low at the rear of a dual-chamber case) ·
    low · zones (two halves) · full · rect · ell (slots nested round a plain upper rear corner)."""
    D, Hh = hd - y0, z1 - z0
    v = lambda i, a, b, c, d: vent(m, root, f'Right_Vent{i}', 'x', hw, 1, y0 + D * a, y0 + D * b, z0 + Hh * c, z0 + Hh * d, pat)  # noqa: E731
    if kind == 'strip':
        v(0, 0.06, 0.34, 0.06, 0.93)
        if dual:
            v(1, 0.52, 0.94, 0.05, 0.42)
    elif kind == 'low':
        v(0, 0.50, 0.94, 0.04, 0.24)
    elif kind == 'zones':
        v(0, 0.06, 0.42, 0.06, 0.94)
        v(1, 0.52, 0.94, 0.06, 0.94)
    elif kind == 'full':
        v(0, 0.05, 0.95, 0.05, 0.95)
    elif kind == 'rect':
        v(0, 0.12, 0.88, 0.14, 0.86)
    elif kind == 'ell':
        n = 13
        for k in range(n):
            y = y0 + D * (0.06 + 0.40 * k / n)
            z = z0 + Hh * (0.05 + 0.36 * k / n)
            for a, b in ((z, z + (z1 - z) * 0.48), (z + (z1 - z) * 0.52, z1 - Hh * 0.05)):
                box(f'Right_Slot{k}', hw - 0.0002, hw + 0.0004, y, y + 0.0042, a, b, m['Shadow'], root)
            L = hd - D * 0.05 - y
            for a, b in ((y, y + L * 0.48), (y + L * 0.52, y + L)):
                box(f'Right_Slot{k}', hw - 0.0002, hw + 0.0004, a, b, z, z + 0.0042, m['Shadow'], root)
    # the pressed grip at the rear edge every slide-off panel has
    bevel(box('Right_Grip', hw, hw + 0.0012, hd - 0.012, hd - 0.004, z0 + Hh * 0.30, z0 + Hh * 0.70, m['Body'], root), 0.0006, 2)


# --------------------------------------------------------------------------- feet
def feet(m, root, kind, places, zf, hw, hd, fl, fr):
    """Feet of other shapes than gen_case's own: loop, leg, plate, bar, blade, puck. fl and fr:
    where the left and right walls start behind the front corners."""
    if kind == 'bar':                                # two deep black cross-pieces, set in
        for sy in (-1, 1):
            y = sy * (hd - 0.070)
            bevel(box('Foot_Bar', -hw + 0.030, hw - 0.030, y - 0.030, y + 0.030, 0.0015, zf + 0.001, m['Rubber'], root), 0.002, 2)
        return
    if kind == 'plate':                              # blocks standing on one floating plate
        bevel(box('Foot_Plate', -hw + 0.010, hw - 0.010, -hd + 0.012, hd - 0.012, 0.0015, 0.0055, m['Body'], root), 0.0015, 2)
        for x, y in places:
            bevel(box('Foot_Block', x - 0.014, x + 0.014, y - 0.020, y + 0.020, 0.005, zf + 0.001, m['Shadow'], root), 0.001, 1)
        return
    if kind == 'blade':                              # crossed metal blades
        for sy in (-1, 1):
            y = sy * (hd - 0.075)
            for a, b in ((-1, 1), (1, -1)):
                pipe('Foot_Blade', [(a * hw * 0.80, y - 0.022, 0.003), (0, y, zf * 0.72), (b * hw * 0.80, y + 0.022, 0.003)], 0.0028, m['Metal'], root)
            box('Foot_Web', -hw * 0.5, hw * 0.5, y - 0.006, y + 0.006, zf * 0.6, zf + 0.001, m['Trim'], root)
        return
    for k, (x, y) in enumerate(places):
        sx, sy = math.copysign(1, x), math.copysign(1, y)
        if kind == 'loop':                           # a flat bar bent into a U
            for a, b, c, d in ((y - 0.034, y - 0.027, 0.0, zf), (y + 0.027, y + 0.034, 0.0, zf), (y - 0.034, y + 0.034, 0.0, 0.0055)):
                bevel(box(f'Foot{k}', x - 0.017, x + 0.017, a, b, c + 0.0012, d + 0.001, m['Trim'], root), 0.0014, 2)
            box(f'Foot_Pad{k}', x - 0.012, x + 0.012, y - 0.024, y + 0.024, 0.0, 0.0014, m['Rubber'], root)
        elif kind == 'puck':
            bevel(cyl(f'Foot{k}', (x, y, zf * 0.34), 0.019, zf * 0.62, 'Z', m['Trim'], root, verts=40), 0.0016, 2)
            cyl(f'Foot_Stem{k}', (x, y, zf * 0.8), 0.009, zf * 0.5, 'Z', m['Shadow'], root, verts=24)
            cyl(f'Foot_Pad{k}', (x, y, 0.0006), 0.015, 0.0012, 'Z', m['Rubber'], root, verts=32)
        elif kind == 'leg':                          # the body itself reaches the ground at its ends
            outer = hd if sy > 0 else fl if sx < 0 else fr
            inner = outer - sy * 0.075
            pts = [(outer, zf + 0.001), (outer, 0.0015), (inner + sy * 0.020, 0.0015), (inner, zf + 0.001)]
            x0, x1 = sorted((sx * hw, sx * (hw - 0.022)))
            bevel(prism(f'Foot{k}', pts, x0, x1, 'X', m['Body'], root), 0.0012, 2)
            box(f'Foot_Pad{k}', x0 + 0.004, x1 - 0.004, min(outer, inner) + 0.024, max(outer, inner) - 0.024, 0.0, 0.0016, m['Rubber'], root)


# --------------------------------------------------------------------------- pictures of light and art
def rainbow(m, n=12, shift=0.0, s=0.75):
    out = []
    for k in range(n):
        h = (shift + k / n) % 1
        name = f'Hue{int(h * 100)}_{int(s * 100)}'
        r, gg, b = colorsys.hsv_to_rgb(h, s, 1.0)
        add_mat(m, name, ('#%02x%02x%02x' % (int(r * 255), int(gg * 255), int(b * 255)), 0.0, 0.3, 1.5))
        out.append(m[name])
    return out


def star(cx, cy, r, points=5, inner=0.45, turn=HP):
    return [(cx + (r if k % 2 == 0 else r * inner) * math.cos(turn + math.pi * k / points),
             cy + (r if k % 2 == 0 else r * inner) * math.sin(turn + math.pi * k / points)) for k in range(points * 2)]


def decal(m, root, name, plane, at, pts, mat):
    """A flat polygon print on a wall (pts along the wall and up), a hair thick."""
    d = -0.0003
    return prism(name, pts, min(at, at + d), max(at, at + d), 'X' if plane == 'x' else 'Y', m[mat], root)


def paw(m, root, plane, at, u, v, r, mat):
    decal(m, root, 'Paw', plane, at, [(u + r * 0.60 * a / 1, v - r * 0.25 + r * 0.48 * b) for a, b in circle(1, 20)], mat)
    for a, b in ((-0.72, 0.28), (-0.27, 0.66), (0.27, 0.66), (0.72, 0.28)):
        decal(m, root, 'Paw_Toe', plane, at, [(u + r * (a + 0.21 * p), v + r * (b + 0.27 * q)) for p, q in circle(1, 14)], mat)


def art(c, kind):
    """Limited editions: their colours and motifs (comets, lines, paws), not the printed artwork."""
    m, root, hw, hd, zp, zg, H, floor = (c[k] for k in ('m', 'root', 'hw', 'hd', 'zp', 'zg', 'H', 'floor'))
    x, y = -hw - 0.0002, -hd - 0.0002
    Z = lambda t: zp + (zg - zp) * t  # noqa: E731
    Y = lambda t: -hd + 0.09 + (2 * hd - 0.10) * t  # noqa: E731
    if kind == 'comet':
        add_mat(m, 'Gold', ('#d8b25a', 0.7, 0.35))
        for name, col in (('Sky', '#3d6fe0'), ('Ice', '#a9d2ff')):
            add_mat(m, name, (col, 0.0, 0.4, 0.35))
        for a, b, r, ang in ((0.70, 0.72, 0.022, 0.55), (0.30, 0.30, 0.016, 0.75), (0.88, 0.25, 0.013, 0.4)):
            u, v, L = Y(a), Z(b), r * 8
            for k, mat in ((0.9, 'Sky'), (0.45, 'Ice')):
                dx, dz = math.cos(ang), math.sin(ang)
                decal(m, root, 'Comet_Tail', 'x', x - (0.0002 if mat == 'Ice' else 0), [(u - dz * r * k, v + dx * r * k), (u + dz * r * k, v - dx * r * k), (u - dx * L, v - dz * L)][::1], mat)
            decal(m, root, 'Comet', 'x', x - 0.0005, star(u, v, r * 1.7, 4, 0.32), 'Gold')
        rng = np.random.default_rng(3)
        for k in range(34):                          # gold dots round the base and crown
            u = -hd + 0.10 + (2 * hd - 0.12) * rng.random()
            zz = floor + (zp - floor) * rng.random() if k % 2 else zg + (H - zg) * (0.15 + 0.7 * rng.random())
            decal(m, root, 'Star', 'x', x, star(u, zz, 0.0016 + 0.0026 * rng.random(), 4, 0.4), 'Gold')
    elif kind == 'circuit':
        add_mat(m, 'Teal', ('#39b8a6', 0.1, 0.35, 0.35))
        for ln in ([(0.02, 0.12), (0.18, 0.12), (0.28, 0.04), (0.98, 0.04)], [(0.02, 0.88), (0.30, 0.88), (0.40, 0.96), (0.98, 0.96)], [(0.98, 0.10), (0.98, 0.45), (0.90, 0.55), (0.90, 0.90)]):
            pts = [(Y(a), Z(b)) for a, b in ln]
            for p, q in zip(pts, pts[1:]):
                L = math.dist(p, q)
                nx, nz = -(q[1] - p[1]) / L * 0.0013, (q[0] - p[0]) / L * 0.0013
                decal(m, root, 'Line', 'x', x, [(p[0] + nx, p[1] + nz), (p[0] - nx, p[1] - nz), (q[0] - nx, q[1] - nz), (q[0] + nx, q[1] + nz)], 'Teal')
            for p in pts:
                decal(m, root, 'Node', 'x', x - 0.0002, [(p[0] + 0.004 * a, p[1] + 0.004 * b) for a, b in circle(1, 6)], 'Teal')
    elif kind == 'paws':
        g.ribbon_sheet('Crown_Band', g.offset([(-hw, hd - 0.002), *c['cl'], (hw, -hd)], -0.0001), zg, H - 0.004, m['Border'], root)
        for a, b, r in ((0.10, 0.5, 0.012), (0.27, 0.5, 0.010), (0.45, 0.5, 0.012), (0.63, 0.5, 0.010), (0.82, 0.5, 0.012)):
            paw(m, root, 'x', x, -hd + 2 * hd * a, zg + (H - zg) * b, r, 'Trim')
        for k in range(4):
            paw(m, root, 'y', y, -hw + 2 * hw * (k + 0.5) / 4, zg + (H - zg) * 0.5, 0.010, 'Trim')
        for v in (0.25, 0.5, 0.75):
            paw(m, root, 'x', x, hd - 0.009, Z(v), 0.0065, 'Trim')
        # a sitting cat, cut out as a plain silhouette
        u, v, s = hd - 0.10, zp + 0.004, 0.055
        cat = [(-.45, 0), (.5, 0), (.58, .25), (.40, .62), (.30, .80), (.36, 1.2), (.16, 1.04), (-.10, 1.04), (-.30, 1.2), (-.26, .80), (-.36, .50)]
        decal(m, root, 'Cat', 'x', x, [(u + a * s, v + b * s) for a, b in cat], 'Body')


# --------------------------------------------------------------------------- signature parts
def extras(c, names):
    m, root, hw, hd, H, zp, zg, floor, zf, s = (c[k] for k in ('m', 'root', 'hw', 'hd', 'H', 'zp', 'zg', 'floor', 'zf', 's'))
    tray_x, glass_in, zc = c['tray_x'], c['glass_in'], c['zc']
    for n in names:
        if n == 'brackets':                          # small metal corners holding a glass top
            for sx, x in ((1, -hw + 0.001),):
                prism('Corner_Bracket', [(x, -hd + 0.001), (x + sx * 0.030, -hd + 0.001), (x, -hd + 0.031)], H - 0.0010, H + 0.0012, 'Z', m['Trim'], root)
                prism('Corner_Bracket_F', [(x, H), (x + sx * 0.030, H), (x, H - 0.030)], -hd - 0.0006, -hd + 0.0006, 'Y', m['Trim'], root)
                prism('Corner_Bracket_S', [(-hd, H), (-hd + 0.030, H), (-hd, H - 0.030)], -hw - 0.0006, -hw + 0.0006, 'X', m['Trim'], root)
        elif n == 'leftpillar':                      # a plain upright beside the vented front
            bevel(box('Left_Pillar', -hw, -hw + 0.22 * 2 * hw, -hd - 0.0012, -hd + 0.006, zp, H - 0.004, m['Body'], root), 0.0008, 2)
        elif n == 'ribpost':                         # a ribbed upright between the side glass and the front
            ya, yb = -hd + 0.016, -hd + 0.070
            box('Rib_Post', -hw - 0.0012, -hw + 0.004, ya, yb, floor, H - 0.003, m['Body'], root)
            for k in range(7):
                y = ya + (yb - ya) * (k + 0.5) / 7
                bevel(box('Rib_Post_Rib', -hw - 0.0042, -hw - 0.0010, y - 0.0019, y + 0.0019, floor, H - 0.003, m['Trim'], root), 0.0008, 1)
            for k in range(1, 8):
                z = floor + (H - floor) * k / 8
                box('Rib_Post_Tie', -hw - 0.0020, -hw - 0.0010, ya, yb, z - 0.001, z + 0.001, m['Shadow'], root)
        elif n == 'lowslots':                        # long round-ended openings in the band under the glass
            zc0, hh = (floor + zp) / 2, min(0.014, (zp - floor) * 0.42)
            for a, b in ((-hd + 0.035, -0.01), (0.01, hd - 0.03)):
                decal(m, root, 'Low_Slot', 'x', -hw - 0.0004, rounded_rect(b - a, hh, hh / 2, (a + b) / 2, zc0), 'Shadow')
            decal(m, root, 'Low_Slot', 'y', -hd - 0.0004, rounded_rect(2 * hw - 0.07, hh, hh / 2, 0, zc0), 'Shadow')
        elif n == 'fantray':                         # a leaning plate for three fans beside the PSU box
            zt, xa = c['shroud'] + 0.003, glass_in + 0.004
            n0 = 3 if hd > 0.19 else 2
            pl = prism('Fan_Tray', [(-0.062, -n0 * 0.0615), (0.062, -n0 * 0.0615), (0.062, n0 * 0.0615), (-0.062, n0 * 0.0615)], 0, 0.0016, 'Z', m['Inner'], root)
            boolean(pl, [cyl('cut', (0, (k - (n0 - 1) / 2) * 0.1215, 0), 0.055, 0.02, 'Z', None, root, verts=48) for k in range(n0)])
            pl.location, pl.rotation_euler = (xa + 0.062, 0.01, zt + 0.004), (0, -0.10, 0)
            box('Fan_Tray_Dark', xa + 0.004, xa + 0.120, 0.01 - n0 * 0.060, 0.01 + n0 * 0.060, zt - 0.0026, zt - 0.0023, m['Shadow'], root)
        elif n == 'upperband':                       # the deep band over the board, behind the glass
            bevel(box('Upper_Band', tray_x - 0.010, tray_x + 0.004, -hd + 0.012, hd - 0.010, zc - 0.060, zc - 0.002, m['Inner'], root), 0.002, 2)
        elif n == 'pull':                            # a loop of fabric at the rear of the top
            pipe('Pull_Tab', [(-0.012, hd - 0.004, H - 0.002), (-0.012, hd + 0.014, H + 0.004), (0.012, hd + 0.014, H + 0.004), (0.012, hd - 0.004, H - 0.002)], 0.0022, m['Rubber'], root)
        elif n == 'pulldown':                        # a tab under the front panel
            bevel(box('Pull_Tab', -0.014, 0.014, -hd - 0.006, -hd + 0.002, zf + 0.004, zf + 0.014, m['Rubber'], root), 0.001, 2)
        elif n == 'surround':                        # posts and a brow standing proud round an inset front
            for sx in (-1, 1):
                x0, x1 = sorted((sx * hw, sx * (hw - 0.018)))
                bevel(box('Surround_Post', x0, x1, -hd - 0.014, -hd + 0.032, 0.0015, H, m['Body'], root), 0.0035, 3)
            bevel(box('Surround_Brow', -hw, hw, -hd - 0.014, -hd + 0.032, H - 0.016, H + 0.0006, m['Body'], root), 0.0035, 3)
        elif n == 'fins':                            # full-height fins leaning out beside the front glass
            for sx in (-1, 1):
                x0, x1 = sorted((sx * (hw + 0.002), sx * (hw - 0.020)))
                pts = [(-hd + 0.030, 0.0015), (-hd - 0.040, 0.0015), (-hd - 0.012, H * 0.16), (-hd - 0.012, H * 0.86), (-hd - 0.022, H), (-hd + 0.030, H)]
                bevel(prism('Front_Fin', pts, x0, x1, 'X', m['Body'], root), 0.002, 2)
        elif n == 'ribbons':                         # riser cables from an upright card slot
            for k in range(3):
                y = hd - 0.060 - k * 0.030
                pipe(f'Riser{k}', [(tray_x - 0.006, y, floor + 0.060), (tray_x - 0.030, y, floor + 0.016), (tray_x - 0.075, y, floor + 0.008)], 0.0045, m['Hole'], root)
        elif n == 'gpubar':                          # the anti-sag arm and its rail
            box('GPU_Rail', tray_x - 0.008, tray_x - 0.002, c['yrail'] - 0.007, c['yrail'] + 0.007, max(zp, floor + 0.09), zc - 0.06, m['Trim'], root)
            bevel(box('GPU_Arm', tray_x - 0.095, tray_x - 0.006, c['yrail'] - 0.005, c['yrail'] + 0.005, H * 0.44, H * 0.44 + 0.008, m['Trim'], root), 0.002, 2)
        elif n == 'hyteplate':                       # an H on the cable cover
            words(m, root, [('H', None)], (tray_x - 0.0108, c['yrail'], H * 0.62), (0, -1, 0), (-1, 0, 0), 0.020, 0.03)
        elif n == 'deflector':                       # a clear air guide over the floor fans
            add_mat(m, 'GlassGuide', ('#cfd8e0', 0.0, 0.08))
            box('Glass_Guide', glass_in + 0.010, tray_x - 0.012, -hd + 0.030, hd - 0.030, zp + 0.034, zp + 0.036, m['GlassGuide'], root)
        elif n == 'copper':                          # copper joints in a ribbed top
            add_mat(m, 'Copper', ('#b8713f', 0.9, 0.3))
            box('Copper_Line', -hw + 0.014, hw - 0.014, -0.001, 0.001, H - 0.001, H + 0.0008, m['Copper'], root)
        elif n == 'stand':                           # a post standing under the card
            cyl('GPU_Stand', (glass_in + 0.055, -hd + 0.14, (c['shroud'] + H * 0.42) / 2), 0.004, H * 0.42 - c['shroud'], 'Z', m['Metal'], root, verts=20)
            bevel(cyl('GPU_Stand_Foot', (glass_in + 0.055, -hd + 0.14, c['shroud'] + 0.003), 0.014, 0.006, 'Z', m['Trim'], root), 0.001, 2)
        elif n == 'second':                          # a second system: another I/O opening and slots at the rear
            x = tray_x
            for k, dz in enumerate((0.0,)):
                z = floor + 0.035 + dz
                box('Second_IO', x - 0.046, x - 0.002, hd, hd + 0.0006, z + 0.135, z + 0.290, m['Shadow'], root)
                for q in range(6):
                    box(f'Second_Slot{q}', x - 0.120, x - 0.010, hd, hd + 0.0010, z + q * 0.0203, z + q * 0.0203 + 0.017, m['SlotCover'], root)
        elif n in ('underglow',):
            cs = rainbow(m, 10, 0.55)
            a, b = c['cl'][-1][0] + 0.004, c['fx1'] - 0.006
            for k, mat in enumerate(cs):
                x0 = a + (b - a) * k / len(cs)
                box(f'Under_Front{k}', x0, x0 + (b - a) / len(cs), -hd + 0.006, -hd + 0.008, zf - 0.0035, zf - 0.0004, mat, root)
                y0 = -hd + 0.03 + (2 * hd - 0.06) * k / len(cs)
                box(f'Under_Side{k}', -hw + 0.006, -hw + 0.008, y0, y0 + (2 * hd - 0.06) / len(cs), zf - 0.0035, zf - 0.0004, mat, root)


def prints(c, items):
    """Words on the case: [text, place, letter height in mm]. Places: side (low at the rear of the
    side glass), front (bottom centre of the front glass), chin, post and pane (upright, left and
    right of the front glass), crown, base (the side's lower band), tray, shroud, right."""
    m, root, hw, hd, H, zp, zg, floor, s = (c[k] for k in ('m', 'root', 'hw', 'hd', 'H', 'zp', 'zg', 'floor', 's'))
    bt, bl, bs = c['border']
    for it in items:
        body, at = it[0], it[1]
        h = (it[2] if len(it) > 2 else 9) / 1000
        sp = spans_of(body)
        W = 2 * hw
        X, Y = (-hw - 0.0004), (-hd + c['stage'] - 0.0004)
        if at == 'side':
            words(m, root, sp, (X, hd - bs - 0.014 - min(0.13, h * 7.0) / 2, zp + max(bl, 0.004) + h * 1.1), (0, -1, 0), (-1, 0, 0), h, 0.13)
        elif at == 'front':
            words(m, root, sp, (c['cx'], Y, zp + max(bl / 2, h * 0.8)), (1, 0, 0), (0, -1, 0), h, W * 0.5)
        elif at == 'chin':
            words(m, root, sp, (0, -hd - 0.0006, c['zf'] + 0.002 + s.get('chin', 0.03) / 2), (1, 0, 0), (0, -1, 0), h, W * 0.55)
        elif at == 'post':
            words(m, root, sp, (-hw + 0.012, -hd - 0.0008, H * 0.72), (0, 0, 1), (0, -1, 0), h, H * 0.4)
        elif at in ('pane', 'panelow', 'panetop'):
            words(m, root, sp, ((c['pane_x'] + hw) / 2, -hd - 0.0008, H * {'pane': 0.72, 'panelow': 0.24, 'panetop': 0.84}[at]), (0, 0, 1), (0, -1, 0), h, H * 0.4)
        elif at == 'crown':
            words(m, root, sp, (X - 0.0004, -0.02, (zg + H) / 2), (0, -1, 0), (-1, 0, 0), h, hd)
        elif at == 'base':
            words(m, root, sp, (X - 0.0010, hd - 0.085, (floor + zp) / 2), (0, -1, 0), (-1, 0, 0), h, 0.12)
        elif at == 'basefront':
            words(m, root, sp, (c['cx'], -hd - 0.0014, (floor + zp) / 2), (1, 0, 0), (0, -1, 0), h, W * 0.5)
        elif at == 'cut':
            a, b = Vector((*c['cl'][0], 0)), Vector((*c['cl'][-1], 0))
            d = (b - a).normalized()
            nn = Vector((d.y, -d.x, 0))
            p = (a + b) / 2 + nn * 0.0010
            words(m, root, sp, (p.x, p.y, (floor + zp) / 2), d, nn, h, (b - a).length * 0.8)
        elif at == 'tray':
            words(m, root, sp, (c['tray_x'] + 0.0036 if not s.get('cover') else c['tray_x'] - 0.0108, c['yrail'], H * 0.60), (0, 0, 1), (-1, 0, 0), h, H * 0.3)
        elif at == 'shroud':
            words(m, root, sp, (c['glass_in'] + 0.0012, hd - 0.10, (floor + c['shroud']) / 2), (0, -1, 0), (-1, 0, 0), h, 0.17)
        elif at == 'right':
            words(m, root, sp, (hw + 0.0012, -hd + 0.03, H * 0.30), (0, 0, 1), (1, 0, 0), h, H * 0.3)


def pixel_deck(c):
    """A leaning panel of lit pixels behind the front glass, on the PSU cover."""
    m, root, hd, zp = c['m'], c['root'], c['hd'], c['zp']
    nx, ny, k = 40, 12, 6
    px = np.ones((ny * k, nx * k, 4))
    for x in range(nx):
        h = (0.33 + 0.80 * x / nx) % 1
        px[:, x * k:(x + 1) * k, :3] = colorsys.hsv_to_rgb(h, 0.8, 1.0)
    yy, xx = np.mgrid[0:ny * k, 0:nx * k]
    px[(yy % k < 1) | (xx % k < 1)] = (0.03, 0.03, 0.03, 1)
    x0, x1 = c['glass_in'] + 0.006, c['tray_x'] - 0.006
    y0, y1 = -hd + 0.010, -hd + 0.058
    o = g.sheet('Pixel_Deck', ((x0, y0, zp + 0.002), (x1, y0, zp + 0.002), (x1, y1, zp + 0.030), (x0, y1, zp + 0.030)), lit_material('Pixels', px, 1.1), root)
    for l, uv in zip(o.data.uv_layers[0].data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        l.uv = uv
    box('Pixel_Deck_Back', x0, x1, y1, y1 + 0.0012, zp, zp + 0.030, m['Inner'], root)
    n = Vector((0, -(0.028), 0.048)).normalized()
    words(m, root, [('iHAVECPU', 'Hole')], ((x0 + x1) / 2, (y0 + y1) / 2 - 0.0002, zp + 0.0166), (1, 0, 0), n, 0.012, 0.09)
