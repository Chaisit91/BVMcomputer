"""Cases whose shape the general generator (gen_case.py) can't make.

  BUILD   shape.custom: a whole case of its own (the Phanteks EX5's stacked boxes)
  KITS    shape.kit: parts laid over a general case, or replacing some of its parts (the
          ROG Hyperion's X frame, the Warthog's bumpers...)

Measured off the product photos. Same frame as gen_case.py: glass side -X, front -Y,
up +Z, the floor centred on the origin.
"""
import colorsys
import math

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

import gen_case as g
import gen_case_detail as dt
from gen_common import FACE, Mats, bevel, box, boolean, cyl, empty, mesh_from_bm, pipe, prism, rounded_rect, text, torus

HP = math.pi / 2


# --------------------------------------------------------------------------- helpers
def add_mats(m, extra):
    for k, v in Mats(extra).items():
        m[k] = v


def hexcol(h, s=0.8, v=1.0):
    return '#%02x%02x%02x' % tuple(int(c * 255) for c in colorsys.hsv_to_rgb(h, s, v))


def side_sheet(name, pts, x, mat, root):
    """A flat polygon in the plane x = const (pts are (y, z)), textured at real size."""
    w, h = g._tiles.get(mat.name, (0.01, 0.01))
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UV')
    f = bm.faces.new([bm.verts.new((x, y, z)) for y, z in pts])
    for l in f.loops:
        l[uv].uv = (l.vert.co.y / w, l.vert.co.z / h)
    return mesh_from_bm(name, bm, mat, root)


def front_sheet(name, pts, y, mat, root):
    """The same in the plane y = const (pts are (x, z))."""
    w, h = g._tiles.get(mat.name, (0.01, 0.01))
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UV')
    f = bm.faces.new([bm.verts.new((x, y, z)) for x, z in pts])
    for l in f.loops:
        l[uv].uv = (l.vert.co.x / w, l.vert.co.z / h)
    return mesh_from_bm(name, bm, mat, root)


def beam(name, a, b, w, t, side, mat, root, bev=0.002, over=None):
    """A straight bar from a to b, t thick along `side` and w wide across it."""
    a, b, side = Vector(a), Vector(b), Vector(side).normalized()
    d = (b - a).normalized()
    side = (side - d * side.dot(d)).normalized()
    up = side.cross(d)
    over = w * 0.5 if over is None else over
    a, b = a - d * over, b + d * over
    bm = bmesh.new()
    vs = [[bm.verts.new(p + side * (i * t / 2) + up * (j * w / 2)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p in (a, b)]
    bm.faces.new(vs[0][::-1])
    bm.faces.new(vs[1])
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((vs[0][i], vs[0][j], vs[1][j], vs[1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = mesh_from_bm(name, bm, mat, root)
    return bevel(o, bev, 2) if bev else o


def beams(name, pts, w, t, side, mat, root, bev=0.002):
    for k, (a, b) in enumerate(zip(pts, pts[1:])):
        beam(f'{name}{k}', a, b, w, t, side, mat, root, bev)


def line_yz(name, pts, x, w, mats, root, step=0.03):
    """A lit line w wide along a (y, z) polyline in the plane x, its colour running along it."""
    inner = g.offset(pts, w)
    total = sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
    done, k = 0.0, 0
    for i in range(len(pts) - 1):
        L = math.dist(pts[i], pts[i + 1])
        n = max(1, round(L / step))
        for j in range(n):
            q = [(p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t) for p, r, t in
                 ((pts[i], pts[i + 1], j / n), (pts[i], pts[i + 1], (j + 1) / n), (inner[i], inner[i + 1], (j + 1) / n), (inner[i], inner[i + 1], j / n))]
            f = (done + L * (j + 0.5) / n) / total
            prism(f'{name}{k}', q, x - 0.0006, x + 0.0010, 'X', mats[min(len(mats) - 1, int(f * len(mats)))], root)
            k += 1
        done += L


def drop(root, *names):
    """Removes parts of the general case by the start of their names."""
    for o in list(root.children_recursive):
        if any(o.name.startswith(n) for n in names):
            bpy.data.objects.remove(o, do_unlink=True)


def text_on(name, body, size, loc, face, turn, mat, root, **kw):
    """Text on a face, turned within it by `turn` radians."""
    R = Euler(FACE[face]).to_matrix() @ Matrix.Rotation(turn, 3, 'Z')
    return text(name, body, size, loc, mat, root, rot=tuple(R.to_euler()), **kw)


# --------------------------------------------------------------------------- Phanteks EX5
def ex5(job):
    """Three stacked boxes on a spine: the glass chamber over the board, a box the graphics card
    lies in and one for the PSU, each jutting out to the left; the spine's front end is a
    perforated panel with three fans, outlined by a light line."""
    m = g.palette(job)
    g._tiles.clear()
    add_mats(m, {'Metal_Dark': ('#26282c', 0.6, 0.40), 'Edge': ('#5a5e65', 0.8, 0.3)})
    lit = [bpy.data.materials.new(f'Line_RGB{k}') for k in range(14)]
    h0, h1 = job['shape'].get('hues', (0.80, 0.50))   # the colours of its lights in the photos
    for k in range(8):
        add_mats(m, {f'Fan_RGB{k}': (hexcol((h0 + (h1 - h0) * k / 7) % 1, 0.75), 0.0, 0.3, 1.8)})
    for k, mat in enumerate(lit):
        mat.use_nodes = True
        b = mat.node_tree.nodes['Principled BSDF']
        col = g.rgba(hexcol((h0 + (h1 - h0) * k / 13) % 1, 0.82))
        b.inputs['Base Color'].default_value = col
        b.inputs['Emission Color'].default_value = col
        b.inputs['Emission Strength'].default_value = 2.0
    root = empty('Case_Root')
    D, W, H = job['d'], job['w'], job['h']
    hw, hd = W / 2, D / 2
    form = job.get('form', 'ATX')
    fans = dt.Fans(m, root, 'disc+ring+hub', {'all': [f'{hexcol(h0 % 1, 0.75)}>{hexcol(h1 % 1, 0.75)}']})
    # planes, from the side photo (491 px = 449 mm)
    zb = 0.023                                       # underside
    core = -0.060                                    # the glass chamber's side
    xp = 0.022                                       # the perforated fan panel
    y_core = hd - 0.292                              # the chamber's front end
    y_box = hd - 0.388                               # the two boxes' front end
    g0, g1 = 0.197, 0.291                            # graphics card box
    p1 = 0.127                                       # PSU box top
    c1 = H - 0.005                                   # chamber top
    t = 0.0016

    # ---- the spine: a closed shell with chamfered front corners, open towards the fan panel
    ch = 0.027
    prof = [(hd, zb), (-hd + ch, zb), (-hd, zb + ch), (-hd, H - ch), (-hd + ch, H), (hd, H)]   # (y, z), counter to the light line
    side = prism('Spine_Side', prof, hw - t, hw, 'X', m['Metal_Dark'], root)
    bevel(side, 0.0008, 2)
    inner = g.offset(prof, -0.0022 if g.offset(prof, 0.002)[3][1] > H else 0.0022)
    for k in range(len(prof) - 1):
        prism(f'Spine_Shell{k}', [prof[k], prof[k + 1], inner[k + 1], inner[k]], xp, hw - t, 'X', m['Metal_Dark'], root)
    # the fan panel
    py = y_core + 0.001
    panel = [(py, zb + 0.004), (-hd + ch + 0.002, zb + 0.004), (-hd + 0.004, zb + ch + 0.002), (-hd + 0.004, H - ch - 0.002), (-hd + ch + 0.002, H - 0.004), (py, H - 0.004)]
    side_sheet('Panel_Mesh', panel, xp + 0.0012, g.perf(m, 'hex', 'Body'), root)
    zs = g.evenly(zb, H, 3, 0.1222)
    yf = (py - hd) / 2 - 0.002
    for z in zs:
        fans.add((xp + 0.0165, yf, z), 0.12, '-X')
    box('Fan_Bracket', xp + 0.0302, xp + 0.0314, -hd + 0.006, py, zb + 0.012, H - 0.012, m['Shadow'], root)
    # the light line: along the top edge, round the panel, back under it
    line_yz('Edge_Light', [(hd - 0.004, H - 0.0008), (-hd + ch, H - 0.0008), (-hd + 0.0008, H - ch), (-hd + 0.0008, zb + ch), (-hd + ch, zb + 0.0008), (y_box + 0.02, zb + 0.0008)],
            xp - 0.0004, 0.0032, lit, root)
    # its power and light buttons, on the narrow front
    for k, z in enumerate((H - 0.085, H - 0.112)):
        prism(f'Button{k}', rounded_rect(0.009, 0.021, 0.0044, (xp + hw) / 2, z), -hd - 0.0014, -hd + 0.001, 'Y', m['Gloss'], root)
        prism(f'Button_Ring{k}', rounded_rect(0.0125, 0.0245, 0.006, (xp + hw) / 2, z), -hd - 0.0005, -hd + 0.001, 'Y', m['Edge'], root)
    # right side: vent beside the fans and behind the PSU
    for k, (a, b, c, d) in enumerate(((-hd + 0.035, py - 0.012, zb + 0.05, H - 0.05), (hd - 0.20, hd - 0.03, zb + 0.02, zb + 0.10))):
        box(f'Right_Dark{k}', hw, hw + 0.0002, a, b, c, d, m['Shadow'], root)
        side_sheet(f'Right_Vent{k}', [(a, c), (b, c), (b, d), (a, d)], hw + 0.0006, g.perf(m, 'hex', 'Body'), root)

    # ---- the board
    bpos = Vector((0.099, hd - 0.0070 + g.X0, c1 - 0.013 - g.ZT))
    bm4 = Matrix.Translation(bpos) @ Euler((0, 0, -HP)).to_matrix().to_4x4()
    mount = empty('Mount_Motherboard')
    mount.matrix_world = bm4
    bf = empty('Board_Frame', parent=root)
    bf.matrix_local = bm4
    bw = g.BOARD[form][0]
    g.tray(m, bf, g.X0 + bw + 0.026, p1 - bpos.z, H - 0.004 - bpos.z, form, True)
    # the rear wall of the spine and chamber, then the two boxes' own
    psx = 0.018
    psu = (psx - 0.0745 - bpos.x, psx + 0.0745 - bpos.x, zb + 0.0085 - bpos.z, zb + 0.0925 - bpos.z)
    g.io_wall(m, bf, core - bpos.x, hw - bpos.x, zb - bpos.z, H - 0.001 - bpos.z, form, job.get('slots', 7), None, psu=psu, body='Metal_Dark')
    g.psu_frame(m, root, hd, psx - 0.0745, psx + 0.0745, zb + 0.0085, zb + 0.0925)
    gw = box('GPU_Box_Rear', -hw, core, hd - t, hd, g0, g1, m['Metal_Dark'], root)
    boolean(gw, [box('cut', -hw + 0.012, core - 0.006, hd - 0.01, hd + 0.01, g0 + 0.018, g1 - 0.018, None, root)])
    x0, x1 = -hw + 0.012, core - 0.006
    g.sheet('GPU_Box_Rear_Vent', ((x1, hd - 0.0006, g0 + 0.018), (x0, hd - 0.0006, g0 + 0.018), (x0, hd - 0.0006, g1 - 0.018), (x1, hd - 0.0006, g1 - 0.018)), g.perf(m, 'slot', 'Body'), root)
    for z in (g0 + 0.010, g1 - 0.010):               # the box's two big thumbscrews
        cyl('Box_Screw', (core - 0.012, hd + 0.003, z), 0.0055, 0.007, 'Y', m['Gloss'], root, verts=24)
    box('PSU_Box_Rear', -hw, core, hd - t, hd, zb, p1, m['Metal_Dark'], root)
    if job.get('brand'):
        box('Rear_Tag', core + 0.02, core + 0.075, hd, hd + 0.003, 0.150, 0.166, m['Gloss'], root)
        text('Rear_Brand', job['brand'], 0.010, (core + 0.0475, hd + 0.0031, 0.158), m['Print'], root, rot=FACE['+Y'], max_w=0.048, max_h=0.008)

    # ---- the glass chamber over the board
    cz0 = g1
    box('Chamber_Top', core, xp + 0.001, y_core, hd, c1 - t, c1, m['Metal_Dark'], root)
    box('Chamber_Front', core, xp, y_core, y_core + t, g1, c1, m['Metal_Dark'], root)
    for nm, a, b, c, d in (('Low', y_core, hd, cz0, cz0 + 0.009), ('Top', y_core, hd, c1 - 0.006, c1), ('Front', y_core, y_core + 0.006, cz0, c1), ('Rear', hd - 0.006, hd, cz0, c1)):
        box(f'Chamber_Frame_{nm}', core, core + 0.0022, a, b, c, d, m['Metal_Dark'], root)
    box('Glass_Chamber', core - 0.0034, core - 0.0002, y_core + 0.002, hd - 0.003, cz0 + 0.004, c1 - 0.002, m['Glass'], root)
    # ---- the recess between the boxes: a perforated wall in the chamber's plane
    a, b = y_core, hd - 0.001
    side_sheet('Recess_Mesh', [(a, p1), (b, p1), (b, g0), (a, g0)], core, g.perf(m, 'hex', 'Body'), root)
    box('Recess_Dark', core + 0.004, core + 0.0045, a, b, p1, g0, m['Shadow'], root)
    box('Recess_Front', core, xp, y_core, y_core + t, p1, g0, m['Metal_Dark'], root)

    # ---- the two boxes: a round front-left corner, back to the spine
    r = 0.022
    round_ = [(-hw + r - r * math.cos(k * HP / 8), y_box + r - r * math.sin(k * HP / 8)) for k in range(9)]
    wall = [(-hw, hd), *round_, (xp, y_box)]
    ledge = [(-hw, hd), *round_, (xp, y_box), (xp, y_core), (core, y_core), (core, hd)]
    full = [(-hw, hd), *round_, (xp, y_box), (xp, hd)]
    # graphics card box: perforated roof and floor, a long window
    for nm, z0, z1 in (('Low', g0, g0 + 0.009), ('Top', g1 - 0.009, g1)):
        g.ribbon(f'GPU_Box_{nm}', wall, 0.0022, z0, z1, m['Metal_Dark'], root)
    g.ribbon('GPU_Box_Front', [(-hw, y_box + 0.034), *round_, (xp, y_box)], 0.0022, g0, g1, m['Metal_Dark'], root)
    box('GPU_Box_Post', -hw, -hw + 0.0022, hd - 0.007, hd, g0, g1, m['Metal_Dark'], root)
    box('Glass_GPU', -hw + 0.0006, -hw + 0.0036, y_box + 0.031, hd - 0.005, g0 + 0.006, g1 - 0.006, m['Glass'], root)
    for nm, z in (('Roof', g1), ('Floor', g0)):
        g.ribbon(f'GPU_{nm}_Rim', ledge, 0.010, z - (0.0016 if nm == 'Roof' else 0), z + (0 if nm == 'Roof' else 0.0016), m['Metal_Dark'], root, closed=True)
        g.poly_sheet(f'GPU_{nm}_Mesh', g.offset(ledge, 0.009, True), z - 0.0006 if nm == 'Roof' else z + 0.0006, g.perf(m, 'fine', 'Metal_Dark'), root)
    # its silver edge
    g.ribbon('GPU_Box_Edge', g.offset(wall, -0.0004), 0.0012, g1 - 0.0024, g1 + 0.0004, m['Edge'], root)
    # PSU box: plain metal
    g.ribbon('PSU_Box', wall, 0.0022, zb, p1, m['Metal_Dark'], root)
    prism('PSU_Box_Top', full, p1 - t, p1, 'Z', m['Metal_Dark'], root)
    prism('PSU_Box_Floor', full, zb, zb + t, 'Z', m['Metal_Dark'], root)
    box('Spine_Floor_Inner', xp, hw - t, y_core, hd, p1 - t, p1, m['Inner'], root)
    g.ribbon('PSU_Box_Edge', g.offset(wall, -0.0004), 0.0012, p1 - 0.0024, p1 + 0.0004, m['Edge'], root)
    line_yz('PSU_Light', [(hd - 0.002, zb + 0.0060), (hd - 0.262, zb + 0.0060), (hd - 0.268, zb + 0.0015)], -hw - 0.0004, 0.0022, lit[5:], root)
    # USB ports low on the PSU box's front end
    for k, x in enumerate((-0.052, -0.040)):
        prism(f'IO_USB{k}', rounded_rect(0.0066, 0.0142, 0.0006, x, 0.066), y_box - 0.0006, y_box + 0.001, 'Y', m['Metal'], root)
        prism(f'IO_USB_Hole{k}', rounded_rect(0.0050, 0.0125, 0.0003, x, 0.066), y_box - 0.0009, y_box, 'Y', m['Hole'], root)
        box(f'IO_USB_Tongue{k}', x + 0.0002, x + 0.0018, y_box - 0.0011, y_box, 0.0605, 0.0715, m['USB_Blue'], root)
    prism('IO_TypeC', rounded_rect(0.0040, 0.0098, 0.0019, -0.026, 0.066), y_box - 0.0006, y_box + 0.001, 'Y', m['Metal'], root)
    prism('IO_TypeC_Hole', rounded_rect(0.0028, 0.0084, 0.0013, -0.026, 0.066), y_box - 0.0009, y_box, 'Y', m['Hole'], root)
    cyl('IO_Audio', (-0.013, y_box - 0.0002, 0.066), 0.0028, 0.0008, 'Y', m['Metal'], root, verts=24)
    cyl('IO_Audio_Hole', (-0.013, y_box - 0.0005, 0.066), 0.0017, 0.0008, 'Y', m['Hole'], root, verts=20)

    # ---- tapered feet
    for x in (-hw + 0.035, hw - 0.035):
        for y in (hd - 0.040, y_box + 0.045):
            b = box('Foot', x - 0.021, x + 0.021, y - 0.024, y + 0.024, 0.0015, zb + 0.001, m['Gloss'], root)
            for v in b.data.vertices:
                if v.co.z < 0:
                    v.co.x *= 0.62
                    v.co.y *= 0.62
            bevel(b, 0.0015, 2)
            box('Foot_Pad', x - 0.011, x + 0.011, y - 0.013, y + 0.013, 0, 0.0018, m['Rubber'], root)

    # ---- where the PSU and a radiator go
    psu_at = empty('Fit_PSU')
    psu_at.matrix_world = Matrix.Translation((psx, hd - 0.0012, zb + 0.0925)) @ Euler((math.pi, 0, 0)).to_matrix().to_4x4()
    pm = empty('Mount_PSU')
    pm.matrix_world = psu_at.matrix_world @ Matrix.Translation((0, 0.080, 0))
    fit = empty('Fit_Radiator')                      # upright on the right-hand wall, behind the fans
    fit.matrix_world = Matrix.Translation((hw - t - 0.001, yf, (zb + H) / 2)) @ Matrix(((0, 1, 0), (0, 0, -1), (-1, 0, 0))).to_4x4()
    mr = empty('Mount_Radiator')
    mr.matrix_world = fit.matrix_world @ Matrix.Translation((0, -0.027, -0.061))
    bpy.context.view_layer.update()
    return {'view': (-1.1, -1.35, 0.6), 'hide': ('Glass',)}


# --------------------------------------------------------------------------- kits
def hyperion(c):
    """ROG Hyperion: an X frame standing off the front, running back as rails over the top and
    along the floor; lit triangles behind it and brushed wings on the sides."""
    m, root, hw, hd, H = c['m'], c['root'], c['hw'], c['hd'], c['H']
    white = c['white']
    add_mats(m, {'Frame': ('#d9dbde' if white else '#33353a', 0.6, 0.35), 'Wing': ('#c9ccd1' if white else '#2a2b2f', 0.75, 0.32), 'Aura': ('#38c8ff', 0.0, 0.3, 2.2)})
    drop(root, 'Front_Brace', 'Front_Light', 'Front_Logo')
    yf, X = -hd - 0.034, hw + 0.016
    top, low = H + 0.032, 0.012 - c['s'].get('lift', 0)
    z1, z2 = H * 0.60, H * 0.47
    for sx in (-1, 1):
        beams('X_Frame', [(sx * X, yf, top), (sx * 0.013, yf - 0.004, z1), (sx * 0.013, yf - 0.004, z2), (sx * X, yf, low)], 0.024, 0.026, (0, 1, 0), m['Frame'], root, 0.005)
        beams('Rail_Top', [(sx * X, yf, top), (sx * X, hd - 0.012, top), (sx * (hw + 0.004), hd - 0.004, H - 0.045)], 0.022, 0.020, (1, 0, 0), m['Frame'], root, 0.005)
        beams('Rail_Low', [(sx * X, yf, low), (sx * X, hd - 0.012, low), (sx * (hw + 0.004), hd - 0.006, 0.040)], 0.020, 0.020, (1, 0, 0), m['Frame'], root, 0.005)
        for y in (-hd + 0.10, hd - 0.10):            # posts between the rail and the case
            beam('Rail_Post', (sx * X, y, low), (sx * (hw - 0.012), y, 0.012), 0.022, 0.012, (0, 1, 0), m['Frame'], root)
        # the brushed wing over the front third of each side
        x = sx * (hw + 0.005)
        a = -hd - 0.004
        wing = [(a + 0.06, H * 0.90), (a + 0.165, H * 0.88), (a + 0.165, H * 0.17), (a + 0.06, H * 0.15), (a, H * 0.36), (a, H * 0.70)]
        bevel(prism(f'Wing{sx}', wing, min(x, x + sx * 0.004), max(x, x + sx * 0.004), 'X', m['Wing'], root), 0.0012, 2)
        if sx < 0:
            text_on('Wing_Logo', 'ROG', 0.05, (x - 0.0044, a + 0.085, H * 0.56), '-X', HP, m['Gloss'], root, max_w=0.20, max_h=0.045)
    # triangles in the X's upper and lower gaps
    for nm, pts, logo in (('Top', [(-0.066, H * 0.925), (0, H * 0.70), (0.066, H * 0.925)], True), ('Low', [(-0.066, H * 0.055), (0.066, H * 0.055), (0, H * 0.30)], False)):
        y = -hd - 0.020
        prism(f'Tri_{nm}', pts, y + 0.0005, -hd + 0.002, 'Y', m['Trim'], root)
        front_sheet(f'Tri_Mesh_{nm}', pts, y, g.perf(m, 'vslot', 'Frame'), root)
        for a, b in zip(pts, pts[1:] + pts[:1]):
            beam('Tri_Light', (a[0], y - 0.001, a[1]), (b[0], y - 0.001, b[1]), 0.0028, 0.003, (0, 1, 0), m['Aura'], root, 0)
        if logo:                                     # the eye, as two slanted blades
            z = H * 0.875
            for q in ([(-0.026, z + 0.004), (0.024, z + 0.018), (0.004, z + 0.002), (-0.012, z - 0.006)], [(-0.016, z - 0.010), (0.008, z - 0.004), (0.020, z + 0.006), (0.004, z - 0.016)]):
                prism('Eye', q, y - 0.0022, y - 0.0004, 'Y', m['Aura'], root)


def warthog(c):
    """Corsair Warthog: loop bumpers at both ends, top and bottom, a braced mesh door with a red
    latch, and two slanted braces over the side window."""
    m, root, hw, hd, H = c['m'], c['root'], c['hw'], c['hd'], c['H']
    lift = c['s'].get('lift', 0)
    add_mats(m, {'Red': ('#d8384c', 0.0, 0.5), 'Plate': ('#26272a', 0.45, 0.45)})
    drop(root, 'Front_Brace', 'Front_Logo', 'Emblem')
    # loops: flat bands across the case, leaning outwards
    for sy in (-1, 1):
        for up in (True, False):
            z0, z1, z2 = (H - 0.060, H + 0.014, H + 0.034) if up else (0.055, -lift + 0.022, -lift + 0.005)
            y0, y1 = sy * (hd - 0.004), sy * (hd + 0.026)
            pts = [(-hw - 0.007, y0, z0), (-hw - 0.007, y1 - sy * 0.006, z1), (-hw + 0.016, y1, z2), (hw - 0.016, y1, z2), (hw + 0.007, y1 - sy * 0.006, z1), (hw + 0.007, y0, z0)]
            for k, (a, b) in enumerate(zip(pts, pts[1:])):
                beam(f'Bumper{k}', a, b, 0.0075, 0.026, (0, 1, 0), m['Plate'], root, 0.002)
    y = -hd - 0.001
    # the door's braces: a K from the left edge
    for a, b in (((-hw + 0.045, H * 0.55), (hw - 0.04, H * 0.86)), ((-hw + 0.045, H * 0.55), (hw - 0.04, H * 0.27)), ((-hw + 0.02, H * 0.55), (hw - 0.02, H * 0.55))):
        beam('Door_Brace', (a[0], y, a[1]), (b[0], y, b[1]), 0.026, 0.007, (0, 1, 0), m['Plate'], root, 0.0015)
    text('Door_Name', 'CORSAIR', 0.018, (0.012, y - 0.0040, H * 0.55), m['Print'], root, rot=FACE['-Y'], max_w=0.10, max_h=0.013)
    text('Door_Model', 'WX-02', 0.014, (hw - 0.050, -hd - 0.0008, H - 0.026), m['Print'], root, rot=FACE['-Y'], max_w=0.055, max_h=0.011)
    for x in (-hw + 0.012, hw - 0.012):
        for z in (0.085, H * 0.33, H * 0.72, H - 0.02):
            cyl('Door_Bolt', (x, -hd - 0.0012, z), 0.0042, 0.003, 'Y', m['Metal'], root, verts=6)
    bevel(box('Latch', -hw - 0.006, -hw + 0.014, -hd - 0.007, -hd + 0.020, H * 0.55 - 0.013, H * 0.55 + 0.013, m['Red'], root), 0.002, 2)
    # the red tag hanging off its ring
    torus('Tag_Ring', (-0.052, -hd - 0.008, 0.030), 0.008, 0.0012, 'X', m['Metal'], root, segs=28)
    beam('Tag', (-0.052, -hd - 0.012, 0.022), (-0.036, -hd - 0.026, -0.030), 0.018, 0.0015, (0, 1, 0.3), m['Red'], root, 0.0004, 0)
    # slanted braces across the window
    x = -hw - 0.003
    za, zb = c['zp'] + 0.015, H - 0.025
    ya, yb = hd - 0.03, -hd + 0.06
    d = 0.115
    for a, b in (((ya - d, zb), (yb, za + (zb - za) * 0.28)), ((ya, za + (zb - za) * 0.72), (yb + d, za))):
        beam('Side_Brace', (x, a[0], a[1]), (x, b[0], b[1]), 0.030, 0.006, (1, 0, 0), m['Plate'], root, 0.002)
    text_on('Side_Model', 'WX-02', 0.018, (-hw - 0.0008, -hd + 0.048, H * 0.52), '-X', HP, m['Print'], root, max_w=0.075, max_h=0.014)


def gt501(c):
    """TUF GT501: a white faceted shield between black end caps, with lit vents on its angled
    sides, black shoulders, and carrying straps."""
    m, root, hw, hd, H = c['m'], c['root'], c['hw'], c['hd'], c['H']
    add_mats(m, {'Shield': ('#eef0f2', 0.1, 0.4), 'Black': ('#17181b', 0.2, 0.5), 'Cool': ('#8fd0ee', 0.0, 0.4, 0.9), 'Strap': ('#121315', 0.0, 0.9)})
    drop(root, 'Front_', 'Emblem')
    fx, y0, y1 = hw * 0.50, -hd - 0.004, -hd - 0.050       # the flat middle; the shield's back and front
    side = lambda x: y1 + (abs(x) - fx) / (hw - fx) * (y0 - 0.006 - y1)     # noqa: E731
    foot = lambda e: [(-hw - e, y0 + 0.012), (-hw - e, y0 - 0.006), (-fx - e * 0.4, y1 - e), (fx + e * 0.4, y1 - e), (hw + e, y0 - 0.006), (hw + e, y0 + 0.012)]  # noqa: E731
    lo, hi = c['zf'] + 0.034, H - 0.030
    prism('Shield_Back', foot(-0.004), lo, hi, 'Z', m['Black'], root)
    bevel(prism('Shield', [(-fx, y1 + 0.004), (-fx, y1), (fx, y1), (fx, y1 + 0.004)], lo, hi, 'Z', m['Shield'], root), 0.0008, 2)
    mesh = g.perf(m, 'sq', 'Shield')
    for sx in (-1, 1):
        xa, xb = sx * fx, sx * (fx + (hw - fx) * 0.62)
        P = lambda x, z, o=0.0: (x + sx * o, side(x) - o, z)     # noqa: E731
        def face(name, q, mat, o):
            bm = bmesh.new()
            w, h = g._tiles.get(mat.name, (0.01, 0.01))
            uv = bm.loops.layers.uv.new('UV')
            f = bm.faces.new([bm.verts.new(P(x, z, o)) for x, z in q])
            for l, (x, z) in zip(f.loops, q):
                l[uv].uv = (abs(x) * 1.25 / w, z / h)
            return mesh_from_bm(name, bm, mat, root)
        h0, h1 = lo + 0.045, hi - 0.045
        for k in range(6):                           # light coming through, in slanted patches
            z = h0 + 0.02 + (h1 - h0 - 0.05) * k / 5.5
            face(f'Vent_Light{k}', [(xa, z), (xb, z + 0.014), (xb, z + 0.040), (xa, z + 0.026)], m['Cool'], 0.0006)
        face('Vent', [(xa, h0), (xb, h0 + 0.03), (xb, h1 - 0.03), (xa, h1)], mesh, 0.0012)
        for q in ([(xa, lo), (sx * hw, lo), (sx * hw, lo + 0.052), (xb, h0 + 0.03), (xa, h0)], [(xa, h1), (xb, h1 - 0.03), (sx * hw, hi - 0.052), (sx * hw, hi), (xa, hi)]):
            face('Shield_Corner', q, m['Shield'], 0.0014)
        # black shoulder notch down each side
        x = sx * (hw + 0.0006)
        bevel(prism(f'Shoulder{sx}', [(y0 + 0.030, lo + 0.040), (y0 - 0.004, lo + 0.055), (y0 - 0.004, hi - 0.055), (y0 + 0.030, hi - 0.040)],
                    min(x, x + sx * 0.005), max(x, x + sx * 0.005), 'X', m['Black'], root), 0.0015, 2)
        # carrying strap: a flat band on two mounts
        xs = sx * hw * 0.62
        beams('Strap', [(xs, -hd + 0.10, H + 0.004), (xs, -hd + 0.14, H + 0.017), (xs, 0.01, H + 0.022), (xs, hd - 0.12, H + 0.017), (xs, hd - 0.08, H + 0.004)],
              0.004, 0.026, (1, 0, 0), m['Strap'], root, 0.0008)
        for y in (-hd + 0.095, hd - 0.075):
            bevel(box('Strap_Mount', xs - 0.017, xs + 0.017, y - 0.014, y + 0.014, H - 0.002, H + 0.009, m['Black'], root), 0.002, 2)
    for nm, z0, z1 in (('Low', c['zf'] - 0.006, lo + 0.002), ('Top', hi - 0.002, H + 0.004)):
        bevel(prism(f'Cap_{nm}', foot(0.003), z0, z1, 'Z', m['Black'], root), 0.005, 2)
    # the TUF wings, printed faintly
    z = H * 0.74
    for sx in (-1, 1):
        for k in range(3):
            prism('Badge', [(sx * 0.004, z - 0.008 + k * 0.004), (sx * (0.024 - k * 0.005), z + 0.009 - k * 0.002), (sx * (0.021 - k * 0.005), z + 0.001 - k * 0.002), (sx * 0.006, z - 0.012 + k * 0.004)],
                  y1 - 0.0006, y1 + 0.001, 'Y', m['SlotCover'], root)


def helios(c):
    """ROG Strix Helios: brushed aluminium fins either side of a black glass front, on which a
    circuit runs from red through violet to blue."""
    m, root, hw, hd, H = c['m'], c['root'], c['hw'], c['hd'], c['H']
    add_mats(m, {'Alu': ('#c3c6ca', 0.85, 0.36), 'Black': ('#0d0e10', 0.2, 0.18), 'Strap': ('#141517', 0.0, 0.9), 'Red': ('#a01c26', 0.0, 0.5)})
    cols = 10
    for k in range(cols):                            # bottom to top: blue, violet, magenta, red
        add_mats(m, {f'Line{k}': (hexcol((0.64 + 0.33 * (k / (cols - 1)) ** 1.1) % 1, 0.85), 0.0, 0.3, 1.8)})
    drop(root, 'Front_', 'Glass_Front', 'Emblem', 'Rail')
    y = -hd + 0.004
    w = hw - 0.016
    bevel(box('Face_Panel', -w, w, y, -hd + 0.026, 0.026, H - 0.012, m['Black'], root), 0.002, 2)
    for sx in (-1, 1):                               # fins: deeper at the foot, cut back at the top
        x0, x1 = sorted((sx * (hw - 0.012), sx * (hw + 0.004)))
        fin = [(-hd + 0.050, 0.010), (-hd - 0.040, 0.004), (-hd - 0.047, 0.020), (-hd - 0.030, H + 0.010), (-hd - 0.022, H + 0.016), (-hd + 0.050, H + 0.006)]
        bevel(prism(f'Fin{sx}', fin, x0, x1, 'X', m['Alu'], root), 0.0025, 3)
        x = sx * (hw + 0.0008)
        for a, b in ((c['floor'] - 0.002, c['floor'] + 0.020), (H - 0.020, H - 0.002)):
            box('Side_Rail', min(x, x + sx * 0.002), max(x, x + sx * 0.002), -hd + 0.05, hd - 0.002, a, b, m['Alu'], root)
        for yy in (-hd + 0.12, hd - 0.10):
            bevel(box('Strap_Loop', sx * hw - 0.010, sx * hw + 0.010, yy - 0.016, yy + 0.016, H - 0.003, H + 0.014, m['Strap'], root), 0.002, 2)
    beams('Strap', [(-hw, -hd + 0.12, H + 0.012), (0, -hd + 0.16, H + 0.022), (hw, hd - 0.10, H + 0.012)], 0.026, 0.004, (0, 0, 1), m['Strap'], root, 0.0008)
    beams('Strap2', [(hw, -hd + 0.12, H + 0.010), (0, -hd + 0.22, H + 0.018), (-hw, hd - 0.10, H + 0.010)], 0.026, 0.004, (0, 0, 1), m['Strap'], root, 0.0008)
    box('Red_Tab', hw + 0.003, hw + 0.007, -hd - 0.036, -hd - 0.014, 0.115, 0.145, m['Red'], root)
    # the circuit, traced from the photo: u across, v up, both 0..1 of the glass
    P = lambda u, v: (-w + 2 * w * u, 0.026 + (H - 0.038) * v)       # noqa: E731
    lines = [[(0.02, 0.66), (0.15, 0.61), (0.30, 0.59), (0.36, 0.55)], [(0.12, 0.62), (0.12, 0.55), (0.24, 0.50), (0.24, 0.45), (0.34, 0.41)],
             [(0.24, 0.55), (0.40, 0.55), (0.40, 0.49), (0.30, 0.45), (0.30, 0.50), (0.24, 0.55)], [(0.45, 0.56), (0.58, 0.51), (0.58, 0.46), (0.45, 0.50), (0.45, 0.56)],
             [(0.58, 0.48), (0.72, 0.42), (0.72, 0.36), (0.62, 0.33)], [(0.36, 0.41), (0.50, 0.44), (0.62, 0.40), (0.62, 0.28), (0.50, 0.24), (0.50, 0.36), (0.36, 0.41)],
             [(0.02, 0.36), (0.16, 0.31), (0.16, 0.21), (0.30, 0.16), (0.30, 0.29), (0.44, 0.24)], [(0.30, 0.37), (0.22, 0.33), (0.22, 0.25), (0.40, 0.18), (0.40, 0.12)],
             [(0.72, 0.39), (0.86, 0.33), (0.98, 0.35)], [(0.62, 0.30), (0.80, 0.24), (0.80, 0.16), (0.92, 0.11), (0.92, 0.04)], [(0.50, 0.26), (0.68, 0.19), (0.68, 0.09), (0.80, 0.05)],
             [(0.40, 0.14), (0.56, 0.08), (0.56, 0.18)], [(0.86, 0.33), (0.86, 0.22), (0.97, 0.18)]]
    n = 0
    for ln in lines:
        for a, b in zip(ln, ln[1:]):
            pa, pb = P(*a), P(*b)
            parts = max(1, round(math.dist(pa, pb) / 0.03))
            for k in range(parts):
                q = [(pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t) for t in (k / parts, (k + 1) / parts)]
                v = min(cols - 1, max(0, int(((q[0][1] + q[1][1]) / 2 / H) / 0.68 * cols)))
                beam(f'Circuit{n}', (q[0][0], y - 0.0004, q[0][1]), (q[1][0], y - 0.0004, q[1][1]), 0.0014, 0.0010, (0, 1, 0), m[f'Line{v}'], root, 0, 0.0005)
                n += 1
    ex, ez = P(0.5, 0.80)
    for q in ([(-0.044, 0.004), (0.040, 0.034), (0.012, 0.010), (-0.020, -0.006)], [(-0.026, -0.012), (0.014, -0.002), (0.034, 0.018), (0.010, -0.026)], [(0.016, 0.004), (0.044, 0.026), (0.030, 0.002)]):
        prism('Eye', [(ex + a, ez + b) for a, b in q], y - 0.001, y + 0.0004, 'Y', m[f'Line{cols - 1}'], root)
    text('Front_Words', 'REPUBLIC OF GAMERS', 0.010, (0, y - 0.0006, 0.026 + H * 0.04), m['Line0'], root, rot=FACE['-Y'], max_w=w * 1.1, max_h=0.009)


def masterframe(c):
    """MasterFrame 360 Stage: a solid rounded canopy and base reach out in front of the glass,
    with side posts, so the front reads as a small stage under two lamps."""
    m, root, hw, hd, H, st = c['m'], c['root'], c['hw'], c['hd'], c['H'], c['stage']
    r = 0.030
    def slab(name, z0, z1, e=0.0, bev=0.005):
        n = 8
        a = [(-hw - e, -hd + st + 0.012)] + [(-hw - e + r - r * math.cos(k * HP / n), -hd - e + r - r * math.sin(k * HP / n)) for k in range(n + 1)]
        b = [(-x, y) for x, y in reversed(a)]
        return bevel(prism(name, a + b, z0, z1, 'Z', m['Body'], root), bev, 3)
    slab('Canopy', c['zg'] - 0.004, H - 0.014)
    slab('Canopy_Lid', H - 0.012, H, 0.0, 0.004)
    slab('Stage_Base', c['zf'] + 0.014, c['zp'] + 0.006)
    slab('Stage_Sole', c['zf'], c['zf'] + 0.012, 0.0, 0.004)
    yf = -hd + st
    # the display (or mirror) fills the whole width between the posts
    drop(root, 'Display')
    add_mats(m, {'Mirror': ('#3a3d43', 0.9, 0.12)})
    w, h, zc = 2 * hw - 0.084, c['zg'] - c['zp'] - 0.010, (c['zp'] + c['zg']) / 2
    box('Face_Panel', -w / 2, w / 2, yf - 0.006, yf - 0.002, zc - h / 2, zc + h / 2, m['Mirror'], root)
    if c['s'].get('screen') == 'front':
        g.screen(m, root, 'Display', (0, yf - 0.0066, zc), (1, 0, 0), (0, -1, 0), w - 0.010, h - 0.010, '10:09')
    for sx in (-1, 1):                               # posts beside the front glass, flared into the canopy
        x0, x1 = sorted((sx * hw, sx * (hw - 0.040)))
        bevel(box(f'Stage_Post{sx}', x0, x1, yf - 0.016, yf + 0.020, c['zp'], c['zg'], m['Body'], root), 0.004, 3)
        x = sx * (hw - 0.020)
        prism(f'Post_Flare{sx}', [(yf - 0.014, c['zg'] - 0.050), (yf - 0.060, c['zg']), (yf - 0.014, c['zg'])], x - 0.020, x + 0.020, 'X', m['Body'], root)


def u100r(c):
    """Vector U100R: a lit groove cut round the plinth's front, and the light line of the window
    closing down its rear edge."""
    m, root, hw, hd = c['m'], c['root'], c['hw'], c['hd']
    drop(root, 'Gap_Light')
    add_mats(m, {'Groove': ('#0f5c52' if not c['white'] else '#9fdcf2', 0.0, 0.5, 0.8)})
    r = 0.024
    path = [(-hw, hd * 0.12)] + g.corner_pts('round', -hw, -hd, r, -1) + g.corner_pts('round', hw, -hd, r, 1)
    zt = c['zp'] - 0.018
    g.ribbon('Groove', g.offset(path, -0.0006), 0.001, zt - 0.020, zt, m['Groove'], root)
    g.ribbon('Groove_Shade', g.offset(path, -0.0009), 0.001, zt - 0.006, zt + 0.0008, m['Hole'], root)
    lip = g.offset(path, -0.0045)
    for nm, a, b in (('Up', zt, c['zp'] - 0.002), ('Down', zt - 0.026, zt - 0.020)):
        bevel(g.ribbon(f'Groove_Lip_{nm}', lip, 0.0045, a, b, m['Body'], root), 0.0012, 2)
    box('Frame_Light_Rear', -hw - 0.0007, -hw + 0.0006, hd - 0.012, hd - 0.0103, c['zp'], c['zg'], m['Strip'], root)


def vixta(c):
    """MPG Vixta: the body stands on a slim grey frame, open under its front, with a slanted strut
    and a small vented block at the rear for the PSU."""
    m, root, hw, hd, H = c['m'], c['root'], c['hw'], c['hd'], c['H']
    white = c['white']
    add_mats(m, {'Frame': ('#d5d8dc' if white else '#74787f', 0.75, 0.36)})
    drop(root, 'Plinth', 'Skid', 'Floor', 'Bottom_Filter', 'Right_Panel', 'Right_Vent', 'Shroud_Pass')
    zp, z0 = c['zp'], 0.006
    yb = hd - 0.245                                  # the block's front end, at the top
    block = [(hd, z0), (hd, zp - 0.012), (yb, zp - 0.012), (yb + 0.040, z0)]
    prism('Block', block, -hw + 0.006, hw - 0.003, 'X', m['Body'], root)
    boolean(bpy.data.objects['Block'], [prism('cut', [(hd + 0.01, z0 + 0.004), (hd + 0.01, zp - 0.014), (yb + 0.006, zp - 0.014), (yb + 0.044, z0 + 0.004)], -hw + 0.008, hw - 0.005, 'X', None, root)])
    face = [(hd - 0.014, z0 + 0.014), (hd - 0.014, zp - 0.024), (yb + 0.016, zp - 0.024), (yb + 0.046, z0 + 0.014)]
    side_sheet('Block_Mesh', face[::-1], -hw + 0.0050, g.perf(m, 'fine', 'Trim'), root)
    x = -hw + 0.002
    ring = [(hd - 0.003, z0 + 0.004), (hd - 0.003, zp - 0.012), (yb + 0.004, zp - 0.012), (yb + 0.036, z0 + 0.004), (hd - 0.003, z0 + 0.004)]
    beams('Block_Frame', [(x, a, b) for a, b in ring], 0.008, 0.006, (1, 0, 0), m['Frame'], root, 0.002)
    # deck under the glass with the ports on its edge, and the sole plate
    n = 0.018
    for nm, a, b in (('Deck', zp - 0.012, zp), ('Sole', z0, z0 + 0.008)):
        out = [(-hw, hd), *g.corner_pts('round', -hw, -hd, n, -1), (hw, -hd), (hw, hd)]
        bevel(prism(f'Frame_{nm}', out, a, b, 'Z', m['Frame'], root), 0.0015, 2)
    prism('Deck_Inner', [(-hw + 0.004, hd - 0.004), (-hw + 0.004, -hd + 0.02), (hw - 0.004, -hd + 0.02), (hw - 0.004, hd - 0.004)], zp, zp + 0.0006, 'Z', m['Inner'], root)
    # the right side is one tall plate, its lower front corner reaching round as a strut
    bevel(box('Right_Plate', hw - 0.003, hw, -hd, hd, z0, H - 0.002, m['Frame'], root), 0.0008, 2)
    beam('Strut', (hw - 0.012, -hd + 0.010, zp - 0.010), (hw - 0.070, -hd + 0.010, z0 + 0.010), 0.016, 0.018, (0, 1, 0), m['Frame'], root, 0.003, 0)
    prism('Front_Cheek', [(hw - 0.016, z0), (hw, z0), (hw, H - 0.004), (hw - 0.016, H - 0.004)], -hd - 0.0008, -hd + 0.010, 'Y', m['Frame'], root)
    for yy in (hd - 0.05, -hd + 0.06):
        for xx in (-hw + 0.035, hw - 0.035):
            bevel(box('Foot', xx - 0.018, xx + 0.018, yy - 0.012, yy + 0.012, 0, z0 + 0.001, m['Rubber'], root), 0.001, 1)
    for o in [o for o in root.children_recursive if o.name.startswith('Front_IO') or (o.name.startswith('IO_') and o.parent.name.startswith('Front_IO'))]:
        bpy.data.objects.remove(o, do_unlink=True)
    f = g.frame_at('Front_IO', (-hw - 0.0005, -hd + 0.13, zp - 0.006), (0, -1, 0), (-1, 0, 0), root)
    for k in range(5):
        prism(f'IO_Slot{k}', rounded_rect(0.012 if k > 1 else 0.007, 0.0042, 0.001, k * 0.019, 0), 0, 0.0006, 'Z', m['Hole'], f)


def x50(c):
    """HYTE X50: a soft, pillow-like front, a body with big round corners, on loop feet."""
    m, root, hw, hd, H = c['m'], c['root'], c['hw'], c['hd'], c['H']
    drop(root, 'Front_', 'Skid', 'Emblem')
    z0 = c['zf'] - 0.004
    e = 0.004
    h, zc = H + 0.006 - z0, (H + 0.006 + z0) / 2
    o = prism('Pillow', rounded_rect(2 * (hw + e), h, 0.052, 0, zc, 12), -hd - 0.026, -hd + 0.046, 'Y', m['Body'], root)
    bevel(o, 0.022, 6)
    front_sheet('Pillow_Mesh', rounded_rect(2 * (hw - 0.020), h - 0.048, 0.034, 0, zc, 10), -hd - 0.0264, g.perf(m, 'fine', 'Body'), root)
    lo, hi = c['zf'], H
    keep = ('Pillow', 'Mount', 'Fit')
    round_off(root, [(sx * hw, z, sx, sz, 0.040) for sx in (-1, 1) for z, sz in ((lo, -1), (hi, 1))], 'Y', (-hd + 0.02, hd), m['Body'], 'Edge_Long', keep)
    round_off(root, [(hd, z, 1, sz, 0.024) for z, sz in ((lo, -1), (hi, 1))], 'X', (-hw + 0.036, hw - 0.036), m['Body'], 'Edge_Rear', keep)
    bot = c['zf']
    for y, d in ((-hd + 0.05, -1), (hd - 0.05, 1)):  # tube loops across the case
        a = hw * 0.78
        pipe('Loop_Foot', [(-a, y - d * 0.03, bot + 0.004), (-a, y, bot * 0.5), (-a, y + d * 0.018, 0.0055), (-a * 0.9, y + d * 0.022, 0.0050), (0, y + d * 0.022, 0.0050), (a * 0.9, y + d * 0.022, 0.0050),
                           (a, y + d * 0.018, 0.0055), (a, y, bot * 0.5), (a, y - d * 0.03, bot + 0.004)], 0.0050, m['Trim'], root)


def round_off(root, corners, axis, span, mat, name, skip=()):
    """Trim every part of the case to rounded edges running along `axis`, and close each edge
    with a curved shell. corners: (a, b, sa, sb, r), the sharp corner and which way it points."""
    bpy.context.view_layer.update()
    n = 6
    full = (lambda a, b, t: Vector((a, t, b))) if axis == 'Y' else (lambda a, b, t: Vector((t, a, b)))
    planes = []
    for a, b, sa, sb, r in corners:
        for k in range(1, n):
            t = HP * k / n
            no = full(sa * math.cos(t), sb * math.sin(t), 0)
            planes.append((full(a - sa * r, b - sb * r, 0) + no * r, no))
    for o in [o for o in root.children_recursive if o.type == 'MESH' and not o.name.startswith(tuple(skip))]:
        mw = o.matrix_world
        pts = [mw @ v.co for v in o.data.vertices]
        cut = [(co, no) for co, no in planes if any((p - co).dot(no) > 1e-5 for p in pts)]
        if not cut:
            continue
        if o.data.users > 1:
            o.data = o.data.copy()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        inv = mw.inverted()
        for co, no in cut:
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=inv @ co, plane_no=(mw.to_3x3().transposed() @ no).normalized(), clear_outer=True)
        bm.to_mesh(o.data)
        bm.free()
    for i, (a, b, sa, sb, r) in enumerate(corners):
        ca, cb = a - sa * r, b - sb * r
        arc = lambda rr: [(ca + sa * rr * math.cos(HP * k / 12), cb + sb * rr * math.sin(HP * k / 12)) for k in range(13)]     # noqa: E731,B023
        prism(f'{name}{i}', arc(r + 0.0012) + arc(r - 0.0025)[::-1], span[0], span[1], axis, mat, root)


BUILD = {'ex5': ex5}
KITS = {'hyperion': hyperion, 'warthog': warthog, 'gt501': gt501, 'helios': helios, 'masterframe': masterframe, 'u100r': u100r, 'vixta': vixta, 'x50': x50}
