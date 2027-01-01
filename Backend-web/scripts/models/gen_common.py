"""Shared Blender helpers for the generated part models (gen_parts.py).

Every part is built in the same frame and with the same material names as the shop's
hand-made model of its category, so it mounts the same way in the 3D build viewer and
a product's photo colours (modules/model-look) apply to it by material name.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hex_color):
    h = hex_color.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


class Mats(dict):
    """name -> material, made from {name: (hex, metallic, roughness[, emission])}."""

    def __init__(self, defaults, look=None):
        super().__init__()
        look = look or {}
        for name, spec in defaults.items():
            color, metal, rough = spec[:3]
            glow = spec[3] if len(spec) > 3 else 0.0
            over = look.get(name, {})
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
            m.diffuse_color = col
            self[name] = m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.01
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    if parent:
        o.parent = parent
    return o


def link(obj, mat, root):
    if obj.type == 'MESH':
        obj.data.materials.clear()
        if mat:
            obj.data.materials.append(mat)
    obj.parent = root
    return obj


def select_only(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def box(name, x0, x1, y0, y1, z0, z1, mat, root):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.active_object
    o.name = name
    o.scale = (max(abs(x1 - x0), 1e-5), max(abs(y1 - y0), 1e-5), max(abs(z1 - z0), 1e-5))
    bpy.ops.object.transform_apply(scale=True)
    return link(o, mat, root)


def cyl(name, loc, radius, depth, axis, mat, root, verts=40, fill=True):
    """A cylinder along axis 'X', 'Y' or 'Z'."""
    rot = {'X': (0, math.pi / 2, 0), 'Y': (math.pi / 2, 0, 0), 'Z': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot,
                                        end_fill_type='NGON' if fill else 'NOTHING')
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.transform_apply(rotation=True)
    return link(o, mat, root)


def torus(name, loc, radius, tube_r, axis, mat, root, segs=48):
    rot = {'X': (0, math.pi / 2, 0), 'Y': (math.pi / 2, 0, 0), 'Z': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=tube_r, major_segments=segs, minor_segments=8,
                                     location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.transform_apply(rotation=True)
    return link(o, mat, root)


def join(objs, name):
    objs = [o for o in objs if o]
    if not objs:
        return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    return o


def boolean(target, cutters, op='DIFFERENCE'):
    """Apply one boolean of the joined cutters to target; the cutters are deleted."""
    cutters = [c for c in cutters if c]
    if not cutters:
        return target
    cutter = join(cutters, 'Cutter')
    mod = target.modifiers.new('bool', 'BOOLEAN')
    mod.operation = op
    mod.solver = 'EXACT'
    mod.use_self = len(cutters) > 1              # cutters that overlap each other
    mod.object = cutter
    select_only(target)
    try:
        bpy.ops.object.modifier_apply(modifier=mod.name)
    except RuntimeError:
        target.modifiers.remove(mod)
    bpy.data.objects.remove(cutter, do_unlink=True)
    return target


def smooth(obj, angle=35):
    select_only(obj)
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    except Exception:
        bpy.ops.object.shade_smooth()
    return obj


def bevel(obj, width, segments=2, angle=40):
    m = obj.modifiers.new('bevel', 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(angle)
    m.use_clamp_overlap = True
    return smooth(obj)


def array(obj, count, offset):
    m = obj.modifiers.new('array', 'ARRAY')
    m.use_relative_offset = False
    m.use_constant_offset = True
    m.constant_offset_displace = offset
    m.count = max(1, int(count))
    return obj


def mesh_from_bm(name, bm, mat, root):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return link(o, mat, root)


def prism(name, pts, axis_lo, axis_hi, axis, mat, root):
    """Extrude a 2-D outline. axis 'Y': pts are (x, z); 'Z': (x, y); 'X': (y, z)."""
    bm = bmesh.new()

    def p3(a, b, t):
        return {'Y': (a, t, b), 'Z': (a, b, t), 'X': (t, a, b)}[axis]

    lo = [bm.verts.new(p3(a, b, axis_lo)) for a, b in pts]
    hi = [bm.verts.new(p3(a, b, axis_hi)) for a, b in pts]
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_from_bm(name, bm, mat, root)


def rounded_rect(w, h, r, cx=0.0, cy=0.0, steps=5):
    r = min(r, w / 2 - 1e-5, h / 2 - 1e-5)
    pts = []
    for (ox, oy, a0) in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(steps + 1):
            a = math.radians(a0 + 90 * k / steps)
            pts.append((cx + ox + r * math.cos(a), cy + oy + r * math.sin(a)))
    return pts


def pipe(name, points, radius, mat, root, closed=False):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 3
    cu.resolution_u = 10
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS')
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (co[0], co[1], co[2], 1.0)
    sp.order_u = 3
    sp.use_endpoint_u = not closed
    sp.use_cyclic_u = closed
    o = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(o)
    select_only(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    o.name = name
    smooth(o)
    return link(o, mat, root)


def text(name, body, size, loc, mat, root, rot=(0, 0, 0), max_w=None, max_h=None, extrude=0.0003, bold=False):
    """Flat text lying in its local XY plane (reads along +X, faces +Z), then rotated."""
    bpy.ops.object.text_add(location=(0, 0, 0))
    t = bpy.context.active_object
    t.data.body = body
    t.data.size = size
    t.data.extrude = extrude
    t.data.align_x = 'CENTER'
    t.data.align_y = 'CENTER'
    if bold:
        t.data.offset = 0.00012
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    o.name = name
    bpy.context.view_layer.update()
    w, h = o.dimensions.x, o.dimensions.y
    k = 1.0
    if max_w and w > max_w:
        k = min(k, max_w / w)
    if max_h and h > max_h:
        k = min(k, max_h / h)
    o.scale = (k, k, 1)
    o.rotation_euler = rot
    o.location = loc
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return link(o, mat, root)


# Text orientations: which way the text faces.
FACE = {
    '+Z': (0, 0, 0),
    '-Z': (math.pi, 0, 0),
    '-Y': (math.pi / 2, 0, 0),
    '+Y': (math.pi / 2, 0, math.pi),
    '+X': (math.pi / 2, 0, math.pi / 2),
    '-X': (math.pi / 2, 0, -math.pi / 2),
}


def fan_blades(name, centre, axis_frame, r_in, r_out, count, mat, root, thick=0.0008, sweep=0.6, pitch=40):
    """Curved, swept, pitched blades. axis_frame = Matrix (3x3) whose columns are (u, n, v):
    u, v span the fan's face and n is its axis."""
    bm = bmesh.new()
    nu, nv = 7, 4
    slot = 2 * math.pi / count
    c = Vector(centre)
    u_ax, n_ax, v_ax = (axis_frame.col[0], axis_frame.col[1], axis_frame.col[2])
    for b in range(count):
        base = slot * b
        grid = []
        for iu in range(nu + 1):
            u = iu / nu
            r = r_in + (r_out - r_in) * u
            span = slot * 0.8 * (0.7 + 0.35 * u)
            sw = sweep * u * u
            pt = math.radians(pitch + 4 - 18 * u)
            row = []
            for iv in range(nv + 1):
                v = iv / nv - 0.5
                th = base + sw + v * span
                dn = v * span * r * math.tan(pt) * 0.55
                row.append(bm.verts.new(c + u_ax * (r * math.cos(th)) + v_ax * (r * math.sin(th)) + n_ax * dn))
            grid.append(row)
        for iu in range(nu):
            for iv in range(nv):
                bm.faces.new((grid[iu][iv], grid[iu][iv + 1], grid[iu + 1][iv + 1], grid[iu + 1][iv]))
    o = mesh_from_bm(name, bm, mat, root)
    so = o.modifiers.new('thick', 'SOLIDIFY')
    so.thickness = thick
    so.offset = 0
    return smooth(o)


AXIS_FRAMES = {
    # columns u, n, v  (n = the axis the fan blows along)
    'X': Matrix(((0, 1, 0), (1, 0, 0), (0, 0, 1))),
    'Y': Matrix(((1, 0, 0), (0, 1, 0), (0, 0, 1))),
    'Z': Matrix(((1, 0, 0), (0, 0, 1), (0, 1, 0))),
}


def along(axis, centre, d):
    """centre moved by d along axis."""
    x, y, z = centre
    return {'X': (x + d, y, z), 'Y': (x, y + d, z), 'Z': (x, y, z + d)}[axis]


def case_fan(prefix, centre, size, axis, depth, mats, root, frame='Fan_Frame', blades='Fan_Blades', hub='Fan_Hub',
             light=None, front_sign=-1, blade_count=9, pads=True, cable=True):
    """A square PC fan: frame with rounded corners and a round opening, corner screws, eleven
    curved blades, a hub with a cap, and optionally a light ring. axis = the axis it blows along;
    front_sign = which side the face (hub cap) shows on."""
    s = size
    r_open = s * 0.47
    # frame: rounded square plate with a round hole, depth along axis
    pts = rounded_rect(s, s, s * 0.07)
    frame_name = f'{prefix}_Frame'
    if axis == 'Y':
        f = prism(frame_name, [(centre[0] + a, centre[2] + b) for a, b in pts], centre[1] - depth / 2, centre[1] + depth / 2, 'Y', mats[frame], root)
    elif axis == 'X':
        f = prism(frame_name, [(centre[1] + a, centre[2] + b) for a, b in pts], centre[0] - depth / 2, centre[0] + depth / 2, 'X', mats[frame], root)
    else:
        f = prism(frame_name, [(centre[0] + a, centre[1] + b) for a, b in pts], centre[2] - depth / 2, centre[2] + depth / 2, 'Z', mats[frame], root)
    hole = cyl('cut', centre, r_open, depth * 3, axis, None, root, verts=48)
    boolean(f, [hole])
    bevel(f, min(0.0012, s * 0.01), 2)
    # struts at the back
    struts = []
    for k in range(3):
        a = math.radians(90 + k * 120)
        fr = AXIS_FRAMES[axis]
        u, v = fr.col[0], fr.col[2]
        p0 = Vector(along(axis, centre, -front_sign * depth * 0.42))
        p1 = p0 + (u * math.cos(a) + v * math.sin(a)) * r_open
        bm = bmesh.new()
        w = 0.0013
        side = (u * -math.sin(a) + v * math.cos(a)) * w
        nn = fr.col[1] * w
        corners = [p0 - side - nn, p0 + side - nn, p1 + side - nn, p1 - side - nn, p0 - side + nn, p0 + side + nn, p1 + side + nn, p1 - side + nn]
        vs = [bm.verts.new(c) for c in corners]
        for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
            bm.faces.new([vs[i] for i in q])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        struts.append(mesh_from_bm(f'{prefix}_Strut{k}', bm, mats[frame], root))
    join(struts, f'{prefix}_Struts')
    fan_blades(f'{prefix}_Blades', along(axis, centre, front_sign * depth * 0.05), AXIS_FRAMES[axis], r_open * 0.34, r_open * 0.95, blade_count,
               mats[blades], root, thick=0.0009)
    hb = cyl(f'{prefix}_Hub', along(axis, centre, front_sign * depth * 0.1), r_open * 0.33, depth * 0.75, axis, mats[hub], root, verts=36)
    bevel(hb, 0.001, 2)
    cyl(f'{prefix}_HubCap', along(axis, centre, front_sign * (depth * 0.48)), r_open * 0.26, 0.0006, axis, mats.get('Fan_Hub_Cap', mats[hub]), root, verts=36)
    # corner screws
    for k, (a, b) in enumerate(((1, 1), (1, -1), (-1, 1), (-1, -1))):
        o = s * 0.41
        fr = AXIS_FRAMES[axis]
        p = Vector(along(axis, centre, front_sign * depth / 2)) + fr.col[0] * (a * o) + fr.col[2] * (b * o)
        cyl(f'{prefix}_Screw{k}', tuple(p), s * 0.022, 0.0012, axis, mats.get('Screw', mats[frame]), root, verts=12)
    fr = AXIS_FRAMES[axis]
    # inner lip of the venturi on both faces, and the motor's label sticker
    for sgn in (-1, 1):
        torus(f'{prefix}_Lip{"BF"[sgn > 0]}', along(axis, centre, sgn * depth * 0.47), r_open + 0.0004, s * 0.004, axis, mats[frame], root, segs=48)
    cyl(f'{prefix}_Sticker', along(axis, centre, -front_sign * depth * 0.5), r_open * 0.25, 0.0003, axis,
        mats.get('Fan_Hub_Cap', mats[hub]), root, verts=32)
    # rubber anti-vibration pads in the corners, front and back
    if pads:
        pad_mat = mats.get('Fan_Rubber') or mats[frame]
        for k, (a, b) in enumerate(((1, 1), (1, -1), (-1, 1), (-1, -1))):
            for sgn in (-1, 1):
                p = Vector(along(axis, centre, sgn * (depth / 2 + 0.0004))) + fr.col[0] * (a * s * 0.41) + fr.col[2] * (b * s * 0.41)
                torus(f'{prefix}_Pad{k}{"BF"[sgn > 0]}', tuple(p), s * 0.03, s * 0.006, axis, pad_mat, root, segs=16)
    # the sleeved cable leaving one corner
    if cable:
        p0 = Vector(centre) + fr.col[0] * (s * 0.47) + fr.col[2] * (-s * 0.3)
        p1 = p0 + fr.col[0] * 0.012 + fr.col[2] * (-0.02)
        pipe(f'{prefix}_Cable', [tuple(p0), tuple((p0 + p1) / 2 + fr.col[0] * 0.004), tuple(p1)], 0.0015,
             mats.get('Fan_Cable') or mats[hub], root)
    if light:
        # ARGB: rings on both faces and a glowing hub edge
        for sgn in (-1, 1):
            torus(f'{prefix}_LightRing{"BF"[sgn > 0]}', along(axis, centre, sgn * depth / 2), r_open * 1.0, s * 0.012, axis, mats[light], root)
        torus(f'{prefix}_HubLight', along(axis, centre, front_sign * depth * 0.46), r_open * 0.3, s * 0.006, axis, mats[light], root, segs=36)


def export(path):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True,
                              export_cameras=False, export_lights=False, export_extras=False)


def scene_bounds():
    lo = Vector((1e9,) * 3)
    hi = Vector((-1e9,) * 3)
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    return lo, hi


def render_preview(path, view_dir=(1.0, -1.6, 0.9), hide=()):
    scene = bpy.context.scene
    for o in bpy.context.scene.objects:
        if o.name.startswith(hide):
            o.hide_render = True
    lo, hi = scene_bounds()
    centre = (lo + hi) / 2
    size = (hi - lo).length
    try:
        scene.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.42, 0.44, 0.48, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.45
    scene.world = world
    d = Vector(view_dir).normalized()
    bpy.ops.object.light_add(type='AREA', location=centre + (d + Vector((-0.6, 0, 0.6))) * size * 1.4)
    key = bpy.context.active_object
    key.data.energy = 30 * size * size
    key.data.size = size
    key.rotation_euler = (centre - key.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 1))
    bpy.context.active_object.data.energy = 0.8
    bpy.context.active_object.rotation_euler = (math.radians(40), 0, math.radians(30))
    scene.render.resolution_x, scene.render.resolution_y = 1000, 700
    scene.view_settings.view_transform = 'AgX'
    bpy.ops.object.camera_add(location=centre + d * size * 1.8)
    cam = bpy.context.active_object
    cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 50
    cam.data.clip_start = size * 0.01
    cam.data.clip_end = size * 20
    scene.camera = cam
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
