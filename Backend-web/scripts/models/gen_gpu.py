"""Build one graphics-card .glb per job: a model made to the card's real size, in the shop's colours.

Run with Blender (generateGpuModels.ts does this):
  blender -b --factory-startup --python gen_gpu.py -- <jobs.json> [--preview]

jobs.json is a list of
  { "id", "out", "length", "height", "thickness"  (metres),
    "fans" (0-3), "hdmi", "dp", "power" ("8-pin" | "2x8-pin" | "3x8-pin" | "16-pin" | ""),
    "label" (top-edge text), "brand", "materials" {name: {color, metalness, roughness}},
    "labelColor" "#rrggbb", "preview" (png path, with --preview) }

Same frame, origin and material names as the shop's hand-made test card (gpu.blend,
converted by to_web_glb.py), so a generated card mounts on Mount_PCIe the same way and the
product's photo colours (modules/model-look) still apply by material name:
  X  length; the I/O bracket at x = -0.155, the PCIe contacts at x = -0.134 .. -0.046,
     the card body runs from x = -0.152 to -0.152 + length
  Y  backplate side +Y (y = 0.028), fans/shroud face -Y; a thicker card grows towards -Y
  Z  PCIe contacts at the bottom (z < 0), the body from z = 0 up to its height
"""
import json
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
jobs = json.load(open(argv[0], encoding='utf-8'))
PREVIEW = '--preview' in argv

BRACKET_X = -0.155
BODY_X0 = -0.152
BACK_Y = 0.028

# Default finishes (a black card); a product's look overrides them by name.
DEFAULTS = {
    'GPU_White_Plastic': ('#2a2c30', 0.0, 0.55),   # main shroud
    'GPU_Dark_Gray': ('#3b3d42', 0.0, 0.5),         # shroud insets
    'GPU_Black_Plastic': ('#141414', 0.0, 0.6),     # fan hubs, power socket
    'GPU_Fan_White': ('#1c1c1c', 0.0, 0.45),        # fan blades and rims
    'GPU_Silver_Brushed': ('#5c5f63', 0.85, 0.35),  # backplate, bracket
    'GPU_Chrome': ('#c9ccd1', 1.0, 0.15),           # rings around the fans
    'GPU_Aluminium_Fins': ('#a7abb0', 0.9, 0.4),
    'GPU_PCB_Black': ('#101312', 0.0, 0.6),
    'GPU_Gold': ('#d4a640', 1.0, 0.3),
    'GPU_Nickel_Pipes': ('#b9bdc3', 1.0, 0.22),     # heat pipes
    'GPU_Blue_Light': ('#3b82f6', 0.0, 0.4),        # accent strip (glows)
    'GPU_Label': ('#e5e7eb', 0.0, 0.5),             # top-edge text
    'GPU_RGB': ('#c9d8ff', 0.0, 0.3, 2.2),          # RGB strips, fan rings, glowing logo
    'GPU_SMD': ('#2e3034', 0.3, 0.6),
}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hex_color):
    h = hex_color.lstrip('#')
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


def make_materials(look, label_color):
    mats = {}
    for name, spec in DEFAULTS.items():
        color, metal, rough = spec[:3]
        glow = spec[3] if len(spec) > 3 else (1.0 if name == 'GPU_Blue_Light' else 0.0)
        over = look.get(name, {})
        if name == 'GPU_Label' and label_color:
            color = label_color
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        col = rgba(over.get('color', color))
        b.inputs['Base Color'].default_value = col
        b.inputs['Metallic'].default_value = over.get('metalness', metal)
        b.inputs['Roughness'].default_value = over.get('roughness', rough)
        if glow:
            b.inputs['Emission Color'].default_value = col
            b.inputs['Emission Strength'].default_value = glow
        m.diffuse_color = col  # what the Workbench preview shows
        mats[name] = m
    return mats


def link(obj, mat, root):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj.parent = root
    return obj


def box(name, x0, x1, y0, y1, z0, z1, mat, root):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.active_object
    o.name = name
    o.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))
    bpy.ops.object.transform_apply(scale=True)
    return link(o, mat, root)


def disc(name, x, y, z, radius, depth, mat, root, verts=48):
    """A cylinder whose axis runs along Y (fans face -Y)."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=(x, y, z), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.transform_apply(rotation=True)
    return link(o, mat, root)


def ring(name, x, y, z, radius, tube, mat, root):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=tube, major_segments=56, minor_segments=8,
                                     location=(x, y, z), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.transform_apply(rotation=True)
    return link(o, mat, root)


def cut_holes(target, holes, keep=False):
    """Subtract every cutter from target in one boolean (cutters joined first)."""
    if not holes:
        return
    bpy.ops.object.select_all(action='DESELECT')
    for h in holes:
        h.select_set(True)
    bpy.context.view_layer.objects.active = holes[0]
    if len(holes) > 1:
        bpy.ops.object.join()
    cutter = bpy.context.active_object
    if keep:
        bpy.ops.object.duplicate()
        cutter = bpy.context.active_object
    mod = target.modifiers.new('hole', 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.solver = 'EXACT'
    mod.object = cutter
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


def bevel(obj, width, segments=2):
    """Rounded edges, applied on export (export_apply)."""
    m = obj.modifiers.new('bevel', 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(40)
    m.use_clamp_overlap = True
    smooth(obj)
    return obj


def smooth(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    except Exception:
        bpy.ops.object.shade_smooth()


def mesh_object(name, bm, mat, root):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return link(o, mat, root)


def pipe(name, points, radius, mat, root):
    """A round tube along a smooth path through points."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 3
    cu.resolution_u = 10
    sp = cu.splines.new('NURBS')
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (co[0], co[1], co[2], 1.0)
    sp.order_u = 3
    sp.use_endpoint_u = True
    o = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    o.name = name
    smooth(o)
    return link(o, mat, root)


def tube(name, x, y0, y1, z, radius, mat, root):
    """An open duct along Y, faces turned inwards so it reads from the front."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=radius, depth=abs(y1 - y0), end_fill_type='NOTHING',
                                        location=(x, (y0 + y1) / 2, z), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.transform_apply(rotation=True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.flip_normals()
    bpy.ops.object.mode_set(mode='OBJECT')
    smooth(o)
    return link(o, mat, root)


def fan_blades(name, cx, y, cz, r_in, r_out, count, mat, root):
    """Curved, swept and pitched blades, like a real GPU fan (axis along Y)."""
    bm = bmesh.new()
    nu, nv = 8, 5
    slot = 2 * math.pi / count
    for b in range(count):
        base = slot * b
        grid = []
        for iu in range(nu + 1):
            u = iu / nu
            r = r_in + (r_out - r_in) * u
            span = slot * 0.8 * (0.7 + 0.35 * u)       # wider at the tip
            sweep = 0.6 * u * u                          # blades curve forward
            pitch = math.radians(42 - 18 * u)            # steeper at the root
            row = []
            for iv in range(nv + 1):
                v = iv / nv - 0.5
                th = base + sweep + v * span
                dy = v * span * r * math.tan(pitch) * 0.55
                row.append(bm.verts.new((cx + r * math.cos(th), y + dy, cz + r * math.sin(th))))
            grid.append(row)
        for iu in range(nu):
            for iv in range(nv):
                bm.faces.new((grid[iu][iv], grid[iu][iv + 1], grid[iu + 1][iv + 1], grid[iu + 1][iv]))
    o = mesh_object(name, bm, mat, root)
    so = o.modifiers.new('thick', 'SOLIDIFY')
    so.thickness = 0.0009
    so.offset = 0
    smooth(o)
    return o


def fan(i, cx, y, cz, radius, mats, root):
    """Frame ring, eleven curved blades, hub with a chrome-ringed cap (faces -Y)."""
    ring(f'Fan{i}_Rim', cx, y + 0.001, cz, radius * 0.985, radius * 0.03, mats['GPU_Fan_White'], root)
    fan_blades(f'Fan{i}_Blades', cx, y, cz, radius * 0.30, radius * 0.95, 11, mats['GPU_Fan_White'], root)
    hub = disc(f'Fan{i}_Hub', cx, y + 0.001, cz, radius * 0.31, 0.009, mats['GPU_Black_Plastic'], root, verts=40)
    bevel(hub, 0.0012)
    cap = disc(f'Fan{i}_Cap', cx, y - 0.004, cz, radius * 0.24, 0.0012, mats['GPU_Dark_Gray'], root, verts=40)
    bevel(cap, 0.0004)
    ring(f'Fan{i}_CapRing', cx, y - 0.0045, cz, radius * 0.245, 0.0006, mats['GPU_Chrome'], root)
    return hub


def text_mesh(name, body, size, location, mat, root, max_w=None, max_d=None, rotation=(0, 0, 0)):
    """Flat text, shrunk to fit max_w (along its reading direction) x max_d."""
    bpy.ops.object.text_add(location=(0, 0, 0))
    t = bpy.context.active_object
    t.data.body = body
    t.data.size = size
    t.data.extrude = 0.0004
    t.data.align_x = 'CENTER'
    t.data.align_y = 'CENTER'
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    o.name = name
    bpy.context.view_layer.update()
    w, d = o.dimensions.x, o.dimensions.y
    k = 1.0
    if max_w and w > max_w:
        k = min(k, max_w / w)
    if max_d and d > max_d:
        k = min(k, max_d / d)
    o.scale = (k, k, 1)
    o.rotation_euler = rotation
    o.location = location
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return link(o, mat, root)


def slots(prefix, x0, x1, z0, z1, pitch, gap, depth_y, mat, root, along='x'):
    """Cutter boxes for a vent: parallel slots filling the rectangle."""
    out = []
    if along == 'x':      # long slots running along X, stacked in Z
        z = z0
        while z + gap <= z1:
            out.append(box(f'{prefix}{len(out)}', x0, x1, depth_y[0], depth_y[1], z, z + gap, mat, root))
            z += pitch
    else:                 # short slots along Z, side by side in X
        x = x0
        while x + gap <= x1:
            out.append(box(f'{prefix}{len(out)}', x, x + gap, depth_y[0], depth_y[1], z0, z1, mat, root))
            x += pitch
    return out


def build(job):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = make_materials(job.get('materials') or {}, job.get('labelColor'))

    L, H, T = job['length'], job['height'], job['thickness']
    x1 = BODY_X0 + L
    front = BACK_Y - T              # front face of the shroud (-Y side)
    rail_d = max(0.010, T * 0.42)   # depth of the top rail the name is printed on
    bpy.ops.object.empty_add(location=(0, 0, 0))
    root = bpy.context.active_object
    root.name = 'GPU_Root'
    n = job.get('fans', 2)

    # ---- board ----
    box('PCB', BODY_X0 + 0.002, x1 - 0.012, 0.0225, 0.0241, 0.003, H - 0.008, mats['GPU_PCB_Black'], root)
    box('PCB_PCIe_Tab', -0.134, -0.046, 0.0225, 0.0241, -0.0085, 0.003, mats['GPU_PCB_Black'], root)
    for side, (ya, yb) in (('Front', (0.0221, 0.0225)), ('Back', (0.0241, 0.0245))):
        contacts = []
        x = -0.132
        while x + 0.0007 <= -0.0503:           # separate gold fingers, 1 mm pitch
            contacts.append(box(f'PCIe_Contacts_{side}_{len(contacts)}', x, x + 0.0007, ya, yb, -0.008, -0.0005, mats['GPU_Gold'], root))
            x += 0.001
            if abs(x - (-0.1205)) < 0.0005:    # the key notch
                x += 0.002
        bpy.ops.object.select_all(action='DESELECT')
        for c in contacts:
            c.select_set(True)
        bpy.context.view_layer.objects.active = contacts[0]
        bpy.ops.object.join()
        bpy.context.active_object.name = f'PCIe_Contacts_{side}'

    # ---- backplate: vents at the far end, screws round the GPU, brand ----
    vent_w = min(0.075, L * 0.26)
    gx, gz = BODY_X0 + min(0.095, L * 0.36), H * 0.5
    brand = (job.get('brand') or '').strip().upper()
    has_back = job.get('backplate', True)
    if has_back:
        back = box('Backplate', BODY_X0, x1, 0.025, BACK_Y, 0.0, H, mats['GPU_Silver_Brushed'], root)
        cut_holes(back, slots('Cut_BackVent', x1 - vent_w, x1 - 0.01, 0.014, H - 0.014, 0.0065, 0.003,
                              (0.024, 0.029), mats['GPU_Silver_Brushed'], root))
        bevel(back, 0.0009)
    else:
        # no backplate: the bare back of the board, with its parts
        import random
        rnd = random.Random(3)
        for k in range(90):
            x = rnd.uniform(BODY_X0 + 0.01, x1 - 0.02)
            z = rnd.uniform(0.008, H - 0.012)
            box(f'PCB_Back_SMD{k}', x, x + 0.0018, 0.0241, 0.0249, z, z + 0.001, mats['GPU_SMD'], root)
        box('PCB_Back_GPU_Bracket', gx - 0.03, gx + 0.03, 0.0241, 0.0262, gz - 0.03, gz + 0.03, mats['GPU_Silver_Brushed'], root)
    for k, (dx, dz) in enumerate(((-0.022, -0.022), (0.022, -0.022), (-0.022, 0.022), (0.022, 0.022))):
        disc(f'Backplate_Screw{k}', gx + dx, (BACK_Y if has_back else 0.0262) + 0.0005, gz + dz, 0.0024, 0.001, mats['GPU_Chrome'], root, verts=20)
    if brand and has_back:
        text_mesh('Backplate_Brand', brand, 0.014, (gx + 0.06 if L > 0.24 else gx, BACK_Y + 0.0002, H * 0.5), mats['GPU_Label'], root,
                  max_w=min(0.09, (x1 - vent_w) - gx - 0.03) * 1.6, max_d=H * 0.18, rotation=(math.pi / 2, 0, math.pi))

    # ---- heatsink: separate fins with nickel heat pipes over them ----
    fin_y0, fin_y1 = front + 0.013, 0.0221
    fin_top = H - 0.0085
    fin = box('Heatsink_Fins', BODY_X0 + 0.01, BODY_X0 + 0.0104, fin_y0, fin_y1, 0.004, fin_top, mats['GPU_Aluminium_Fins'], root)
    arr = fin.modifiers.new('fins', 'ARRAY')
    arr.use_relative_offset = False
    arr.use_constant_offset = True
    arr.constant_offset_displace = (0.0019, 0, 0)
    arr.count = max(2, int((L - 0.02) / 0.0019))
    n_pipes = 4 if T >= 0.045 else 3
    for k in range(n_pipes):
        py = fin_y0 + 0.003 + (fin_y1 - fin_y0 - 0.006) * (k + 0.5) / n_pipes
        xs = BODY_X0 + 0.03 + k * 0.011
        xe = x1 - 0.03 - k * 0.018
        pipe(f'Heatpipe{k}', [(xs + 0.02, py, 0.02), (xs, py, 0.03), (xs, py, H - 0.006), (xs + 0.012, py, H - 0.0045),
                              (xe, py, H - 0.0045)], 0.0031, mats['GPU_Nickel_Pipes'], root)

    # ---- I/O bracket with vent slots, ports ----
    bracket = box('IO_Bracket', BRACKET_X - 0.0006, BRACKET_X + 0.0006, -0.026, 0.024, -0.009, 0.119, mats['GPU_Silver_Brushed'], root)
    cutters = []
    for col, (ya, yb) in enumerate(((-0.0235, -0.0175), (-0.0155, -0.0095), (-0.0075, -0.0015))):
        z = 0.008
        while z + 0.004 <= 0.111:
            cutters.append(box(f'Cut_BracketVent{col}_{len(cutters)}', BRACKET_X - 0.002, BRACKET_X + 0.002, ya, yb, z, z + 0.0035, mats['GPU_Silver_Brushed'], root))
            z += 0.0062
    cut_holes(bracket, cutters)
    box('IO_Bracket_TopTab', -0.165, BRACKET_X + 0.0006, -0.026, 0.024, 0.1185, 0.1195, mats['GPU_Silver_Brushed'], root)
    box('IO_Bracket_Tongue', BRACKET_X - 0.0006, BRACKET_X + 0.0006, -0.002, 0.008, -0.02, -0.009, mats['GPU_Silver_Brushed'], root)
    ports = ['DP'] * job.get('dp', 3) + ['HDMI'] * job.get('hdmi', 1)
    ports = ports[:5] or ['DP', 'DP', 'DP', 'HDMI']
    step = 0.106 / len(ports)
    for i, kind in enumerate(ports):
        z0 = 0.004 + i * step
        h = 0.0155 if kind == 'HDMI' else 0.0175
        shell = box(f'Port{i}_{kind}_Shell', -0.1615, -0.1525, 0.0073, 0.0136, z0, z0 + h, mats['GPU_Silver_Brushed'], root)
        bevel(shell, 0.0006, 1)
        box(f'Port{i}_{kind}_Inner', -0.1618, -0.1610, 0.0085, 0.0124, z0 + 0.002, z0 + h - 0.002, mats['GPU_Black_Plastic'], root)
        box(f'Port{i}_{kind}_Tongue', -0.1620, -0.1612, 0.0098, 0.0111, z0 + 0.003, z0 + h - 0.003, mats['GPU_Gold'], root)

    # ---- shroud: bevelled front with fan openings, open top and bottom so the fins show ----
    plate = box('Shroud_Front', BODY_X0, x1, front, front + 0.006, 0.0, H, mats['GPU_White_Plastic'], root)
    top = box('Shroud_TopRail', BODY_X0, x1, front, front + rail_d, H - 0.0055, H, mats['GPU_White_Plastic'], root)
    bottom = box('Shroud_BottomRail', BODY_X0, x1, front, front + 0.009, 0.0, 0.0055, mats['GPU_White_Plastic'], root)
    capl = box('Shroud_EndCap_Left', BODY_X0, BODY_X0 + 0.008, front, 0.025, 0.0, H, mats['GPU_White_Plastic'], root)
    capr = box('Shroud_EndCap_Right', x1 - 0.008, x1, front, 0.025, 0.0, H, mats['GPU_White_Plastic'], root)
    for o in (top, bottom, capl, capr):
        bevel(o, 0.0012)
    box('Accent_LightStrip_Top', BODY_X0 + 0.012, x1 - 0.012, front + 0.0012, front + 0.0032, H, H + 0.0006, mats['GPU_Blue_Light'], root)

    if n:
        usable = L - 0.03
        radius = min(H * 0.40, usable / n / 2 * 0.94)
        centres = [(BODY_X0 + 0.015 + usable * (i + 0.5) / n, H / 2) for i in range(n)]
        # Dark trim bands top and bottom and slanted bars between the fans,
        # all cut back around the fan openings.
        trims = [
            box('Shroud_Trim_Top', BODY_X0 + 0.01, x1 - 0.01, front - 0.0016, front, H - 0.017, H - 0.0105, mats['GPU_Dark_Gray'], root),
            box('Shroud_Trim_Bottom', BODY_X0 + 0.01, x1 - 0.01, front - 0.0016, front, 0.0105, 0.017, mats['GPU_Dark_Gray'], root),
        ]
        bpy.ops.object.select_all(action='DESELECT')
        for t in trims:
            t.select_set(True)
        bpy.context.view_layer.objects.active = trims[0]
        bpy.ops.object.join()
        trim = bpy.context.active_object
        trim.name = 'Shroud_Trim'
        # keep the trim inside the card's outline
        clip = box('Cut_TrimClip', BODY_X0 + 0.009, x1 - 0.009, front - 0.01, front + 0.01, 0.009, H - 0.009, mats['GPU_Dark_Gray'], root)
        m = trim.modifiers.new('clip', 'BOOLEAN')
        m.operation = 'INTERSECT'
        m.solver = 'EXACT'
        m.object = clip
        bpy.context.view_layer.objects.active = trim
        bpy.ops.object.modifier_apply(modifier=m.name)
        bpy.data.objects.remove(clip, do_unlink=True)

        holes = [disc(f'Cutter_FanHole{i}', cx, front + 0.002, cz, radius, 0.02, mats['GPU_White_Plastic'], root)
                 for i, (cx, cz) in enumerate(centres)]
        cut_holes(plate, holes)
        holes = [disc(f'Cutter_TrimHole{i}', cx, front, cz, radius * 1.07, 0.02, mats['GPU_Dark_Gray'], root)
                 for i, (cx, cz) in enumerate(centres)]
        cut_holes(trim, holes)
        bevel(trim, 0.0005, 1)
        for i, (cx, cz) in enumerate(centres):
            tube(f'Fan{i}_Duct', cx, front, front + 0.012, cz, radius * 0.995, mats['GPU_Black_Plastic'], root)
            fan(i, cx, front + 0.0085, cz, radius * 0.97, mats, root)
            ring(f'Shroud_ChromeRing{i}', cx, front - 0.0004, cz, radius * 1.015, 0.0012, mats['GPU_Chrome'], root)
            if job.get('fan_rgb'):
                ring(f'Fan{i}_RGBRing', cx, front + 0.0015, cz, radius * 0.99, 0.0016, mats['GPU_RGB'], root)
                ring(f'Fan{i}_RGBHub', cx, front + 0.0035, cz, radius * 0.25, 0.0008, mats['GPU_RGB'], root)
        # screws in the shroud's corners
        for k, (sx_, sz_) in enumerate(((BODY_X0 + 0.006, 0.006), (BODY_X0 + 0.006, H - 0.006), (x1 - 0.006, 0.006), (x1 - 0.006, H - 0.006))):
            disc(f'Shroud_Screw{k}', sx_, front - 0.0003, sz_, 0.0016, 0.0008, mats['GPU_Chrome'], root, verts=16)
    else:
        # water block: a raised cover with the brand, tube fittings on top
        cover = box('Block_Cover', BODY_X0 + 0.018, x1 - 0.018, front - 0.005, front, 0.014, H - 0.014, mats['GPU_Dark_Gray'], root)
        bevel(cover, 0.002, 3)
        box('Block_Window', BODY_X0 + 0.03, x1 - 0.03, front - 0.0056, front - 0.0049, 0.026, H - 0.026, mats['GPU_Black_Plastic'], root)
        box('Accent_LightStrip_Front', BODY_X0 + 0.03, x1 - 0.03, front - 0.0058, front - 0.0052, 0.019, 0.022, mats['GPU_Blue_Light'], root)
        if brand:
            text_mesh('Block_Brand', brand, 0.012, (BODY_X0 + L * 0.5, front - 0.0058, H * 0.55), mats['GPU_Label'], root,
                      max_w=L * 0.4, max_d=H * 0.2, rotation=(math.pi / 2, 0, 0))
        for k in range(2):
            fx = x1 - 0.03 - k * 0.026
            f = disc(f'Fitting{k}', fx, front + T * 0.5, H + 0.006, 0.0075, 0.012, mats['GPU_Chrome'], root, verts=6)
            f.rotation_euler = (math.pi / 2, 0, 0)
            bpy.context.view_layer.objects.active = f
            bpy.ops.object.select_all(action='DESELECT')
            f.select_set(True)
            bpy.ops.object.transform_apply(rotation=True)
            pipe(f'Tube{k}', [(fx, front + T * 0.5, H + 0.01), (fx, front + T * 0.5, H + 0.035), (fx + 0.02, front + T * 0.5, H + 0.05)],
                 0.0065, mats['GPU_Black_Plastic'], root)

    # ---- power sockets on the top edge, near the far end ----
    power = job.get('power') or ''
    count = 1
    if 'x8' in power or 'x 8' in power:
        try:
            count = int(power.split('x')[0])
        except ValueError:
            count = 2
    width = 0.012 if '16' in power else 0.0215
    n_sockets = max(1, min(count, 3)) if power else 1
    for k in range(n_sockets):
        px1 = x1 - 0.04 - k * (width + 0.004)
        sock = box(f'Power_Connector{k or ""}', px1 - width, px1, -0.004, 0.008, H - 0.006, H + 0.0015, mats['GPU_Black_Plastic'], root)
        bevel(sock, 0.0005, 1)
        cols = 6 if '16' in power else 4
        for r in range(2):
            for c in range(cols):
                cx0 = px1 - width + 0.0015 + c * (width - 0.003) / cols
                box(f'Power_Pin{k}_{r}_{c}', cx0 + 0.0004, cx0 + (width - 0.003) / cols - 0.0004, -0.0025 + r * 0.0052, -0.0025 + r * 0.0052 + 0.0038,
                    H + 0.0015, H + 0.0017, mats['GPU_PCB_Black'], root)

    # ---- the card's name on the top rail: model name, then brand ----
    text_y = (front + 0.0036 + front + rail_d) / 2
    text_d = (rail_d - 0.0036) * 0.8
    gap = 0.01
    socket_x0 = x1 - 0.04 - (n_sockets - 1) * (width + 0.004) - width
    free_x0, free_x1 = BODY_X0 + 0.012, socket_x0 - 0.006
    zone_a = (free_x0, free_x0 + (free_x1 - free_x0) * 0.65)
    zone_b = (zone_a[1] + gap, free_x1)
    label = (job.get('label') or '').strip()
    if label:
        text_mesh('Label_Top', label, 0.011, ((zone_a[0] + zone_a[1]) / 2, text_y, H + 0.0003), mats['GPU_Label'], root,
                  max_w=zone_a[1] - zone_a[0], max_d=text_d)
    if brand:
        text_mesh('Label_Brand', brand, 0.009, ((zone_b[0] + zone_b[1]) / 2, text_y, H + 0.0003),
                  mats['GPU_RGB'] if job.get('rgb_logo') else mats['GPU_Label'], root, max_w=zone_b[1] - zone_b[0], max_d=text_d)
    if job.get('rgb_strip'):
        # a light bar along the top edge of the shroud, and one across its face
        box('RGB_Strip_Top', BODY_X0 + 0.012, x1 - 0.012, front, front + 0.0022, H - 0.0002, H + 0.0004, mats['GPU_RGB'], root)
        if n:
            box('RGB_Strip_Front', BODY_X0 + 0.02, x1 - 0.02, front - 0.0019, front - 0.0013, H - 0.0095, H - 0.0082, mats['GPU_RGB'], root)

    bpy.ops.export_scene.gltf(
        filepath=job['out'],
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
    )

    if PREVIEW and job.get('preview'):
        render_preview(job['preview'], L, H, front)


def render_preview(path, L, H, front):
    scene = bpy.context.scene
    try:
        scene.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.42, 0.44, 0.48, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.45
    scene.world = world
    bpy.ops.object.light_add(type='AREA', location=(BODY_X0 + L * 0.3, front - 0.35, H + 0.35))
    key = bpy.context.active_object
    key.data.energy = 6
    key.data.size = 0.5
    key.rotation_euler = (Vector((BODY_X0 + L * 0.5, 0, 0)) - key.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 1))
    bpy.context.active_object.data.energy = 0.8
    bpy.context.active_object.rotation_euler = (math.radians(40), 0, math.radians(30))
    scene.render.resolution_x, scene.render.resolution_y = 1100, 680
    scene.view_settings.view_transform = 'AgX'
    bpy.ops.object.camera_add(location=(BODY_X0 + L * 0.5 + 0.2, front - 0.36, H + 0.24))
    cam = bpy.context.active_object
    target = Vector((BODY_X0 + L * 0.5, 0, H * 0.45))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 50
    scene.camera = cam
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


for job in jobs:
    try:
        build(job)
        print('BUILT', job['id'], job['out'])
    except Exception as error:  # one broken card must not stop the rest
        print('FAILED', job['id'], repr(error))
