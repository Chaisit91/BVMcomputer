"""Build one .glb per job for every PC-builder category but graphics cards (gen_gpu.py).

Run with Blender (generatePartModels.ts does this):
  blender -b --factory-startup --python gen_parts.py -- <jobs.json> [--preview]

A job is {"kind": "cpu" | "ram" | "ssd" | "psu" | "board" | "case" | "aio" | "air",
"id", "out", "preview", "materials" (the product's look, by name), "white", ...kind params}.

Each kind is built in the frame of the shop's hand-made model of its category (the same
root, piece names and Mount_* points), so the 3D build viewer (frontendweb
components/build/assembleBuild.ts) puts it together the same way:
  cpu    flat, top +Z, centred on the origin
  ram    sticks in XZ, gold fingers at z = 0; RAM_Stick_1 at y = 0, RAM_Stick_2 at y = 0.011
  ssd    flat, top +Z, gold fingers at x = +0.04, centred on y = 0.016
  psu    fan on top (+Z), AC socket at -Y, cables at +Y, from z = 0
  board  PCB in XZ, parts towards -Y, rear I/O at x = -0.139, top edge at z = 0.305; holds
         Mount_CPU, Mount_Cooler, Mount_Cooler_Screen, Mount_RAM, Mount_RAM_2, Mount_PCIe, Mount_M2
  case   floor centred on the origin, glass at -X, front -Y; holds Mount_Motherboard,
         Mount_PSU, Mount_Radiator
  aio    Pump, Screen and Radiator pieces with Tube_Pump_n / Tube_Rad_n anchors
  air    a tower whose base sits where an AIO pump's does (it goes on Mount_Cooler)
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from gen_common import (FACE, Mats, array, bevel, box, boolean, case_fan, cyl, empty, export, fan_blades,  # noqa: E402
                        AXIS_FRAMES, join, link, pipe, prism, render_preview, reset, rounded_rect, smooth, text, torus)

argv = sys.argv[sys.argv.index('--') + 1:]
jobs = json.load(open(argv[0], encoding='utf-8'))
PREVIEW = '--preview' in argv


def pick(job, black, white):
    return white if job.get('white') else black


# --------------------------------------------------------------------------- CPU
def build_cpu(job):
    socket = job.get('socket', 'AM5')
    amd = socket.startswith('AM')
    m = Mats({
        'CPU_Substrate_Teal': ('#1d5c52' if amd else '#1f4a33', 0.0, 0.45),
        'CPU_IHS_Nickel': ('#c9cdd2', 1.0, 0.28),
        'CPU_Gold': ('#d4a640', 1.0, 0.3),
        'CPU_Capacitor_Body': ('#6d6a5c', 0.0, 0.5),
        'CPU_Solder_Silver': ('#cfd3d6', 1.0, 0.3),
        'CPU_Print_DarkGray': ('#3d4045', 0.0, 0.6),
        'CPU_Socket_Ivory': ('#e8e2cf', 0.0, 0.6),
    }, job.get('materials'))
    root = empty('CPU_Root')
    if socket in ('LGA1700', 'LGA1851'):
        sx, sy = 0.0375, 0.045
    elif socket == 'LGA1200':
        sx, sy = 0.0375, 0.0375
    else:
        sx, sy = 0.040, 0.040
    sub = prism('Substrate', rounded_rect(sx, sy, 0.0008), 0.0, 0.0011, 'Z', m['CPU_Substrate_Teal'], root)
    bevel(sub, 0.0002, 1)
    # gold triangle at pin 1
    prism('Pin1_Triangle', [(-sx / 2 + 0.0008, sy / 2 - 0.0008), (-sx / 2 + 0.0035, sy / 2 - 0.0008), (-sx / 2 + 0.0008, sy / 2 - 0.0035)],
          0.0011, 0.00115, 'Z', m['CPU_Gold'], root)
    if socket == 'AM4':
        # PGA: a field of pins underneath
        pin = box('PGA_Pins', -0.0175, -0.0172, -0.0175, -0.0172, -0.0016, 0.0, m['CPU_Gold'], root)
        array(pin, 28, (0.00127, 0, 0))
        m2 = pin.modifiers.new('rows', 'ARRAY')
        m2.use_relative_offset = False
        m2.use_constant_offset = True
        m2.constant_offset_displace = (0, 0.00127, 0)
        m2.count = 28
    else:
        # LGA: a grid of gold pads underneath
        pad = box('LGA_Contact_Pads', -sx / 2 + 0.002, -sx / 2 + 0.0026, -sy / 2 + 0.002, -sy / 2 + 0.0026, -0.00005, 0.0, m['CPU_Gold'], root)
        nx, ny = int((sx - 0.004) / 0.0011), int((sy - 0.004) / 0.0011)
        array(pad, nx, (0.0011, 0, 0))
        r = pad.modifiers.new('rows', 'ARRAY')
        r.use_relative_offset = False
        r.use_constant_offset = True
        r.constant_offset_displace = (0, 0.0011, 0)
        r.count = ny
    # heat spreader
    top = 0.0046
    if socket == 'AM5':
        ihs = prism('IHS_HeatSpreader', rounded_rect(0.0375, 0.0375, 0.002), 0.0011, top, 'Z', m['CPU_IHS_Nickel'], root)
        cuts = []
        for sxn in (-1, 1):
            for yy in (-0.0115, 0.0, 0.0115):
                cuts.append(box('cut', sxn * 0.0187 - 0.0035, sxn * 0.0187 + 0.0035, yy - 0.0032, yy + 0.0032, 0.0005, 0.006, None, root))
        boolean(ihs, cuts)
        caps = []
        for sxn in (-1, 1):
            for yy in (-0.0115, 0.0, 0.0115):
                for k in range(3):
                    cx = sxn * (0.0172 - 0.0002)
                    cy = yy - 0.002 + k * 0.002
                    caps.append(box('cap', cx - 0.0006, cx + 0.0006, cy - 0.0004, cy + 0.0004, 0.0011, 0.0017, None, root))
        join(caps, 'Capacitors_Body').data.materials.append(m['CPU_Capacitor_Body'])
    elif socket == 'AM4':
        ihs = prism('IHS_HeatSpreader', rounded_rect(0.0345, 0.0345, 0.0025), 0.0011, top, 'Z', m['CPU_IHS_Nickel'], root)
    else:
        w, h = sx - 0.006, sy - 0.0075
        base = prism('IHS_Flange', rounded_rect(sx - 0.0035, sy - 0.004, 0.0015), 0.0011, 0.0018, 'Z', m['CPU_IHS_Nickel'], root)
        notches = [box('cut', sxn * (sx / 2 - 0.0018) - 0.0022, sxn * (sx / 2 - 0.0018) + 0.0022, yy - 0.0016, yy + 0.0016, 0.0, 0.003, None, root)
                   for sxn in (-1, 1) for yy in (-sy * 0.22, sy * 0.22)]
        boolean(base, notches)
        ihs = prism('IHS_HeatSpreader', rounded_rect(w, h, 0.0018), 0.0018, top, 'Z', m['CPU_IHS_Nickel'], root)
        caps = []
        for k in range(10):
            cx = -sx / 2 + 0.006 + k * (sx - 0.012) / 9
            caps.append(box('cap', cx - 0.0005, cx + 0.0005, -sy / 2 + 0.0006, -sy / 2 + 0.0016, 0.0011, 0.0016, None, root))
        join(caps, 'Capacitors_Body').data.materials.append(m['CPU_Capacitor_Body'])
    bevel(ihs, 0.0004, 2)
    # printing on the lid
    lines = [l for l in (job.get('brand_line'), job.get('line1'), job.get('line2')) if l]
    for i, line in enumerate(lines):
        size = 0.0034 if i == 0 else 0.0026
        text(f'Print_Text{i}', line, size, (0, 0.009 - i * 0.0048, top + 0.00002), m['CPU_Print_DarkGray'], root,
             max_w=0.028, max_h=0.004, extrude=0.00002)
    box('Print_2D_Code', -0.012, -0.0065, -0.012, -0.0065, top, top + 0.00003, m['CPU_Print_DarkGray'], root)
    for k in range(6):
        box(f'Print_Serial{k}', -0.004 + k * 0.0016, -0.004 + k * 0.0016 + 0.0009, -0.0115, -0.007, top, top + 0.00003, m['CPU_Print_DarkGray'], root)
    return {'view': (0.7, -1.0, 1.3)}


# --------------------------------------------------------------------------- RAM
def build_ram(job):
    white = job.get('white')
    rgb = job.get('rgb')
    m = Mats({
        'RAM_PCB': ('#1b4d2e', 0.0, 0.5),
        'RAM_Gold': ('#d4a640', 1.0, 0.3),
        'RAM_Chip': ('#1a1a1a', 0.0, 0.5),
        'RAM_Spreader_DarkGray': (pick(job, '#2b2d31', '#e8e9eb'), 0.6, 0.4),
        'RAM_Black': (pick(job, '#121212', '#d9dadc'), 0.2, 0.5),
        'RAM_RGB_LightBar': ('#f2f4ff', 0.0, 0.3, 1.2) if rgb else (pick(job, '#18181a', '#f0f0f0'), 0.3, 0.4),
        'RAM_White_Print': (pick(job, '#e6e6e6', '#2a2a2a'), 0.0, 0.5),
        'RAM_Label_GlossBlack': (pick(job, '#0e0e10', '#c8c9cc'), 0.4, 0.2),
    }, job.get('materials'))
    root = empty('RAM_Root')
    H = job.get('height', 0.044)
    ddr5 = job.get('ddr', 5) == 5
    L = 0.13335
    sticks = []
    for s in range(job.get('sticks', 2)):
        holder = empty(f'RAM_Stick_{s + 1}', (0, 0.011 * s, 0), parent=root)
        parts = []
        pcb = box(f'S{s}_PCB', -L / 2, L / 2, -0.0006, 0.0006, 0.0, 0.0312, m['RAM_PCB'], holder)
        notch_x = -0.0033 if ddr5 else 0.0068
        cuts = [box('cut', notch_x - 0.0006, notch_x + 0.0006, -0.002, 0.002, -0.001, 0.0042, None, holder)]
        for sx in (-1, 1):
            cuts.append(box('cut', sx * L / 2 - 0.0016, sx * L / 2 + 0.0016, -0.002, 0.002, 0.0168, 0.0205, None, holder))
        boolean(pcb, cuts)
        for side, (ya, yb) in (('F', (-0.00065, -0.0006)), ('B', (0.0006, 0.00065))):
            fingers = []
            x = -L / 2 + 0.0035
            while x < L / 2 - 0.0035:
                if abs(x - notch_x) > 0.0011:
                    fingers.append(box('f', x, x + 0.0006, ya, yb, 0.0002, 0.0032, None, holder))
                x += 0.00085
            f = join(fingers, f'S{s}_Gold_{side}')
            f.data.materials.append(m['RAM_Gold'])
        # chips showing under the spreader edge
        spreader = job.get('spreader', 'angular')
        bare = spreader == 'none'
        chips = []
        for sgn in ((-1, 1) if bare else (-1,)):
            for k in range(8):
                x0 = -L / 2 + 0.008 + k * 0.0155 + (0.003 if k >= 4 else 0)
                ya, yb = (-0.0016, -0.0006) if sgn < 0 else (0.0006, 0.0016)
                chips.append(box('c', x0, x0 + 0.011, ya, yb, 0.0058 if not bare else 0.009, 0.0072 if not bare else 0.0215, None, holder))
        join(chips, f'S{s}_Chips').data.materials.append(m['RAM_Chip'])
        # DDR5 power chip (PMIC) and SPD hub in the middle, and a row of tiny SMD parts
        if ddr5:
            box(f'S{s}_PMIC', -0.0035, 0.0035, -0.0014, -0.0006, 0.0225 if bare else 0.0045, 0.0285 if bare else 0.0058, m['RAM_Chip'], holder)
        smd = [box('s', -L / 2 + 0.006 + k * 0.0042, -L / 2 + 0.007 + k * 0.0042, -0.0009, -0.0006, 0.0042, 0.0048, None, holder) for k in range(30)]
        join(smd, f'S{s}_SMD').data.materials.append(m['RAM_Chip'])
        if bare:
            label_ = box(f'S{s}_Sticker', -0.03, 0.03, 0.00165, 0.0019, 0.022, 0.029, m['RAM_White_Print'], holder)
            if job.get('brand'):
                text(f'S{s}_Brand_B', job['brand'], 0.004, (0.0, 0.002, 0.0255), m['RAM_Label_GlossBlack'], holder, rot=FACE['+Y'],
                     max_w=0.05, max_h=0.005)
            sticks.append(holder)
            continue
        # heat spreaders, an angular profile on both faces
        top = H - (0.0075 if rgb else 0.0)
        if spreader == 'flat':
            prof = rounded_rect(L - 0.001, top - 0.0062, 0.0015, 0.0, (top + 0.0062) / 2)
        else:
            prof = [(-L / 2 + 0.0005, 0.0062), (L / 2 - 0.0005, 0.0062), (L / 2 - 0.0005, top - 0.006), (L / 2 - 0.007, top),
                    (0.018, top), (0.013, top - 0.003), (-0.013, top - 0.003), (-0.018, top), (-L / 2 + 0.007, top), (-L / 2 + 0.0005, top - 0.006)]
        for side, (ya, yb) in (('F', (-0.0026, -0.0007)), ('B', (0.0007, 0.0026))):
            sp = prism(f'S{s}_Spreader_{side}', prof, ya, yb, 'Y', m['RAM_Spreader_DarkGray'], holder)
            sgn = -1 if side == 'F' else 1
            grooves = [box('g', -L / 2 + 0.004, -0.022, ya - 0.001 if sgn < 0 else yb - 0.0004, ya + 0.0004 if sgn < 0 else yb + 0.001,
                           0.0105 + k * 0.0042, 0.0118 + k * 0.0042, None, holder) for k in range(max(1, int((top - 0.02) / 0.0042)))]
            boolean(sp, grooves)
            bevel(sp, 0.0004, 1)
            face_y = ya if sgn < 0 else yb
            # accent plate with the brand and series
            plate = [(-0.02, 0.012), (0.058, 0.012), (0.062, top - 0.0085), (-0.016, top - 0.0085)]
            prism(f'S{s}_Accent_{side}', plate, face_y + sgn * 0.0, face_y + sgn * 0.00035, 'Y', m['RAM_Label_GlossBlack'], holder)
            rot = FACE['-Y'] if sgn < 0 else FACE['+Y']
            if job.get('brand'):
                text(f'S{s}_Brand_{side}', job['brand'], 0.006, (0.021, face_y + sgn * 0.00045, (0.012 + top - 0.0085) / 2 + 0.002),
                     m['RAM_White_Print'], holder, rot=rot, max_w=0.07, max_h=min(0.007, (top - 0.022) * 0.6))
            if job.get('series'):
                text(f'S{s}_Series_{side}', job['series'], 0.0028, (0.021, face_y + sgn * 0.00045, 0.0145),
                     m['RAM_White_Print'], holder, rot=rot, max_w=0.07, max_h=0.003)
            if job.get('spec'):
                text(f'S{s}_Spec_{side}', job['spec'], 0.0022, (-0.042, face_y + sgn * 0.00045, 0.011),
                     m['RAM_White_Print'], holder, rot=rot, max_w=0.035, max_h=0.0026)
        # top: light bar or a closed top
        if rgb:
            bar = box(f'S{s}_LightBar', -L / 2 + 0.006, L / 2 - 0.006, -0.0024, 0.0024, top - 0.001, H - 0.0012, m['RAM_RGB_LightBar'], holder)
            bevel(bar, 0.0008, 2)
            # the diffuser's segments: thin dark ribs across the light bar
            ribs = [box('r', x, x + 0.0005, -0.0025, 0.0025, top - 0.0005, H - 0.0013, None, holder)
                    for x in [(-L / 2 + 0.012 + k * 0.0095) for k in range(12)]]
            join(ribs, f'S{s}_LightBar_Ribs').data.materials.append(m['RAM_Black'])
            box(f'S{s}_LightBar_Cap', -L / 2 + 0.004, L / 2 - 0.004, -0.0027, 0.0027, H - 0.0014, H, m['RAM_Black'], holder)
            box(f'S{s}_LightBar_Ends', -L / 2 + 0.003, -L / 2 + 0.007, -0.0027, 0.0027, top - 0.001, H, m['RAM_Black'], holder)
            box(f'S{s}_LightBar_Ends2', L / 2 - 0.007, L / 2 - 0.003, -0.0027, 0.0027, top - 0.001, H, m['RAM_Black'], holder)
        elif spreader == 'tall_fins':
            fin = box(f'S{s}_TopFins', -L / 2 + 0.008, -L / 2 + 0.0095, -0.0026, 0.0026, top - 0.002, top + 0.006, m['RAM_Spreader_DarkGray'], holder)
            array(fin, int((L - 0.016) / 0.0042), (0.0042, 0, 0))
        else:
            cap = box(f'S{s}_TopFin', -L / 2 + 0.008, L / 2 - 0.008, -0.0026, 0.0026, top - 0.002, top, m['RAM_Black'], holder)
            bevel(cap, 0.0005, 1)
        sticks.append(holder)
    return {'view': (0.4, -1.2, 0.8)}


# --------------------------------------------------------------------------- SSD
def build_ssd(job):
    m = Mats({
        'SSD_PCB_Black': ('#121417', 0.0, 0.5),
        'SSD_Gold': ('#d4a640', 1.0, 0.3),
        'SSD_Chip': ('#1b1c1f', 0.0, 0.45),
        'SSD_Label_Black': ('#0f1012', 0.2, 0.35),
        'SSD_White': ('#e8e8e8', 0.0, 0.5),
        'SSD_Solder': ('#c9ccd0', 1.0, 0.35),
        'SSD_Streak_Blue': ('#3d7bf2', 0.0, 0.4),
        'SSD_Heatsink': ('#2d3036', 0.85, 0.35),
    }, job.get('materials'))
    root = empty('SSD_Root')
    front = empty('SSD_Front', (0, 0.016, 0), parent=root)
    if job.get('hdd'):
        return build_hdd(job, m, root)
    L = job.get('length', 0.08)
    x0, x1 = 0.04 - L, 0.04
    pcb = box('PCB', x0, x1, 0.005, 0.027, 0.0, 0.0008, m['SSD_PCB_Black'], root)
    cuts = [box('cut', 0.0362, 0.042, 0.0088, 0.0100, -0.001, 0.002, None, root),
            cyl('cut', (x0, 0.016, 0.0004), 0.0018, 0.004, 'Z', None, root, verts=24)]
    boolean(pcb, cuts)
    for side, (za, zb) in (('Top', (0.0008, 0.00085)), ('Bottom', (-0.00005, 0.0))):
        fingers = []
        y = 0.0062
        while y < 0.0258:
            if not (0.0086 < y < 0.0102):
                fingers.append(box('f', 0.0365, 0.0398, y, y + 0.00035, za, zb, None, root))
            y += 0.0005
        join(fingers, f'Gold_Fingers_{side}').data.materials.append(m['SSD_Gold'])
    torus('Screw_Ring_Top', (x0, 0.016, 0.0008), 0.0024, 0.0004, 'Z', m['SSD_Gold'], root, segs=24)
    # parts: controller, NAND, DRAM, small passives
    box('Controller', x1 - 0.016, x1 - 0.0065, 0.0115, 0.0205, 0.0008, 0.0019, m['SSD_Chip'], root)
    nand = 2 if L >= 0.07 else 1
    for k in range(nand):
        nx = x1 - 0.019 - (k + 1) * 0.0155
        if nx > x0 + 0.004:
            box(f'NAND{k}', nx, nx + 0.0135, 0.0075, 0.0245, 0.0008, 0.0020, m['SSD_Chip'], root)
    if L >= 0.07:
        box('DRAM', x1 - 0.026, x1 - 0.019, 0.0145, 0.0215, 0.0008, 0.0016, m['SSD_Chip'], root)
    smd = []
    for k in range(14):
        sx = x0 + 0.004 + (k % 7) * 0.0022
        sy = 0.008 + (k // 7) * 0.0125
        smd.append(box('s', sx, sx + 0.001, sy, sy + 0.0005, 0.0008, 0.00125, None, root))
    join(smd, 'SMD_Bodies').data.materials.append(m['SSD_Chip'])
    if job.get('heatsink'):
        hs = box('Heatsink', x0 + 0.0035, x1 - 0.0045, 0.0055, 0.0265, 0.0008, 0.0095, m['SSD_Heatsink'], root)
        fins = [box('g', x0 + 0.006, x1 - 0.007, 0.0075 + k * 0.0026, 0.0075 + k * 0.0026 + 0.0012, 0.0055, 0.012, None, root) for k in range(7)]
        boolean(hs, fins)
        bevel(hs, 0.0006, 2)
        if job.get('brand'):
            text('Heatsink_Brand', job['brand'], 0.004, ((x0 + x1) / 2, 0.016, 0.0096), m['SSD_White'], root,
                 rot=(0, 0, 0), max_w=L * 0.5, max_h=0.0035, extrude=0.00004)
    else:
        lab = box('Top_Label', x0 + 0.004, x1 - 0.0045, 0.0058, 0.0262, 0.0020, 0.00215, m['SSD_Label_Black'], root)
        box('Streak_Blue', x0 + 0.004, x1 - 0.0045, 0.0058, 0.0072, 0.00215, 0.00222, m['SSD_Streak_Blue'], root)
        if job.get('brand'):
            text('Front_Text', job['brand'], 0.0042, ((x0 + x1) / 2 - 0.004, 0.0185, 0.00222), m['SSD_White'], root,
                 max_w=L * 0.45, max_h=0.004, extrude=0.00003)
        if job.get('line'):
            text('Front_Line', job['line'], 0.0024, ((x0 + x1) / 2 - 0.004, 0.0118, 0.00222), m['SSD_White'], root,
                 max_w=L * 0.55, max_h=0.0028, extrude=0.00003)
    box('Back_Label_White', x0 + 0.005, x1 - 0.006, 0.007, 0.025, -0.00012, -0.00002, m['SSD_White'], root)
    return {'view': (0.6, -1.1, 1.4)}


def build_hdd(job, m, root):
    """A 3.5" hard disk. It goes on the M.2 mount, so it is built below the SSD plane
    (behind the motherboard, where drive cages are) instead of standing out of the board."""
    L, Wd, T = 0.147, 0.1016, 0.0261
    x0, x1 = 0.04 - L, 0.04
    y0, y1 = 0.016 - Wd / 2, 0.016 + Wd / 2
    z1 = -0.004
    z0 = z1 - T
    body = box('HDD_Body', x0, x1, y0, y1, z0, z1 - 0.003, m['SSD_Heatsink'], root)
    bevel(body, 0.0015, 2)
    lid = box('HDD_Lid', x0 + 0.001, x1 - 0.001, y0 + 0.001, y1 - 0.001, z1 - 0.003, z1, m['SSD_Solder'], root)
    bevel(lid, 0.002, 2)
    box('HDD_Label', x0 + 0.012, x1 - 0.012, y0 + 0.008, y1 - 0.008, z1, z1 + 0.0001, m['SSD_White'], root)
    if job.get('brand'):
        text('HDD_Brand', job['brand'], 0.012, ((x0 + x1) / 2, 0.016 + 0.015, z1 + 0.00012), m['SSD_Label_Black'], root,
             max_w=0.1, max_h=0.016, extrude=0.00003)
    if job.get('line'):
        text('HDD_Line', job['line'], 0.006, ((x0 + x1) / 2, 0.016 - 0.012, z1 + 0.00012), m['SSD_Label_Black'], root,
             max_w=0.11, max_h=0.008, extrude=0.00003)
    box('HDD_PCB', x0 + 0.01, x1 - 0.02, y0 + 0.004, y1 - 0.004, z0 - 0.0012, z0, m['SSD_PCB_Black'], root)
    box('HDD_SATA', x1 - 0.0005, x1 + 0.0015, 0.016 - 0.02, 0.016 + 0.02, z0 + 0.002, z0 + 0.008, m['SSD_Chip'], root)
    return {'view': (0.6, -1.1, -1.0)}


# --------------------------------------------------------------------------- PSU
BADGE = {'white': '#e9e9e9', 'bronze': '#b0723a', 'silver': '#b8bcc2', 'gold': '#d4a640', 'platinum': '#8d9399', 'titanium': '#5f6469'}


def build_psu(job):
    white = job.get('white')
    m = Mats({
        'PSU_Black_Powdercoat': (pick(job, '#1b1c1e', '#e9eaec'), 0.3, 0.6),
        'PSU_Fan_Black': (pick(job, '#141414', '#f1f1f1'), 0.0, 0.5),
        'PSU_Fan_Hub_Gray': ('#3a3c40', 0.2, 0.4),
        'PSU_Grille_Black': (pick(job, '#161617', '#dcdcde'), 0.6, 0.4),
        'PSU_Hole_Black': ('#050505', 0.0, 0.8),
        'PSU_Label_Black': ('#101112', 0.0, 0.5),
        'PSU_Plastic_Black': ('#121212', 0.0, 0.55),
        'PSU_Screw_Black': ('#222', 0.7, 0.4),
        'PSU_Silver': ('#c4c7cc', 1.0, 0.3),
        'PSU_White_Print': (pick(job, '#e8e8e8', '#2b2b2b'), 0.0, 0.5),
        'PSU_Accent_Gray': ('#585b61', 0.4, 0.4),
        'PSU_Gloss_Black': ('#0b0b0b', 0.2, 0.15),
        'PSU_Badge': (BADGE.get(job.get('rating', 'bronze'), '#b0723a'), 0.9, 0.3),
    }, job.get('materials'))
    root = empty('PSU_Root')
    W, D, H = job.get('w', 0.15), job.get('d', 0.14), job.get('h', 0.086)
    fan = job.get('fan', 0.12)
    body = box('PSU_Body', -W / 2, W / 2, -D / 2, D / 2, 0.0, H, m['PSU_Black_Powdercoat'], root)
    r_open = min(fan * 0.47, W * 0.45, D * 0.45)
    cuts = [cyl('cut', (0, 0, H), r_open, 0.012, 'Z', None, root, verts=64)]
    # honeycomb on the back (-Y), keeping the AC socket area closed
    hx0 = -W / 2 + 0.05
    rows = int((H - 0.012) / 0.0062)
    for r in range(rows):
        z = 0.007 + r * 0.0062
        x = hx0 + (0.0036 if r % 2 else 0.0)
        while x < W / 2 - 0.008:
            cuts.append(cyl('cut', (x, -D / 2, z), 0.0026, 0.006, 'Y', None, root, verts=6))
            x += 0.0072
    boolean(body, cuts)
    bevel(body, 0.0015, 2, angle=60)
    # fan under the grille
    zf = H - 0.012
    fan_blades('Fan_Blades', (0, 0, zf), AXIS_FRAMES['Z'], r_open * 0.33, r_open * 0.95, 9, m['PSU_Fan_Black'], root)
    hub = cyl('Fan_Hub', (0, 0, zf), r_open * 0.33, 0.009, 'Z', m['PSU_Fan_Black'], root, verts=36)
    bevel(hub, 0.0012)
    cyl('Fan_Hub_Sticker', (0, 0, zf + 0.0046), r_open * 0.26, 0.0004, 'Z', m['PSU_Fan_Hub_Gray'], root, verts=36)
    if job.get('brand'):
        text('Fan_Hub_Text', job['brand'], 0.004, (0, 0, zf + 0.0049), m['PSU_White_Print'], root, max_w=r_open * 0.42, max_h=0.005,
             extrude=0.00005)
    tub = cyl('Fan_Shroud', (0, 0, H - 0.008), r_open, 0.016, 'Z', m['PSU_Hole_Black'], root, verts=64, fill=False)
    # grille: rings and spokes
    for k, rr in enumerate((0.25, 0.45, 0.65, 0.85, 1.0)):
        torus(f'Grille_Ring{k}', (0, 0, H + 0.0012), r_open * rr, 0.0011 if rr < 1 else 0.0018, 'Z', m['PSU_Grille_Black'], root, segs=64)
    for k in range(4):
        a = math.radians(45 + k * 90)
        pipe(f'Grille_Spoke{k}', [(0, 0, H + 0.0012), (math.cos(a) * r_open * 0.5, math.sin(a) * r_open * 0.5, H + 0.0012),
                                  (math.cos(a) * r_open, math.sin(a) * r_open, H + 0.0012)], 0.0011, m['PSU_Grille_Black'], root)
    for k, (sx, sy) in enumerate(((1, 1), (1, -1), (-1, 1), (-1, -1))):
        cyl(f'Screw{k}', (sx * (W / 2 - 0.006), sy * (D / 2 - 0.006), H + 0.0004), 0.0025, 0.0012, 'Z', m['PSU_Screw_Black'], root, verts=16)
    # AC socket and switch on the back
    ac_x = -W / 2 + 0.026
    hsg = box('AC_Socket_Housing', ac_x - 0.016, ac_x + 0.016, -D / 2 - 0.002, -D / 2 + 0.002, H / 2 - 0.012, H / 2 + 0.012, m['PSU_Plastic_Black'], root)
    bevel(hsg, 0.001, 1)
    prism('AC_Socket_Recess', [(ac_x - 0.012, H / 2 - 0.008), (ac_x + 0.012, H / 2 - 0.008), (ac_x + 0.012, H / 2 + 0.004),
                               (ac_x + 0.009, H / 2 + 0.008), (ac_x - 0.009, H / 2 + 0.008), (ac_x - 0.012, H / 2 + 0.004)],
          -D / 2 - 0.0021, -D / 2 - 0.0019, 'Y', m['PSU_Hole_Black'], root)
    for k, (px, pz) in enumerate(((ac_x - 0.0065, H / 2), (ac_x + 0.0065, H / 2), (ac_x, H / 2 + 0.004))):
        box(f'AC_Pin{k}', px - 0.0012, px + 0.0012, -D / 2 - 0.0035, -D / 2 - 0.002, pz - 0.0022, pz + 0.0022, m['PSU_Silver'], root)
    sw_x = ac_x + 0.024
    box('Switch_Frame', sw_x - 0.0065, sw_x + 0.0065, -D / 2 - 0.0018, -D / 2 + 0.001, H / 2 - 0.0105, H / 2 + 0.0105, m['PSU_Plastic_Black'], root)
    rk = box('Switch_Rocker', sw_x - 0.0048, sw_x + 0.0048, -D / 2 - 0.0042, -D / 2 - 0.0016, H / 2 - 0.0088, H / 2 + 0.0088, m['PSU_Gloss_Black'], root)
    rk.rotation_euler = (math.radians(8), 0, 0)
    # cables side (+Y): a modular panel or a cable bundle
    mod = job.get('modular', 'non')
    if mod in ('full', 'semi'):
        panel = box('Modular_Panel', -W / 2 + 0.006, W / 2 - 0.006, D / 2 - 0.0005, D / 2 + 0.0012, 0.006, H - 0.006, m['PSU_Plastic_Black'], root)
        sockets = []
        # 24-pin, CPU/PCIe 8-pins, SATA rows
        layout = [(-W / 2 + 0.012, 0.012, 0.044, 0.010)] if mod == 'full' else []
        for k in range(4):
            layout.append((-W / 2 + 0.062 + k * 0.021, 0.014, 0.017, 0.0095))
        for k in range(3):
            layout.append((-W / 2 + 0.062 + k * 0.021, 0.045, 0.017, 0.0095))
        for k in range(3):
            layout.append((-W / 2 + 0.062 + k * 0.025, 0.066, 0.02, 0.0065))
        for k, (sx, sz, w, h) in enumerate(layout):
            if sx + w > W / 2 - 0.008 or sz + h > H - 0.008:
                continue
            sockets.append(box('s', sx, sx + w, D / 2 + 0.0008, D / 2 + 0.0016, sz, sz + h, None, root))
        join(sockets, 'Modular_Sockets').data.materials.append(m['PSU_Hole_Black'])
        text('Modular_Text', 'MODULAR', 0.004, (W / 2 - 0.03, D / 2 + 0.0016, H - 0.012), m['PSU_White_Print'], root,
             rot=FACE['+Y'], max_w=0.04, max_h=0.005, extrude=0.00005)
        if mod == 'semi':
            cyl('Cable_Grommet', (-W / 2 + 0.032, D / 2 + 0.001, H / 2), 0.012, 0.004, 'Y', m['PSU_Plastic_Black'], root, verts=32)
            for k in range(5):
                a = k * 1.2
                pipe(f'Cable{k}', [(-W / 2 + 0.032 + math.cos(a) * 0.005, D / 2, H / 2 + math.sin(a) * 0.005),
                                   (-W / 2 + 0.032 + math.cos(a) * 0.006, D / 2 + 0.04, H / 2 + math.sin(a) * 0.006)], 0.0032,
                     m['PSU_Plastic_Black'], root)
    else:
        cyl('Cable_Grommet', (W / 2 - 0.04, D / 2 + 0.001, H / 2), 0.014, 0.004, 'Y', m['PSU_Plastic_Black'], root, verts=32)
        for k in range(7):
            a = k * 0.9
            pipe(f'Cable{k}', [(W / 2 - 0.04 + math.cos(a) * 0.006, D / 2, H / 2 + math.sin(a) * 0.006),
                               (W / 2 - 0.04 + math.cos(a) * 0.007, D / 2 + 0.05, H / 2 + math.sin(a) * 0.007)], 0.0032,
                 m['PSU_Plastic_Black'], root)
    # side and bottom prints: brand, wattage, 80 PLUS badge
    for sx, face in ((1, '+X'), (-1, '-X')):
        x = sx * (W / 2 + 0.0003)
        prism(f'Side_Accent_{face[0]}', [(-D / 2 + 0.008, 0.008), (D / 2 - 0.03, 0.008), (D / 2 - 0.008, 0.03), (D / 2 - 0.008, H - 0.008),
                                         (-D / 2 + 0.008, H - 0.008)], x - sx * 0.0001, x + sx * 0.0002, 'X', m['PSU_Accent_Gray'], root)
        if job.get('watts'):
            text(f'Side_Watts_{face[0]}', job['watts'], 0.018, (x + sx * 0.0004, 0.012 * sx, H * 0.55), m['PSU_White_Print'], root,
                 rot=FACE[face], max_w=D * 0.55, max_h=H * 0.32, extrude=0.0002)
        if job.get('brand'):
            text(f'Side_Brand_{face[0]}', job['brand'], 0.008, (x + sx * 0.0004, 0.012 * sx, H * 0.24), m['PSU_White_Print'], root,
                 rot=FACE[face], max_w=D * 0.5, max_h=H * 0.12, extrude=0.0002)
        cyl(f'Badge_{face[0]}', (x + sx * 0.0003, -sx * (D / 2 - 0.028), H * 0.5), 0.011, 0.0006, 'X', m['PSU_Badge'], root, verts=6)
    box('Bottom_Label', -W / 2 + 0.01, W / 2 - 0.01, -D / 2 + 0.01, D / 2 - 0.012, -0.0002, 0.0, m['PSU_Label_Black'], root)
    if job.get('watts'):
        text('Bottom_Text', f"{job.get('brand', '')} {job['watts']}".strip(), 0.008, (0, 0.0, -0.00025), m['PSU_White_Print'], root,
             rot=FACE['-Z'], max_w=W * 0.7, max_h=0.012, extrude=0.00003)
    return {'view': (0.9, -1.2, 1.0)}


# --------------------------------------------------------------------------- motherboard
P = Vector((0.2555, 0.0, 0.064))     # cooler pump/tower axis (x, z) in its file; its base faces +Y at y = 0.022
X0, ZT = -0.139, 0.305
CPU_C = (-0.0003, 0.211)
PCIE_SLOT_Z = 0.1278          # board z of the first x16 slot's centre line (Mount_PCIe z + 0.0233)
M2_Z = 0.137                  # Mount_M2 z: the SSD then covers z 0.142 .. 0.164


def build_board(job):
    white = job.get('white')
    m = Mats({
        'MB_PCB_MatteBlack': (pick(job, '#15171a', '#e9eaec'), 0.0, 0.7),
        'MB_Satin_Black': (pick(job, '#1d1f23', '#f2f2f2'), 0.5, 0.45),
        'MB_Glossy_Black': (pick(job, '#0c0d0f', '#e2e3e6'), 0.3, 0.2),
        'MB_Dark_Gray': (pick(job, '#34373c', '#cfd2d6'), 0.2, 0.5),
        'MB_Deep_Black': ('#08090a', 0.0, 0.8),
        'MB_Silver': ('#bfc3c8', 1.0, 0.28),
        'MB_Gold': ('#cfa24a', 1.0, 0.3),
        'MB_White_Plastic': ('#e6e6e2', 0.0, 0.5),
        'MB_IO_Panel': (pick(job, '#1a1b1e', '#d9dadd'), 0.6, 0.4),
        'MB_Panel_Light': (pick(job, '#e8e8e8', '#2b2b2b'), 0.0, 0.5),
        'MB_Red_Plastic': ('#2c63d6', 0.0, 0.5),
        'MB_Gold_Glow': ('#ffd27a', 0.0, 0.4, 0.8),
        'MB_Socket_Ivory': ('#e7e0cb', 0.0, 0.6),
        'MB_RGB': ('#c9d8ff', 0.0, 0.3, 2.0),
        'MB_Accent': ({'silver': '#c3c6cb', 'gold': '#cfa24a', 'red': '#c8102e', 'blue': '#2b62d9', 'white': '#f2f2f2',
                       'rgb_pattern': '#9fb7ff'}.get(job.get('accent', 'none'), pick(job, '#3a3d42', '#c9ccd1')),
                      0.8 if job.get('accent') in ('silver', 'gold') else 0.1, 0.35, 1.2 if job.get('accent') == 'rgb_pattern' else 0.0),
        'MB_Choke': ('#2e3034', 0.3, 0.6),
        'MB_Pin_Gold': ('#d4af37', 1.0, 0.3),
        'MB_Header_White': ('#f0f0ec', 0.0, 0.5),
        'MB_Debug_LED': ('#ff3b30', 0.0, 0.3, 2.5),
        'MB_Button_Red': ('#d0021b', 0.1, 0.35),
        'MB_IO_Screen': ('#0f1a33', 0.1, 0.1, 0.8),
        'MB_Silkscreen': (pick(job, '#d8d8d8', '#3a3a3a'), 0.0, 0.6),
    }, job.get('materials'))
    root = empty('Board_Root')
    W = job.get('w', 0.244)
    Hb = job.get('h', 0.305)
    form = job.get('form', 'ATX')
    X1 = X0 + W
    ZB = ZT - Hb
    YF = -0.0016                    # front surface of the PCB
    slots = job.get('dimm', 4)
    xs = [X1 - 0.0485, X1 - 0.039, X1 - 0.0295, X1 - 0.02] if slots >= 4 else [X1 - 0.039, X1 - 0.02]
    ram_z = 0.206 if form != 'ITX' else ZT - 0.072
    cx = min(CPU_C[0], xs[0] - 0.004 - 0.04)
    cz = CPU_C[1] if form != 'ITX' else ZT - 0.062
    pcb = box('PCB', X0, X1, YF, 0.0, ZB, ZT, m['MB_PCB_MatteBlack'], root)
    holes = []
    hole_xs = [X0 + 0.0064, X1 - 0.0064] + ([X0 + 0.157] if W > 0.2 else [])
    hole_zs = [ZT - 0.0102, ZB + 0.0102] + ([ZT - 0.165] if Hb > 0.24 else [])
    for hx in hole_xs:
        for hz in hole_zs:
            if hz < ZB + 0.005:
                continue
            holes.append((hx, hz))
    boolean(pcb, [cyl('cut', (hx, -0.0008, hz), 0.0018, 0.01, 'Y', None, root, verts=16) for hx, hz in holes])
    for k, (hx, hz) in enumerate(holes):
        torus(f'Mount_Ring{k}', (hx, YF - 0.0001, hz), 0.0032, 0.0009, 'Y', m['MB_Silver'], root, segs=20)
    # traces, a few gold lines on the PCB
    traces = []
    for k in range(9):
        z = ZB + 0.02 + k * (Hb - 0.04) / 9
        traces.append(box('t', X0 + 0.05, X0 + 0.05 + 0.03 + (k % 3) * 0.02, YF - 0.00005, YF, z, z + 0.0004, None, root))
    join(traces, 'Gold_Lines').data.materials.append(m['MB_Gold'])

    # ---- CPU socket ----
    sock = job.get('socket', 'AM5')
    if sock == 'AM4':
        base = box('Socket_Base', cx - 0.0225, cx + 0.0225, YF - 0.006, YF, cz - 0.022, cz + 0.024, m['MB_Socket_Ivory'], root)
        bevel(base, 0.0008, 1)
        holes_grid = box('Socket_Pin_Holes', cx - 0.019, cx + 0.019, YF - 0.00605, YF - 0.006, cz - 0.019, cz + 0.019, m['MB_Dark_Gray'], root)
        pipe('Socket_Lever', [(cx + 0.026, YF - 0.004, cz - 0.022), (cx + 0.026, YF - 0.004, cz + 0.02), (cx + 0.026, YF - 0.012, cz + 0.026)],
             0.0012, m['MB_Silver'], root)
        for sz in (-1, 1):
            clip = box(f'Retention_Clip{sz}', cx - 0.025, cx + 0.025, YF - 0.009, YF, cz + sz * 0.037 - 0.005, cz + sz * 0.037 + 0.005,
                       m['MB_Deep_Black'], root)
            bevel(clip, 0.001, 1)
    else:
        intel = sock.startswith('LGA')
        fw, fh = (0.046, 0.062) if intel else (0.058, 0.064)
        box('Socket_Base', cx - fw / 2 + 0.004, cx + fw / 2 - 0.004, YF - 0.004, YF, cz - fh / 2 + 0.004, cz + fh / 2 - 0.004, m['MB_Dark_Gray'], root)
        frame = box('Socket_Frame', cx - fw / 2, cx + fw / 2, YF - 0.0055, YF - 0.002, cz - fh / 2, cz + fh / 2, m['MB_Silver'], root)
        win = (0.0365, 0.0435) if intel else (0.041, 0.041)
        boolean(frame, [box('cut', cx - win[0] / 2, cx + win[0] / 2, -0.02, 0.02, cz - win[1] / 2, cz + win[1] / 2, None, root)])
        bevel(frame, 0.0008, 1)
        box('Socket_Cover', cx - win[0] / 2 + 0.002, cx + win[0] / 2 - 0.002, YF - 0.0058, YF - 0.0042, cz - win[1] / 2 + 0.002,
            cz + win[1] / 2 - 0.002, m['MB_Satin_Black'], root)
        pipe('Socket_Lever', [(cx + fw / 2 + 0.003, YF - 0.004, cz - fh / 2), (cx + fw / 2 + 0.003, YF - 0.004, cz + fh / 2 - 0.004),
                              (cx + fw / 2 - 0.004, YF - 0.004, cz + fh / 2 + 0.002)], 0.0011, m['MB_Silver'], root)
        for k, (sx, sz) in enumerate(((-1, -1), (-1, 1), (1, -1), (1, 1))):
            cyl(f'Socket_Screw{k}', (cx + sx * (fw / 2 - 0.004), YF - 0.006, cz + sz * (fh / 2 - 0.004)), 0.0022, 0.0016, 'Y', m['MB_Silver'], root, verts=12)
    # cooler mounting holes around the socket
    for k, (sx, sz) in enumerate(((-1, -1), (-1, 1), (1, -1), (1, 1))):
        torus(f'Cooler_Mount{k}', (cx + sx * 0.036, YF - 0.0002, cz + sz * 0.045), 0.0028, 0.0008, 'Y', m['MB_Deep_Black'], root, segs=16)

    # ---- VRM heatsinks (left of and above the socket) and the I/O cover ----
    io_x1 = X0 + 0.047
    style = job.get('heatsink_style', 'finned')
    def heatsink(name, xa, xb, za, zb, depth, grooves_along):
        prof = rounded_rect(xb - xa, zb - za, 0.003, (xa + xb) / 2, (za + zb) / 2)
        if style == 'stacked_fins':
            # a base with thin fins standing on it, like a real tower of fins
            base = prism(name, prof, YF - depth * 0.35, YF, 'Y', m['MB_Satin_Black'], root)
            bevel(base, 0.001, 2)
            if grooves_along == 'z':
                fin = box(f'{name}_Fins', xa + 0.002, xa + 0.0028, YF - depth, YF - depth * 0.35, za + 0.002, zb - 0.002, m['MB_Satin_Black'], root)
                array(fin, max(1, int((xb - xa - 0.004) / 0.0022)), (0.0022, 0, 0))
            else:
                fin = box(f'{name}_Fins', xa + 0.002, xb - 0.002, YF - depth, YF - depth * 0.35, za + 0.002, za + 0.0028, m['MB_Satin_Black'], root)
                array(fin, max(1, int((zb - za - 0.004) / 0.0022)), (0, 0, 0.0022))
            box(f'{name}_Accent', xa + 0.001, xb - 0.001, YF - depth - 0.0004, YF - depth, za + 0.001, za + 0.004, m['MB_Accent'], root)
            return base
        hs = prism(name, prof, YF - depth, YF, 'Y', m['MB_Satin_Black'], root)
        if job.get('accent', 'none') != 'none':
            box(f'{name}_Accent', xa + 0.002, xb - 0.002, YF - depth - 0.0003, YF - depth + 0.0002, zb - 0.006, zb - 0.0035, m['MB_Accent'], root)
        if style == 'flat':
            return bevel(hs, 0.0012, 2)
        cuts = []
        if grooves_along == 'z':
            x = xa + 0.004
            while x < xb - 0.004:
                cuts.append(box('g', x, x + 0.0018, YF - depth - 0.001, YF - depth + 0.006, za + 0.004, zb - 0.004, None, root))
                x += 0.0045
        else:
            z = za + 0.004
            while z < zb - 0.004:
                cuts.append(box('g', xa + 0.004, xb - 0.004, YF - depth - 0.001, YF - depth + 0.006, z, z + 0.0018, None, root))
                z += 0.0045
        boolean(hs, cuts)
        return bevel(hs, 0.0012, 2)
    if cx - 0.04 - (io_x1 + 0.002) > 0.01:
        heatsink('VRM_Heatsink_Left', io_x1 + 0.002, cx - 0.04, max(ZB + 0.01, cz - 0.05), ZT - 0.012, 0.024, 'z')
    if ZT - 0.012 - (cz + 0.046) > 0.01:
        heatsink('VRM_Heatsink_Top', max(io_x1 + 0.004, cx - 0.036), cx + 0.032, cz + 0.046, ZT - 0.012, 0.02, 'x')
    shroud = prism('IO_Shroud', [(X0 + 0.001, ZT - 0.16), (io_x1, ZT - 0.145), (io_x1, ZT - 0.004), (X0 + 0.001, ZT - 0.004)],
                   YF - 0.043, YF, 'Y', m['MB_Glossy_Black'], root)
    bevel(shroud, 0.0015, 2)
    box('Glow_Strip', io_x1 - 0.0025, io_x1 - 0.001, YF - 0.0435, YF - 0.04, ZT - 0.14, ZT - 0.02, m['MB_Gold_Glow'], root)
    if job.get('brand'):
        text('IO_Shroud_Brand', job['brand'], 0.008, ((X0 + io_x1) / 2, YF - 0.0434, ZT - 0.075),
             m['MB_RGB'] if 'io_shroud' in job.get('rgb_zones', []) else m['MB_Panel_Light'], root,
             rot=FACE['-Y'], max_w=0.04, max_h=0.012, extrude=0.0002)
    # rear I/O panel and ports
    io = box('IO_Panel', X0 - 0.0016, X0 - 0.0004, YF - 0.047, YF, ZT - 0.158, ZT - 0.003, m['MB_IO_Panel'], root)
    ports = job.get('io', ['usb', 'usb', 'lan', 'usb', 'hdmi', 'audio'])
    z = ZT - 0.012
    shells, tongues, blacks = [], [], []
    for kind in ports:
        if kind == 'usb':
            hz = 0.0155
            for k in range(2):
                y0 = YF - 0.004 - k * 0.016
                shells.append(box('s', X0 - 0.003, X0 + 0.012, y0 - 0.0135, y0, z - hz, z, None, root))
                tongues.append(box('t', X0 - 0.0031, X0 - 0.0006, y0 - 0.01, y0 - 0.0035, z - hz + 0.006, z - hz + 0.0085, None, root))
        elif kind == 'lan':
            hz = 0.016
            blacks.append(box('l', X0 - 0.003, X0 + 0.016, YF - 0.018, YF - 0.002, z - hz, z, None, root))
            box('IO_LED_Green', X0 - 0.0032, X0 - 0.003, YF - 0.006, YF - 0.0035, z - 0.004, z - 0.0015, m['MB_Gold_Glow'], root)
        elif kind == 'hdmi':
            hz = 0.007
            shells.append(box('h', X0 - 0.003, X0 + 0.01, YF - 0.0175, YF - 0.0025, z - hz, z, None, root))
        elif kind == 'audio':
            hz = 0.03
            for k in range(3):
                cyl(f'IO_Audio{k}', (X0 - 0.0015, YF - 0.008 - (k % 2) * 0.012, z - 0.006 - k * 0.0085), 0.0035, 0.005, 'X',
                    m['MB_Red_Plastic'] if k == 0 else m['MB_Satin_Black'], root, verts=16)
        elif kind == 'wifi':
            hz = 0.008
            for k in range(2):
                cyl(f'IO_WiFi_SMA{k}', (X0 - 0.004, YF - 0.01 - k * 0.022, z - 0.004), 0.0032, 0.008, 'X', m['MB_Gold'], root, verts=6)
        else:
            continue
        z -= hz + 0.003
        if z < ZT - 0.15:
            break
    join(shells, 'IO_Metal_Shells') and bpy.context.active_object.data.materials.append(m['MB_Silver'])
    join(tongues, 'IO_USB_Tongues') and bpy.context.active_object.data.materials.append(m['MB_Red_Plastic'])
    join(blacks, 'IO_Black_Faces') and bpy.context.active_object.data.materials.append(m['MB_Deep_Black'])

    # ---- DIMM slots ----
    for k, sx in enumerate(xs):
        mat = m['MB_Dark_Gray'] if k % 2 else m['MB_Satin_Black']
        sl = box(f'DIMM_Slot{k}', sx - 0.0031, sx + 0.0031, YF - 0.0085, YF, ram_z - 0.0685, ram_z + 0.0685, mat, root)
        boolean(sl, [box('cut', sx - 0.0008, sx + 0.0008, YF - 0.01, YF - 0.006, ram_z - 0.066, ram_z + 0.066, None, root)])
        for zz in (ram_z - 0.0715, ram_z + 0.0685):
            box(f'DIMM_Latch{k}_{zz:.2f}', sx - 0.0033, sx + 0.0033, YF - 0.012, YF, zz, zz + 0.003, m['MB_Satin_Black'], root)
    # power connectors
    p24x = X1 - 0.0025
    con = box('ATX_24pin', p24x - 0.0095, p24x, YF - 0.0135, YF, ram_z - 0.0265, ram_z + 0.0265, m['MB_Dark_Gray'], root)
    pins = box('ATX_24pin_Holes', p24x - 0.0085, p24x - 0.0011, YF - 0.0137, YF - 0.0135, ram_z - 0.025, ram_z + 0.025, m['MB_Deep_Black'], root)
    for k in range(job.get('cpu_power', 1)):
        px = X0 + 0.05 + k * 0.022
        box(f'CPU_8pin{k}', px, px + 0.019, YF - 0.0135, YF, ZT - 0.0115, ZT - 0.002, m['MB_Dark_Gray'], root)
    # SATA ports on the right edge
    for k in range(min(job.get('sata', 4), 6)):
        sz = ZB + 0.06 + (k // 2) * 0.012
        sx = X1 - 0.008 - (k % 2) * 0.0
        box(f'SATA{k}', sx - 0.006, X1 - 0.0005, YF - 0.006 - (k % 2) * 0.006, YF - (k % 2) * 0.006, sz, sz + 0.009, m['MB_Deep_Black'], root)

    # ---- PCIe slots, M.2 ----
    pcie = []
    if form == 'ITX':
        pcie_z0 = ZB + 0.0125
        pcie = [(pcie_z0, 'x16')]
    else:
        n16, n1 = max(1, job.get('x16', 1)), job.get('x1', 1)
        rows = [PCIE_SLOT_Z - k * 0.02032 for k in range(7) if PCIE_SLOT_Z - k * 0.02032 - 0.005 > ZB + 0.008]
        kinds = ['x16'] + [''] * (len(rows) - 1)
        if n16 >= 2 and len(rows) >= 4:
            kinds[3] = 'x16'
        elif n16 >= 2 and len(rows) >= 2:
            kinds[-1] = 'x16'
        free = [i for i, k in enumerate(kinds) if not k]
        for i in free[:n1]:
            kinds[i] = 'x1'
        pcie = [(z, k) for z, k in zip(rows, kinds)]
    for i, (z, kind) in enumerate(pcie):
        if not kind:
            continue
        xa, xb = (-0.119, -0.022) if kind == 'x16' else (-0.119, -0.093)
        body = box(f'PCIe_Slot{i}', xa, xb, YF - 0.0112, YF, z - 0.0038, z + 0.0038, m['MB_Satin_Black'], root)
        boolean(body, [box('cut', xa + 0.0015, xb - 0.0015, YF - 0.012, YF - 0.007, z - 0.0009, z + 0.0009, None, root)])
        if i == 0:
            armor = box('PCIe_Armor', xa - 0.001, xb + 0.001, YF - 0.0116, YF - 0.0015, z - 0.0046, z + 0.0046, m['MB_Silver'], root)
            boolean(armor, [box('cut', xa, xb, YF - 0.0125, YF - 0.0016, z - 0.0038, z + 0.0038, None, root)])
            box('PCIe_Latch', xb, xb + 0.008, YF - 0.0105, YF, z - 0.003, z + 0.003, m['MB_White_Plastic'], root)
    pcie_mount_z = pcie[0][0] - 0.0233
    # M.2: the socket the picked SSD sits in, plus covers for the other slots
    if form == 'ITX':
        m2 = (X0 + 0.085, 0.0035, 0.2)
    else:
        m2 = (-0.0493, -0.0035, M2_Z)
        box('M2_Socket', -0.0095, -0.005, YF - 0.0035, YF, M2_Z + 0.004, M2_Z + 0.028, m['MB_Deep_Black'], root)
        cyl('M2_Standoff', (-0.0893, YF - 0.0015, M2_Z + 0.016), 0.0022, 0.003, 'Y', m['MB_Silver'], root, verts=12)
        extra = max(0, min(job['m2_heatsinks'] if 'm2_heatsinks' in job else job.get('m2', 1) - 1, 3))
        free_rows = [z for z, k in pcie[1:] if not k]
        for e in range(min(extra, len(free_rows))):
            z = free_rows[e]
            cov = prism(f'M2_Cover{e}', [(-0.1, z - 0.008), (-0.012, z - 0.008), (-0.006, z - 0.002), (-0.006, z + 0.008), (-0.1, z + 0.008)],
                        YF - 0.007, YF, 'Y', m['MB_Satin_Black'], root)
            bevel(cov, 0.0008, 1)
            text(f'M2_Cover_Text{e}', 'M.2', 0.004, (-0.05, YF - 0.0071, z), m['MB_Panel_Light'], root, rot=FACE['-Y'], max_w=0.03,
                 max_h=0.006, extrude=0.00005)
    # chipset heatsink bottom right, with the chipset name
    if X1 - 0.012 > 0.005 and ZB + 0.068 < 0.17:
        cz0, cz1 = ZB + 0.008, min(ZB + 0.052, 0.1)
        if form == 'ITX':
            cz0, cz1 = ZB + 0.03, ZB + 0.06
        csx0 = 0.0 if form != 'ITX' else 0.01
        chip = prism('Chipset_Heatsink', [(csx0, cz0), (X1 - 0.014, cz0), (X1 - 0.014, cz1 - 0.012), (X1 - 0.026, cz1), (csx0, cz1)],
                     YF - 0.011, YF, 'Y', m['MB_Satin_Black'], root)
        bevel(chip, 0.0012, 2)
        box('Chipset_Trim', csx0 + 0.004, X1 - 0.03, YF - 0.0113, YF - 0.0108, cz1 - 0.006, cz1 - 0.0045, m['MB_Gold'], root)
        if job.get('chipset'):
            text('Chipset_Text', job['chipset'], 0.007, ((csx0 + X1 - 0.014) / 2, YF - 0.0113, (cz0 + cz1) / 2 - 0.002), m['MB_Panel_Light'],
                 root, rot=FACE['-Y'], max_w=(X1 - 0.014 - csx0) * 0.75, max_h=(cz1 - cz0) * 0.35, extrude=0.0001)
    # audio caps, CMOS battery, front-panel headers
    if form != 'ITX':
        for k in range(4):
            cyl(f'Audio_Cap{k}', (X0 + 0.012 + k * 0.007, YF - 0.005, ZB + 0.025), 0.0028, 0.01, 'Y', m['MB_Gold'], root, verts=16)
        cyl('CMOS_Battery', (X0 + 0.07, YF - 0.0016, ZB + 0.045 if form == 'ATX' else ZB + 0.03), 0.01, 0.0032, 'Y', m['MB_Silver'], root, verts=32)
    hdr = box('Front_Panel_Header', X1 - 0.045, X1 - 0.03, YF - 0.006, YF, ZB + 0.002, ZB + 0.007, m['MB_Deep_Black'], root)
    caps = []
    for k in range(10):
        caps.append(cyl('c', (cx - 0.046, YF - 0.0045, cz - 0.03 + k * 0.006), 0.0022, 0.009, 'Y', None, root, verts=12))
    join(caps, 'Solid_Caps').data.materials.append(m['MB_Deep_Black'])

    # ---- the small parts that make a board read as a board ----
    def label(name, body, x, z, w=0.02, h=0.0035):
        text(name, body, 0.003, (x, YF - 0.00006, z), m['MB_Silkscreen'], root, rot=FACE['-Y'], max_w=w, max_h=h, extrude=0.00003)
    # VRM chokes and MOSFETs peeking out beside the socket
    for k in range(7):
        zc = cz - 0.033 + k * 0.011
        if zc > ZB + 0.01:
            c = box(f'VRM_Choke{k}', cx - 0.039, cx - 0.032, YF - 0.0055, YF, zc - 0.0035, zc + 0.0035, m['MB_Choke'], root)
            bevel(c, 0.0005, 1)
    for k in range(6):
        xc = cx - 0.027 + k * 0.011
        c = box(f'VRM_Choke_Top{k}', xc - 0.0035, xc + 0.0035, YF - 0.0055, YF, cz + 0.037, cz + 0.044, m['MB_Choke'], root)
        bevel(c, 0.0005, 1)
    # fan / pump / RGB / USB headers with gold pins and their labels
    def header(name, x, z, cols, rows=1, mat=None, text_=None, pitch=0.00254):
        w, h = cols * pitch + 0.001, rows * pitch + 0.001
        box(name, x, x + w, YF - 0.0025, YF, z, z + h, mat or m['MB_Deep_Black'], root)
        pins = box(f'{name}_Pins', x + 0.0008, x + w - 0.0008, YF - 0.0062, YF - 0.0025, z + 0.0008, z + h - 0.0008, m['MB_Pin_Gold'], root)
        if text_:
            label(f'{name}_Label', text_, x + w / 2, z - 0.0035, w=0.016)
    header('Hdr_CPU_FAN', cx + 0.02, ZT - 0.009, 4, mat=m['MB_Header_White'], text_='CPU_FAN')
    header('Hdr_AIO_PUMP', cx + 0.045, ZT - 0.009, 4, mat=m['MB_Header_White'], text_='AIO_PUMP')
    for k in range(3):
        header(f'Hdr_SYS_FAN{k}', X0 + 0.07 + k * 0.03, ZB + 0.0025, 4, mat=m['MB_Header_White'], text_=f'SYS_FAN{k + 1}')
    header('Hdr_ARGB1', X0 + 0.02, ZB + 0.0025, 3, text_='ARGB')
    header('Hdr_AAFP', X0 + 0.004, ZB + 0.0025 + 0.01, 5, 2, text_='AAFP')
    if form != 'ITX':
        header('Hdr_USB3', X1 - 0.0085, ram_z - 0.062, 2, 10)
        label('Hdr_USB3_Label', 'USB3', X1 - 0.012, ram_z - 0.066, w=0.01)
        box('Hdr_USBC', X1 - 0.009, X1 - 0.001, YF - 0.006, YF, ram_z - 0.075, ram_z - 0.069, m['MB_Deep_Black'], root)
    # SMD parts scattered over the board
    smd = []
    import random
    rnd = random.Random(7)
    for k in range(70):
        x = rnd.uniform(X0 + 0.05, X1 - 0.02)
        z = rnd.uniform(ZB + 0.012, ZT - 0.012)
        if abs(x - cx) < 0.05 and abs(z - cz) < 0.055:
            continue
        smd.append(box('s', x, x + 0.0016, YF - 0.0008, YF, z, z + 0.0009, None, root))
    join(smd, 'SMD_Parts') and bpy.context.active_object.data.materials.append(m['MB_Choke'])
    # slot and socket labels
    for i, (z, kind) in enumerate(pcie):
        if kind:
            label(f'PCIe_Label{i}', f'PCIEX{kind[1:]}_{i + 1}', -0.1, z + 0.0065, w=0.018)
    label('Socket_Label', sock, cx, cz - 0.04, w=0.012)
    for k, sx in enumerate(xs):
        label(f'DIMM_Label{k}', ('A', 'A', 'B', 'B')[k % 4] + str(1 + k % 2), sx, ram_z + 0.075, w=0.006)
    # debug LEDs / Q-code, onboard buttons
    for k, t in enumerate(('CPU', 'DRAM', 'VGA', 'BOOT')):
        box(f'Debug_LED{k}', X1 - 0.016, X1 - 0.0135, YF - 0.0012, YF, ram_z + 0.03 + k * 0.006, ram_z + 0.032 + k * 0.006, m['MB_Debug_LED'], root)
    if job.get('debug_display'):
        box('QCode_Body', X1 - 0.016, X1 - 0.004, YF - 0.003, YF, ZT - 0.05, ZT - 0.04, m['MB_Deep_Black'], root)
        text('QCode_Digits', '00', 0.006, (X1 - 0.01, YF - 0.0031, ZT - 0.045), m['MB_Debug_LED'], root, rot=FACE['-Y'], max_w=0.01,
             max_h=0.008, extrude=0.00005)
    if job.get('onboard_buttons'):
        for k, mat in enumerate((m['MB_Button_Red'], m['MB_Deep_Black'])):
            b = box(f'Onboard_Button{k}', X1 - 0.0145, X1 - 0.0055, YF - 0.004, YF, ZT - 0.022 - k * 0.012, ZT - 0.013 - k * 0.012, mat, root)
            bevel(b, 0.0008, 2)
    # RGB where the photos show it
    zones = set(job.get('rgb_zones', []))
    if 'io_shroud' in zones:
        box('RGB_IO_Shroud', X0 + 0.003, io_x1 - 0.003, YF - 0.0438, YF - 0.0432, ZT - 0.13, ZT - 0.126, m['MB_RGB'], root)
    if 'chipset' in zones:
        box('RGB_Chipset', 0.002, X1 - 0.03, YF - 0.0115, YF - 0.0111, ZB + 0.01, ZB + 0.012, m['MB_RGB'], root)
    if 'vrm' in zones:
        box('RGB_VRM', cx - 0.034, cx + 0.03, YF - 0.0205, YF - 0.0199, ZT - 0.016, ZT - 0.013, m['MB_RGB'], root)
    if 'board_edge' in zones:
        box('RGB_Board_Edge', X1 - 0.0015, X1, YF - 0.0015, YF, ZB + 0.02, ZT - 0.02, m['MB_RGB'], root)
    if 'ram_side' in zones:
        box('RGB_RAM_Side', xs[-1] + 0.0045, xs[-1] + 0.006, YF - 0.0015, YF, ram_z - 0.06, ram_z + 0.06, m['MB_RGB'], root)
    if job.get('io_screen'):
        box('IO_Screen_Bezel', X0 + 0.005, io_x1 - 0.005, YF - 0.0437, YF - 0.0431, ZT - 0.06, ZT - 0.03, m['MB_Deep_Black'], root)
        box('IO_Screen_Panel', X0 + 0.007, io_x1 - 0.007, YF - 0.044, YF - 0.0437, ZT - 0.058, ZT - 0.032, m['MB_IO_Screen'], root)

    # ---- mount points (same frame and rotations as the shop's hand-made board) ----
    # A cooler's pump/tower base is at (0.2555, 0.022, 0.064) in its own file (see build_aio).
    empty('Mount_CPU', (cx, -0.003, cz), (math.pi / 2, 0, 0))
    empty('Mount_Cooler', (cx - P.z, -0.0326, cz + P.x), (0, math.pi / 2, 0))
    empty('Mount_Cooler_Screen', (cx - P.x, -0.0326, cz - P.z), (0, 0, 0))
    first, last = (xs[1], xs[3]) if len(xs) >= 4 else (xs[0], xs[1])
    empty('Mount_RAM', (first, -0.003, ram_z), (math.pi / 2, -math.pi / 2, 0))
    empty('Mount_RAM_2', (last + 0.011, -0.003, ram_z), (math.pi / 2, -math.pi / 2, 0))
    empty('Mount_PCIe', (0.0197, -0.0131, pcie_mount_z), (math.pi / 2, 0, 0))
    if form == 'ITX':
        empty('Mount_M2', m2, (-math.pi / 2, 0, 0))
    else:
        empty('Mount_M2', m2, (math.pi / 2, 0, 0))
    return {'view': (-0.3, -1.6, 0.4)}


# --------------------------------------------------------------------------- case
def build_case(job):
    white = job.get('white')
    m = Mats({
        'Case_Steel_Black': (pick(job, '#1a1b1e', '#eceef0'), 0.4, 0.45),
        'Case_Interior_Black': (pick(job, '#121315', '#e4e6e9'), 0.3, 0.55),
        'Case_Tinted_Glass': ('#5b6470', 0.0, 0.05),
        'Case_Mesh_Top': (pick(job, '#0e0f10', '#dcdee2'), 0.5, 0.5),
        'Fan_Frame_Black': (pick(job, '#141414', '#f0f0f0'), 0.0, 0.5),
        'Fan_Blades': (pick(job, '#1a1a1a', '#f4f4f4'), 0.0, 0.45),
        'Fan_Hub': (pick(job, '#141414', '#f0f0f0'), 0.0, 0.5),
        'Fan_Hub_Cap': ('#9aa0a8', 0.9, 0.25),
        'Fan_Light': ('#cfe1ff', 0.0, 0.3, 1.4) if job.get('argb') else (pick(job, '#141414', '#f0f0f0'), 0.0, 0.5),
        'Screw': ('#7c8087', 0.9, 0.35),
        'Silver': ('#c3c6cb', 1.0, 0.3),
        'Hole_Black': ('#050505', 0.0, 0.85),
        'Print_White': (pick(job, '#e8e8e8', '#2a2a2a'), 0.0, 0.5),
        'Slot_Covers_DarkGray': (pick(job, '#2a2c30', '#d5d7db'), 0.5, 0.45),
        'Button_Gloss_Black': ('#0a0a0a', 0.3, 0.15),
        'USB3_Blue': ('#2b62d9', 0.0, 0.5),
        'LED_White': ('#ffffff', 0.0, 0.3, 2.0),
        'Fan_Rubber': (pick(job, '#2a2b2e', '#b9bcc1'), 0.0, 0.9),
        'Fan_Cable': ('#111111', 0.0, 0.7),
        'Case_RGB_Strip': ('#c9d8ff', 0.0, 0.3, 2.2),
        'Case_Screen': ('#0f1a33', 0.1, 0.1, 0.8),
        'Case_Screen_UI': ('#7fd4ff', 0.0, 0.3, 2.0),
        'Case_Rubber': ('#18191b', 0.0, 0.9),
    }, job.get('materials'))
    root = empty('Case_Root')
    D, W, H = job['d'], job['w'], job['h']
    form = job.get('form', 'ATX')           # the biggest board it takes
    board_h = {'ATX': 0.305, 'MATX': 0.244, 'ITX': 0.170}[form]
    wall = 0.003
    tray_x = W / 2 - 0.026
    feet = 0.014
    floor_z = feet + 0.004
    top_z = H - 0.018
    mb = (tray_x, D / 2 - wall - 0.004 - 0.139, top_z - 0.018 - 0.305)
    board_bottom = mb[2] + (0.305 - board_h)
    if board_bottom < floor_z + 0.1:                # keep a PSU shroud under the board
        mb = (mb[0], mb[1], floor_z + 0.1 - (0.305 - board_h))
        board_bottom = floor_z + 0.1
    shroud_top = min(floor_z + 0.112, board_bottom - 0.006)
    front_kind = job.get('front', 'mesh')       # mesh | glass | solid
    panoramic = job.get('panoramic', False)

    # ---- shell ----
    bevel(box('Base', -W / 2, W / 2, -D / 2, D / 2, feet, floor_z, m['Case_Steel_Black'], root), 0.0015, 2)
    for k, (sx, sy) in enumerate(((1, 1), (1, -1), (-1, 1), (-1, -1))):
        f = box(f'Foot{k}', sx * W / 2 - (0.04 if sx > 0 else -0.04) - 0.02, sx * W / 2 - (0.04 if sx > 0 else -0.04) + 0.02,
                sy * (D / 2 - 0.035) - 0.025, sy * (D / 2 - 0.035) + 0.025, 0.0, feet, m['Case_Steel_Black'], root)
        bevel(f, 0.002, 2)
        fx = sx * W / 2 - (0.04 if sx > 0 else -0.04)
        box(f'Foot_Rubber{k}', fx - 0.018, fx + 0.018, sy * (D / 2 - 0.035) - 0.023, sy * (D / 2 - 0.035) + 0.023, -0.0015, 0.0005,
            m['Case_Rubber'], root)
    top = box('Top_Panel', -W / 2, W / 2, -D / 2, D / 2, top_z, H, m['Case_Steel_Black'], root)
    vent = [box('cut', -W / 2 + 0.02, tray_x - 0.01, -D / 2 + 0.06, D / 2 - 0.02, top_z - 0.01, H + 0.01, None, root)]
    boolean(top, vent)
    bevel(top, 0.002, 2)
    # top mesh: crossed bars
    bars = []
    x = -W / 2 + 0.022
    while x < tray_x - 0.012:
        bars.append(box('b', x, x + 0.0015, -D / 2 + 0.06, D / 2 - 0.02, H - 0.004, H - 0.002, None, root))
        x += 0.006
    y = -D / 2 + 0.062
    while y < D / 2 - 0.022:
        bars.append(box('b', -W / 2 + 0.02, tray_x - 0.01, y, y + 0.0015, H - 0.0045, H - 0.0025, None, root))
        y += 0.006
    join(bars, 'Top_Mesh').data.materials.append(m['Case_Mesh_Top'])
    # the magnetic dust filter's rim around the top mesh
    rim = box('Top_Filter_Rim', -W / 2 + 0.017, tray_x - 0.007, -D / 2 + 0.057, D / 2 - 0.017, H - 0.0015, H + 0.0006, m['Case_Mesh_Top'], root)
    boolean(rim, [box('cut', -W / 2 + 0.02, tray_x - 0.01, -D / 2 + 0.06, D / 2 - 0.02, H - 0.01, H + 0.01, None, root)])
    right = box('Right_Panel', W / 2 - wall, W / 2, -D / 2, D / 2, floor_z, top_z, m['Case_Steel_Black'], root)
    bevel(right, 0.0012, 2)
    # the right panel's vent slots near the PSU, and its pressed-in edge
    boolean(right, [box('cut', W / 2 - 0.01, W / 2 + 0.01, D / 2 - 0.16 + k * 0.012, D / 2 - 0.154 + k * 0.012, floor_z + 0.015,
                        floor_z + 0.075, None, root) for k in range(10)])
    rear = box('Rear_Wall', -W / 2, W / 2, D / 2 - wall, D / 2, floor_z, top_z, m['Case_Interior_Black'], root)
    tray = box('Motherboard_Tray', tray_x + 0.006, tray_x + 0.008, -D / 2 + 0.05, D / 2 - wall, shroud_top, top_z, m['Case_Interior_Black'], root)
    # CPU cutout and grommets on the tray (in board coordinates: CPU at board x -0.0003, z 0.211)
    cpu_y = mb[1] + 0.0003
    cpu_z = mb[2] + 0.211
    box('Tray_CPU_Cutout', tray_x + 0.0058, tray_x + 0.0059, cpu_y - 0.05, cpu_y + 0.05, cpu_z - 0.05, cpu_z + 0.05, m['Hole_Black'], root)
    gy = mb[1] - (X0 + 0.244) + 0.016
    for k in range(3):
        gz = board_bottom + 0.03 + k * (top_z - board_bottom - 0.06) / 2
        g = box(f'Tray_Grommet{k}', tray_x + 0.0058, tray_x + 0.0059, gy - 0.006, gy + 0.006, gz - 0.025, gz + 0.025, m['Hole_Black'], root)
    # ---- glass side and front ----
    frame = []
    g = box('Glass_Left', -W / 2, -W / 2 + 0.004, -D / 2 + 0.004, D / 2 - 0.004, floor_z + 0.003, top_z - 0.003, m['Case_Tinted_Glass'], root)
    frame.append(box('f', -W / 2 - 0.0005, -W / 2 + 0.0045, -D / 2, -D / 2 + 0.006, floor_z, top_z, None, root))
    frame.append(box('f', -W / 2 - 0.0005, -W / 2 + 0.0045, D / 2 - 0.006, D / 2, floor_z, top_z, None, root))
    if front_kind == 'glass' or panoramic:
        box('Glass_Front', -W / 2 + 0.004, W / 2 - 0.02, -D / 2, -D / 2 + 0.004, floor_z + 0.003, top_z - 0.003, m['Case_Tinted_Glass'], root)
        if not panoramic:
            frame.append(box('f', -W / 2, -W / 2 + 0.006, -D / 2, -D / 2 + 0.006, floor_z, top_z, None, root))
        pil = box('Pillar_FrontRight', W / 2 - 0.02, W / 2, -D / 2, -D / 2 + 0.016, floor_z, top_z, m['Case_Steel_Black'], root)
        bevel(pil, 0.0015, 2)
    else:
        fp = box('Front_Panel', -W / 2, W / 2, -D / 2, -D / 2 + 0.012, floor_z, top_z, m['Case_Steel_Black'], root)
        boolean(fp, [box('cut', -W / 2 + 0.014, W / 2 - 0.014, -D / 2 - 0.01, -D / 2 + 0.02, floor_z + 0.03, top_z - 0.02, None, root)])
        bevel(fp, 0.002, 2)
        if front_kind == 'mesh':
            bars = []
            x = -W / 2 + 0.014
            while x < W / 2 - 0.014:
                bars.append(box('b', x, x + 0.0016, -D / 2 + 0.002, -D / 2 + 0.004, floor_z + 0.03, top_z - 0.02, None, root))
                x += 0.0055
            z = floor_z + 0.03
            while z < top_z - 0.02:
                bars.append(box('b', -W / 2 + 0.014, W / 2 - 0.014, -D / 2 + 0.0035, -D / 2 + 0.0055, z, z + 0.0016, None, root))
                z += 0.0055
            join(bars, 'Front_Mesh').data.materials.append(m['Case_Mesh_Top'])
        else:
            box('Front_Inlay', -W / 2 + 0.014, W / 2 - 0.014, -D / 2 + 0.002, -D / 2 + 0.006, floor_z + 0.03, top_z - 0.02, m['Case_Steel_Black'], root)
            box('Front_Light_Strip', -0.002, 0.002, -D / 2 + 0.0015, -D / 2 + 0.002, floor_z + 0.05, top_z - 0.04, m['LED_White'], root)
    join(frame, 'Glass_Frame').data.materials.append(m['Case_Steel_Black'])
    # glass and side panel thumbscrews at the back, rubber bumpers behind the glass
    for k, z in enumerate((floor_z + 0.03, top_z - 0.03)):
        for side, xx in (('L', -W / 2 + 0.002), ('R', W / 2 - 0.0015)):
            cyl(f'Thumbscrew_{side}{k}', (xx, D / 2 + 0.003, z), 0.0045, 0.006, 'Y', m['Silver'], root, verts=20)
            torus(f'Thumbscrew_Knurl_{side}{k}', (xx, D / 2 + 0.006, z), 0.0045, 0.0007, 'Y', m['Silver'], root, segs=20)
    for k, (yy, zz) in enumerate(((-D / 2 + 0.03, floor_z + 0.02), (-D / 2 + 0.03, top_z - 0.02), (D / 2 - 0.03, floor_z + 0.02),
                                   (D / 2 - 0.03, top_z - 0.02))):
        cyl(f'Glass_Bumper{k}', (-W / 2 + 0.005, yy, zz), 0.004, 0.0015, 'X', m['Case_Rubber'], root, verts=16)
    # front logo
    if job.get('brand') and not (front_kind == 'glass' or panoramic) and job.get('screen') != 'front':
        text('Front_Logo', job['brand'], 0.012, (0.0, -D / 2 - 0.0003, floor_z + 0.016), m['Print_White'], root, rot=FACE['-Y'],
             max_w=W * 0.5, max_h=0.012, extrude=0.0003)
    # ---- built-in screen (what the photos show) ----
    scr = job.get('screen', 'none')
    def screen_ui(prefix, origin, u, v, w, h, normal):
        # a dashboard on the panel: two gauge rings, bars and labels
        from mathutils import Vector as V
        o, U, Vv, N = V(origin), V(u), V(v), V(normal)
        axis = 'X' if abs(N.x) > 0.5 else 'Y' if abs(N.y) > 0.5 else 'Z'
        for j, f in enumerate((0.28, 0.72)):
            c = o + U * (w * (f - 0.5)) + Vv * (h * 0.12) + N * 0.0004
            torus(f'{prefix}_Gauge{j}', tuple(c), min(w, h) * 0.16, min(w, h) * 0.012, axis, m['Case_Screen_UI'], root, segs=48)
        for j in range(4):
            a = o + U * (-w * 0.38) + Vv * (-h * 0.2 - j * h * 0.07) + N * 0.0004
            ln = w * (0.35 + 0.1 * (j % 3))
            b = a + U * ln
            c1, c2 = a - Vv * 0.0008 - N * 0.0002, b + Vv * 0.0008 + N * 0.0002
            lo = V((min(c1.x, c2.x), min(c1.y, c2.y), min(c1.z, c2.z)))
            hi = V((max(c1.x, c2.x), max(c1.y, c2.y), max(c1.z, c2.z)))
            box(f'{prefix}_Bar{j}', lo.x, hi.x, lo.y, hi.y, lo.z, hi.z, m['Case_Screen_UI'], root)
    if scr == 'side':
        # an upright panel behind the glass at the front of the main chamber
        sy0, sy1 = -D / 2 + 0.012, -D / 2 + 0.012 + min(0.1, D * 0.22)
        sz0, sz1 = shroud_top + 0.01, top_z - 0.02
        box('Case_Screen_Bezel', -W / 2 + 0.0065, -W / 2 + 0.012, sy0, sy1, sz0, sz1, m['Button_Gloss_Black'], root)
        box('Case_Screen_Panel', -W / 2 + 0.006, -W / 2 + 0.0066, sy0 + 0.004, sy1 - 0.004, sz0 + 0.004, sz1 - 0.004, m['Case_Screen'], root)
        screen_ui('Case_Screen_UI', (-W / 2 + 0.0058, (sy0 + sy1) / 2, (sz0 + sz1) / 2), (0, 1, 0), (0, 0, 1), sy1 - sy0 - 0.01,
                  sz1 - sz0 - 0.01, (-1, 0, 0))
    elif scr == 'front':
        fz0, fz1 = floor_z + 0.05, min(top_z - 0.04, floor_z + 0.05 + (top_z - floor_z) * 0.45)
        box('Case_Screen_Bezel', -W / 2 + 0.018, W / 2 - 0.018, -D / 2 - 0.002, -D / 2 + 0.001, fz0, fz1, m['Button_Gloss_Black'], root)
        box('Case_Screen_Panel', -W / 2 + 0.022, W / 2 - 0.022, -D / 2 - 0.0026, -D / 2 - 0.002, fz0 + 0.004, fz1 - 0.004, m['Case_Screen'], root)
        screen_ui('Case_Screen_UI', (0, -D / 2 - 0.0028, (fz0 + fz1) / 2), (1, 0, 0), (0, 0, 1), W - 0.05, fz1 - fz0 - 0.01, (0, -1, 0))
    elif scr == 'top':
        box('Case_Screen_Bezel', -W / 2 + 0.02, tray_x - 0.01, -D / 2 + 0.008, -D / 2 + 0.052, H, H + 0.002, m['Button_Gloss_Black'], root)
        box('Case_Screen_Panel', -W / 2 + 0.023, tray_x - 0.013, -D / 2 + 0.011, -D / 2 + 0.049, H + 0.002, H + 0.0025, m['Case_Screen'], root)
    # ---- RGB strips on the case itself ----
    if job.get('rgb_strip'):
        if front_kind == 'glass' or panoramic:
            box('Case_RGB_Front', W / 2 - 0.021, W / 2 - 0.019, -D / 2 - 0.0005, -D / 2 + 0.002, floor_z + 0.01, top_z - 0.01, m['Case_RGB_Strip'], root)
        else:
            for sx in (-1, 1):
                x = sx * (W / 2 - 0.007)
                box(f'Case_RGB_Front{"LR"[sx > 0]}', x - 0.001, x + 0.001, -D / 2 - 0.0008, -D / 2 + 0.001, floor_z + 0.03, top_z - 0.02,
                    m['Case_RGB_Strip'], root)
        box('Case_RGB_Shroud', -W / 2 + 0.0035, -W / 2 + 0.0045, -D / 2 + 0.06, D / 2 - 0.02, shroud_top - 0.004, shroud_top - 0.002,
            m['Case_RGB_Strip'], root)
    # ---- PSU shroud ----
    shr = box('PSU_Shroud', -W / 2 + 0.004, tray_x + 0.008, -D / 2 + (0.05 if not panoramic else 0.006), D / 2 - wall, floor_z, shroud_top,
              m['Case_Interior_Black'], root)
    cuts = []
    for k in range(6):
        cuts.append(box('cut', -W / 2 + 0.001, -W / 2 + 0.01, -D / 2 + 0.09 + k * 0.012, -D / 2 + 0.096 + k * 0.012, floor_z + 0.02,
                        shroud_top - 0.02, None, root))
    boolean(shr, cuts)
    bevel(shr, 0.002, 2)
    if job.get('brand'):
        text('Shroud_Brand', job['brand'], 0.016, (-W / 2 + 0.0035, D * 0.12, (floor_z + shroud_top) / 2), m['Print_White'], root,
             rot=FACE['-X'], max_w=D * 0.4, max_h=(shroud_top - floor_z) * 0.35, extrude=0.0003)
    # ---- rear: fan, I/O opening, expansion slots, PSU opening ----
    rear_fan_z = top_z - 0.012 - 0.06
    rear_fan_x = max(-W / 2 + 0.065, tray_x - 0.047 - 0.064)
    io_x0, io_x1 = tray_x - 0.047, tray_x
    io_z0, io_z1 = mb[2] + ZT - 0.158, mb[2] + ZT - 0.003
    slots = job.get('slots', 7)
    slot_zs = [mb[2] + PCIE_SLOT_Z + 0.009 - k * 0.02032 for k in range(slots)]
    slot_zs = [z for z in slot_zs if z - 0.009 > shroud_top]
    cuts = [box('cut', io_x0, io_x1, D / 2 - 0.01, D / 2 + 0.01, io_z0, io_z1, None, root),
            cyl('cut', (rear_fan_x, D / 2, rear_fan_z), 0.057, 0.02, 'Y', None, root, verts=48)]
    psu_x0 = -0.075
    cuts.append(box('cut', psu_x0 + 0.004, psu_x0 + 0.146, D / 2 - 0.01, D / 2 + 0.01, floor_z + 0.004, floor_z + 0.084, None, root))
    for z in slot_zs:
        cuts.append(box('cut', tray_x - 0.125, tray_x - 0.008, D / 2 - 0.01, D / 2 + 0.01, z - 0.0085, z + 0.0085, None, root))
    boolean(rear, cuts)
    covers = []
    for z in slot_zs:
        c = box('c', tray_x - 0.127, tray_x - 0.006, D / 2 + 0.0002, D / 2 + 0.0012, z - 0.0092, z + 0.0092, None, root)
        boolean(c, [box('cut', tray_x - 0.11 + k * 0.012, tray_x - 0.104 + k * 0.012, D / 2 - 0.01, D / 2 + 0.01, z - 0.004, z + 0.004, None, root)
                    for k in range(8)])
        covers.append(c)
    join(covers, 'Slot_Covers') and bpy.context.active_object.data.materials.append(m['Slot_Covers_DarkGray'])
    for k, z in enumerate(slot_zs):
        cyl(f'Slot_Screw{k}', (tray_x - 0.004, D / 2 + 0.0015, z), 0.0022, 0.002, 'Y', m['Screw'], root, verts=12)
    # PSU mounting screws and the rear fan's screws
    for k, (xx, zz) in enumerate(((psu_x0 + 0.01, floor_z + 0.01), (psu_x0 + 0.14, floor_z + 0.01), (psu_x0 + 0.01, floor_z + 0.078),
                                   (psu_x0 + 0.14, floor_z + 0.078))):
        cyl(f'PSU_Screw{k}', (xx, D / 2 + 0.0012, zz), 0.0022, 0.0016, 'Y', m['Screw'], root, verts=12)
    # ---- fans ----
    size = job.get('fan_size', 0.12)
    n = job.get('fans', 3)
    light = 'Fan_Light' if job.get('argb') else None
    if 'fans_front' in job:          # counts per side, read from the photos
        n_rear = job.get('fans_rear', 0)
        n_front = job.get('fans_front', 0)
        n_bottom = job.get('fans_bottom', 0)
    else:
        n_rear = 1 if n else 0
        n_front = n_bottom = max(0, n - 1)
    if n_rear:
        case_fan('Fan_Rear', (rear_fan_x, D / 2 - wall - 0.0135, rear_fan_z), 0.12, 'Y', 0.025, m, root, frame='Fan_Frame_Black',
                 blades='Fan_Blades', hub='Fan_Hub', light=light, front_sign=-1)
    if panoramic or n_bottom and not n_front:
        # intake fans on the floor of the main chamber... above the shroud, blowing up
        x_c = (-W / 2 + tray_x) / 2
        count = max(0, min(n_bottom, int((D - 0.06) / (size + 0.005))))
        for k in range(count):
            y = -D / 2 + 0.03 + size / 2 + k * (size + 0.005)
            case_fan(f'Fan_Bottom{k}', (x_c, y, shroud_top + 0.0135), size, 'Z', 0.025, m, root, frame='Fan_Frame_Black', blades='Fan_Blades',
                     hub='Fan_Hub', light=light, front_sign=1)
    else:
        x_c = (-W / 2 + 0.006 + tray_x) / 2
        span = top_z - 0.02 - (floor_z + 0.03)
        count = max(0, min(n_front, int(span / (size + 0.004))))
        z_top = top_z - 0.025 - size / 2
        for k in range(count):
            case_fan(f'Fan_Front{k}', (x_c, -D / 2 + 0.012 + 0.0135, z_top - k * (size + 0.004)), size, 'Y', 0.025, m, root,
                     frame='Fan_Frame_Black', blades='Fan_Blades', hub='Fan_Hub', light=light, front_sign=-1)
    # ---- front I/O on top ----
    io_y = -D / 2 + 0.03
    btn = cyl('IO_Power_Button', (tray_x - 0.03, io_y, H + 0.0008), 0.006, 0.002, 'Z', m['Button_Gloss_Black'], root, verts=32)
    torus('IO_Power_Ring', (tray_x - 0.03, io_y, H + 0.0015), 0.0062, 0.0006, 'Z', m['LED_White'], root, segs=32)
    for k in range(2):
        box(f'IO_USB{k}', tray_x - 0.06 - k * 0.018, tray_x - 0.047 - k * 0.018, io_y - 0.003, io_y + 0.003, H - 0.0005, H + 0.0002, m['Hole_Black'], root)
        box(f'IO_USB_Tongue{k}', tray_x - 0.0585 - k * 0.018, tray_x - 0.0485 - k * 0.018, io_y - 0.0008, io_y + 0.0008, H, H + 0.0003,
            m['USB3_Blue'], root)
    box('IO_TypeC', tray_x - 0.1, tray_x - 0.091, io_y - 0.0016, io_y + 0.0016, H - 0.0005, H + 0.0002, m['Hole_Black'], root)
    cyl('IO_Audio', (tray_x - 0.112, io_y, H), 0.0025, 0.0012, 'Z', m['Silver'], root, verts=16)
    # ---- mount points ----
    empty('Mount_Motherboard', mb, (0, 0, -math.pi / 2))
    empty('Mount_PSU', (0.0, D / 2 - wall - 0.002 - 0.072, floor_z + 0.004 + 0.086), (math.pi, 0, 0))
    rad_x = min(tray_x - 0.03, -W / 2 + 0.012 + 0.122)
    empty('Mount_Radiator', (rad_x, 0.0, top_z - 0.003 - 0.028), (math.pi / 2, 0, -math.pi / 2))
    return {'view': (-1.3, -1.2, 0.8), 'hide': ('Glass',)}


# --------------------------------------------------------------------------- liquid cooler


def build_aio(job):
    white = job.get('white')
    m = Mats({
        'AIO_Black': (pick(job, '#17181a', '#eeeff1'), 0.3, 0.5),
        'AIO_White': ('#f2f2f2', 0.0, 0.5),
        'AIO_Radiator_Fins': (pick(job, '#232427', '#e3e4e6'), 0.7, 0.45),
        'AIO_Fan_Blades_Frosted': (pick(job, '#2a2b2e', '#f6f6f6'), 0.0, 0.35),
        'AIO_Gloss_Black': (pick(job, '#0b0b0c', '#f3f3f3'), 0.3, 0.15),
        'AIO_Silver_Brushed': ('#bfc3c8', 1.0, 0.3),
        'AIO_Copper': ('#c27b45', 1.0, 0.3),
        'AIO_Screw_Dark': ('#2b2d31', 0.8, 0.4),
        'AIO_RGB_Plates': ('#d9e6ff', 0.0, 0.3, 1.5) if job.get('argb') else (pick(job, '#1a1a1a', '#f0f0f0'), 0.0, 0.5),
        'AIO_Screen_Galaxy': ('#16213e', 0.1, 0.1, 0.6),
        'AIO_UI_White': ('#ffffff', 0.0, 0.4, 1.0),
        'Fan_Hub_Cap': ('#9aa0a8', 0.9, 0.25),
        'Screw': ('#2b2d31', 0.8, 0.4),
    }, job.get('materials'))
    root = empty('AIO_Root')
    # ---- pump ----
    # The head's face lies in XZ, facing -Y; in the PC local Z is up and X across, so a
    # wide (rectangular) head is long along X, and the screen reads along X.
    pump = empty('Pump', parent=root)
    shape = job.get('pump_shape', 'round')
    top = job.get('pump_top') or ('lcd' if job.get('lcd') else 'rgb')
    R = 0.031
    if shape == 'square':
        HX, HZ, RC = 0.072, 0.072, 0.009          # outline along X and Z, corner radius
    elif shape == 'rectangle':
        HX, HZ, RC = 0.096, 0.066, 0.008
    else:
        HX = HZ = 2 * R
        RC = R

    def slab(name, grow, y0, y1, mat, parent, inset_r=None):
        """The head's outline (grown by `grow`) extruded between y0 and y1."""
        if shape == 'round':
            return cyl(name, (P.x, (y0 + y1) / 2, P.z), R + grow, abs(y1 - y0), 'Y', mat, parent, verts=64)
        r = RC + grow if inset_r is None else inset_r
        return prism(name, rounded_rect(HX + 2 * grow, HZ + 2 * grow, max(r, 0.0005), P.x, P.z, steps=6), y0, y1, 'Y', mat, parent)

    cyl('Pump_Base_Ring', (P.x, 0.020, P.z), R - 0.002, 0.004, 'Y', m['AIO_Silver_Brushed'], pump, verts=48)
    cyl('Pump_Cold_Plate', (P.x, 0.0222, P.z), 0.019, 0.0006, 'Y', m['AIO_Copper'], pump, verts=40)
    if shape == 'round':
        body = cyl('Pump_Body', (P.x, 0.005, P.z), R, 0.026, 'Y', m['AIO_Gloss_Black'], pump, verts=64)
        for k in range(4):
            torus(f'Pump_Rib{k}', (P.x, -0.005 + k * 0.0055, P.z), R + 0.0002, 0.0006, 'Y', m['AIO_Silver_Brushed'], pump, segs=48)
        bevel(body, 0.0015, 3)
    else:
        # a round pump under a square head: the head overhangs a slimmer housing
        cyl('Pump_Housing', (P.x, 0.010, P.z), R - 0.001, 0.018, 'Y', m['AIO_Gloss_Black'], pump, verts=64)
        body = slab('Pump_Body', 0.0, -0.008, 0.004, m['AIO_Gloss_Black'], pump)
        bevel(body, 0.0015, 3)
        trim = slab('Pump_Trim', 0.0006, 0.0015, 0.0028, m['AIO_Silver_Brushed'], pump)
        # side light bars along the long edges
        for sz in (-1, 1):
            box(f'Pump_Side_Light{"LR"[sz > 0]}', P.x - HX / 2 + RC, P.x + HX / 2 - RC, -0.0065, -0.0015,
                P.z + sz * (HZ / 2 + 0.0002) - 0.0006, P.z + sz * (HZ / 2 + 0.0002) + 0.0006, m['AIO_RGB_Plates'], pump)
    for k in range(4):
        a = math.radians(45 + 90 * k)
        cyl(f'Pump_Bracket{k}', (P.x + math.cos(a) * 0.036, 0.019, P.z + math.sin(a) * 0.036), 0.004, 0.003, 'Y', m['AIO_Screw_Dark'], pump, verts=16)
    # tube fittings on the -X side (they end up on top of the pump in the PC)
    edge = P.x - (R if shape == 'round' else HX / 2)
    fy = 0.004 if shape == 'round' else 0.010
    for i, z in enumerate((0.0548, 0.0733), start=1):
        cyl(f'Fitting{i}', (edge - 0.004, fy, z), 0.0055, 0.012, 'X', m['AIO_Gloss_Black'], pump, verts=24)
        torus(f'Fitting_Ring{i}', (edge - 0.008, fy, z), 0.0055, 0.0009, 'X', m['AIO_Silver_Brushed'], pump, segs=24)
        empty(f'Tube_Pump_{i}', (min(0.212, edge - 0.009), fy, z), parent=pump)
    # ---- cap / screen ----
    screen = empty('Screen', parent=root)
    cap = slab('Screen_Bezel', 0.001, -0.011, -0.008, m['AIO_Gloss_Black'], screen)
    bevel(cap, 0.001, 2)
    face_w = (HX if shape != 'round' else 2 * R) - 0.01   # readable width, across the PC
    if top == 'lcd':
        if shape == 'round':
            cyl('Screen_Panel', (P.x, -0.0112, P.z), R - 0.004, 0.0006, 'Y', m['AIO_Screen_Galaxy'], screen, verts=64)
            torus('Screen_Ring', (P.x, -0.0112, P.z), R - 0.006, 0.0007, 'Y', m['AIO_UI_White'], screen, segs=64)
        else:
            prism('Screen_Panel', rounded_rect(HX - 0.008, HZ - 0.008, max(RC - 0.004, 0.002), P.x, P.z, steps=6),
                  -0.0115, -0.0109, 'Y', m['AIO_Screen_Galaxy'], screen)
            # a simple dashboard: two gauges and a strip, like the stock themes
            for j, dx in enumerate((-0.25, 0.25) if shape == 'rectangle' else (0.0,)):
                torus(f'Screen_Gauge{j}', (P.x + dx * HX, -0.0117, P.z + 0.004), min(HX, HZ) * 0.22, 0.0008, 'Y', m['AIO_UI_White'], screen, segs=48)
            box('Screen_Strip', P.x - HX / 2 + 0.010, P.x + HX / 2 - 0.010, -0.0118, -0.0115,
                P.z - HZ / 2 + 0.008, P.z - HZ / 2 + 0.010, m['AIO_RGB_Plates'], screen)
        tx = P.x - 0.25 * HX if shape == 'rectangle' else P.x
        text('Screen_Temp', job.get('screen_text', '42°C'), 0.012, (tx, -0.0120, P.z + 0.004), m['AIO_UI_White'], screen,
             rot=FACE['-Y'], max_w=min(0.04, face_w * 0.3 if shape == 'rectangle' else face_w * 0.5), max_h=0.014, extrude=0.00005)
    elif top == 'rgb':
        if shape == 'round':
            torus('Screen_RGB_Ring', (P.x, -0.0112, P.z), R - 0.003, 0.0016, 'Y', m['AIO_RGB_Plates'], screen, segs=64)
            cyl('Screen_Cap_Face', (P.x, -0.0111, P.z), R - 0.0055, 0.0006, 'Y', m['AIO_Gloss_Black'], screen, verts=64)
        else:
            prism('Screen_RGB_Ring', rounded_rect(HX - 0.004, HZ - 0.004, max(RC - 0.002, 0.002), P.x, P.z, steps=6),
                  -0.0114, -0.0110, 'Y', m['AIO_RGB_Plates'], screen)
            prism('Screen_Cap_Face', rounded_rect(HX - 0.010, HZ - 0.010, max(RC - 0.005, 0.002), P.x, P.z, steps=6),
                  -0.0117, -0.0113, 'Y', m['AIO_Gloss_Black'], screen)
    else:
        slab('Screen_Cap_Face', -0.002, -0.0113, -0.0109, m['AIO_Gloss_Black'], screen)
    if top != 'lcd' and job.get('brand'):
        text('Screen_Logo', job['brand'], 0.009, (P.x, -0.0120, P.z), m['AIO_UI_White'], screen, rot=FACE['-Y'],
             max_w=min(0.042, face_w * 0.7), max_h=0.012, extrude=0.00005)
    # ---- radiator ----
    rad = empty('Radiator', parent=root)
    n = job.get('fans', 2)
    size = job.get('fan_size', 0.12)
    half = n * size / 2 + 0.002
    T = 0.027
    Hh = size + 0.002
    core = box('Radiator_Core', -half, half, 0.001, T, 0.004, Hh - 0.004, m['AIO_Radiator_Fins'], rad)
    # flat tubes with fins between them: cut thin slots so the core reads as fins
    cuts = []
    z = 0.006
    while z < Hh - 0.008:
        cuts.append(box('cut', -half + 0.002, half - 0.002, -0.001, T + 0.001, z, z + 0.0055, None, rad))
        z += 0.0085
    boolean(core, cuts)
    fins = box('Radiator_Core_Fins', -half + 0.002, -half + 0.0023, 0.0015, T - 0.0005, 0.006, Hh - 0.008, m['AIO_Radiator_Fins'], rad)
    array(fins, int((2 * half - 0.004) / 0.0016), (0.0016, 0, 0))
    for name, z0, z1 in (('Radiator_Rail_Bottom', 0.0, 0.004), ('Radiator_Rail_Top', Hh - 0.004, Hh)):
        r = box(name, -half, half, 0.0, T, z0, z1, m['AIO_Black'], rad)
        bevel(r, 0.0006, 1)
    for sx, name in ((-1, 'Radiator_Tank_Left'), (1, 'Radiator_Tank_Right')):
        t = box(name, sx * half if sx > 0 else -half - 0.021, half + 0.021 if sx > 0 else -half, -0.001, T + 0.001, 0.0, Hh, m['AIO_Black'], rad)
        bevel(t, 0.002, 2)
    if job.get('brand'):
        text('Radiator_Brand', job['brand'], 0.008, (0.0, T / 2, Hh + 0.0001), m['AIO_UI_White'], rad,
             rot=FACE['+Z'], max_w=half, max_h=0.014, extrude=0.0001)
    for i, frac in enumerate((0.0783 / 0.122, 0.0958 / 0.122), start=1):
        z = Hh * frac
        cyl(f'Radiator_Barb{i}', (half + 0.021 + 0.0035, 0.0135, z), 0.0045, 0.007, 'X', m['AIO_Black'], rad, verts=20)
        empty(f'Tube_Rad_{i}', (half + 0.021 + 0.0013, 0.0135, z), parent=rad)
    for k in range(n):
        cxk = -half + 0.002 + size * (k + 0.5)
        case_fan(f'Fan_{k + 1}', (cxk, -0.0135, Hh / 2), size, 'Y', 0.025, m, rad, frame='AIO_Black', blades='AIO_Fan_Blades_Frosted',
                 hub='AIO_Black', light='AIO_RGB_Plates' if job.get('argb') else None, front_sign=-1)
    return {'view': (0.6, -1.4, 0.9)}


# --------------------------------------------------------------------------- air cooler
def build_air(job):
    white = job.get('white')
    m = Mats({
        'AIR_Fins': (pick(job, '#9ea3a9', '#e9eaec'), 0.85, 0.35),
        'AIR_Copper': ('#c27b45', 1.0, 0.3),
        'AIR_Nickel_Pipes': ('#c9cdd2', 1.0, 0.22),
        'AIR_Top_Cover': (pick(job, '#141517', '#f1f2f3'), 0.4, 0.35),
        'AIR_Fan_Frame': (pick(job, '#141414', '#f2f2f2'), 0.0, 0.5),
        'AIR_Fan_Blades': (pick(job, '#1c1c1c', '#f6f6f6'), 0.0, 0.4),
        'AIR_RGB': ('#d9e6ff', 0.0, 0.3, 1.5) if job.get('argb') else (pick(job, '#1d1d1f', '#f0f0f0'), 0.0, 0.5),
        'AIR_Screen': ('#0f1a33', 0.1, 0.1, 0.8),
        'AIR_Screen_UI': ('#7fd4ff', 0.0, 0.3, 2.0),
        'Fan_Rubber': (pick(job, '#2a2b2e', '#b9bcc1'), 0.0, 0.9),
        'AIR_Print': (pick(job, '#e8e8e8', '#2a2a2a'), 0.0, 0.5),
        'Fan_Hub_Cap': ('#9aa0a8', 0.9, 0.25),
        'Screw': ('#2b2d31', 0.8, 0.4),
    }, job.get('materials'))
    root = empty('AirCooler_Root')
    Hc = job.get('height', 0.155)
    towers = job.get('towers', 1)
    fans = job.get('fans', 1)
    pipes_n = job.get('pipes', 4)
    base_y = 0.022
    width = 0.125                              # along X (vertical in the PC)
    depth = 0.05 if towers == 1 else 0.048     # along Z per tower (the airflow)
    gap = 0.0 if towers == 1 else 0.03
    stack_y0 = base_y - 0.04                   # fins start above the RAM
    stack_y1 = base_y - Hc + 0.009
    zs = [P.z] if towers == 1 else [P.z - (depth + gap) / 2, P.z + (depth + gap) / 2]
    # base: copper contact, nickel block, mounting bar
    box('Base_Contact', P.x - 0.02, P.x + 0.02, base_y - 0.0012, base_y, P.z - 0.02, P.z + 0.02, m['AIR_Copper'], root)
    blk = box('Base_Block', P.x - 0.021, P.x + 0.021, base_y - 0.012, base_y - 0.0012, P.z - 0.021, P.z + 0.021, m['AIR_Fins'], root)
    bevel(blk, 0.001, 1)
    box('Base_Bar', P.x - 0.004, P.x + 0.004, base_y - 0.016, base_y - 0.012, P.z - 0.042, P.z + 0.042, m['AIR_Top_Cover'], root)
    # in the PC the cooler's Z runs across and its X up: text on the top reads along Z
    from mathutils import Matrix
    along_z = Matrix(((0, -1, 0), (0, 0, -1), (1, 0, 0))).to_euler()
    for zt in zs:
        fin = box('Fins', P.x - width / 2, P.x + width / 2, stack_y0 - 0.0004, stack_y0, zt - depth / 2, zt + depth / 2, m['AIR_Fins'], root)
        array(fin, int((stack_y0 - stack_y1) / 0.0019), (0, -0.0019, 0))
        cov = prism('Top_Cover', rounded_rect(width + 0.002, depth + 0.002, 0.006, P.x, zt), stack_y1 - 0.006, stack_y1 + 0.0005, 'Y',
                    m['AIR_Top_Cover'], root)
        bevel(cov, 0.0012, 2)
        top_rgb = job.get('top_rgb', job.get('argb'))
        if top_rgb:
            for sz in (-1, 1):
                box(f'Top_RGB{"FB"[sz > 0]}', P.x - width / 2 + 0.006, P.x + width / 2 - 0.006, stack_y1 - 0.0064, stack_y1 - 0.0058,
                    zt + sz * (depth / 2 - 0.0032) - 0.00075, zt + sz * (depth / 2 - 0.0032) + 0.00075, m['AIR_RGB'], root)
        # the heat pipes' end caps poking through the top cover
        for k in range(pipes_n if not job.get('top_screen') else 0):
            px = P.x - 0.018 + k * (0.036 / max(1, pipes_n - 1))
            for zz in (zt - depth * 0.28, zt + depth * 0.28):
                cyl(f'Pipe_Cap{k}', (px, stack_y1 - 0.0062, zz), 0.0032, 0.001, 'Y', m['AIR_Nickel_Pipes'], root, verts=16)
        if job.get('top_screen'):
            box('Top_Screen', P.x - 0.013, P.x + 0.013, stack_y1 - 0.0066, stack_y1 - 0.006, zt - depth * 0.4, zt + depth * 0.4, m['AIR_Screen'], root)
            text('Top_Screen_Temp', '42°C', 0.008, (P.x, stack_y1 - 0.0068, zt), m['AIR_Screen_UI'], root,
                 rot=tuple(along_z), max_w=0.03, max_h=0.01, extrude=0.00005)
        elif job.get('brand'):
            text('Top_Brand', job['brand'], 0.012, (P.x, stack_y1 - 0.0062, zt), m['AIR_Print'], root,
                 rot=tuple(along_z), max_w=depth * 0.8, max_h=width * 0.25, extrude=0.0002)
    # heat pipes: U-bends through the base and up through every tower
    for k in range(pipes_n):
        px = P.x - 0.018 + k * (0.036 / max(1, pipes_n - 1))
        za, zb = zs[0] - depth * 0.28, zs[-1] + depth * 0.28
        top_y = stack_y1 + 0.004 if job.get('top_screen') else stack_y1 - 0.003
        pts = [(px, top_y, za), (px, base_y - 0.03, za), (px, base_y - 0.007, za + 0.01), (px, base_y - 0.007, (za + zb) / 2),
               (px, base_y - 0.007, zb - 0.01), (px, base_y - 0.03, zb), (px, top_y, zb)]
        pipe(f'Heatpipe{k}', pts, 0.003, m['AIR_Nickel_Pipes'], root)
    # fans clipped to the tower faces, blowing towards -Z (the rear of the PC)
    fan_y = (stack_y0 + stack_y1) / 2
    places = [zs[-1] + depth / 2 + 0.0135]
    if fans >= 2:
        places.append(zs[0] - depth / 2 - 0.0135 if towers == 1 else P.z)
    fan_light = job.get('fan_rgb', job.get('argb'))
    for k, fz in enumerate(places[:fans]):
        case_fan(f'Fan{k + 1}', (P.x, fan_y, fz), 0.12, 'Z', 0.025, m, root, frame='AIR_Fan_Frame', blades='AIR_Fan_Blades',
                 hub='AIR_Fan_Frame', light='AIR_RGB' if fan_light else None, front_sign=1, pads=False)
        # wire fan clips hooking the fan to the fin stack
        for sx in (-1, 1):
            x = P.x + sx * 0.061
            zf = fz - 0.0125 if fz > P.z else fz + 0.0125
            pipe(f'Fan{k + 1}_Clip{"LR"[sx > 0]}', [(x, fan_y - 0.05, zf), (x, fan_y - 0.05, zf - (0.01 if fz > P.z else -0.01)),
                                                   (x, fan_y + 0.05, zf - (0.01 if fz > P.z else -0.01)), (x, fan_y + 0.05, zf)],
                 0.0006, m['AIR_Nickel_Pipes'], root)
    # spring-loaded mounting screws on the bar
    for sz in (-1, 1):
        cyl(f'Mount_Screw{"FB"[sz > 0]}', (P.x, base_y - 0.018, P.z + sz * 0.04), 0.0025, 0.004, 'Y', m['AIR_Nickel_Pipes'], root, verts=16)
    return {'view': (0.5, -1.4, 1.3)}


BUILDERS = {'cpu': build_cpu, 'ram': build_ram, 'ssd': build_ssd, 'psu': build_psu, 'board': build_board,
            'case': build_case, 'aio': build_aio, 'air': build_air}

for job in jobs:
    try:
        reset()
        info = BUILDERS[job['kind']](job) or {}
        export(job['out'])
        if PREVIEW and job.get('preview'):
            render_preview(job['preview'], info.get('view', (1.0, -1.6, 0.9)), hide=info.get('hide', ()))
        print('BUILT', job['id'], job['out'])
    except Exception as error:  # one broken product must not stop the rest
        import traceback
        traceback.print_exc()
        print('FAILED', job['id'], repr(error))
