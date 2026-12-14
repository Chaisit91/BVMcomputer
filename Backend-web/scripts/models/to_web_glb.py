"""Convert one product 3D model into the web-ready .glb the storefront's 3D build view loads.

Run with Blender (Python embedded in a .blend never runs: --disable-autoexec):
  blender -b --disable-autoexec <in.blend> --python to_web_glb.py -- <category> <out.glb>
  blender -b --disable-autoexec --python to_web_glb.py -- <category> <out.glb> --import <in.glb|.gltf|.fbx|.obj>

Backend-web runs it on every model an admin uploads (src/modules/product-model-asset/
modelConversion.ts); `npm run models:convert` runs it for models already stored.

What it does
- Drops scene-only objects (cameras, lights, Camera_Target).
- Bakes procedural colours (gradients, ramps, noise) into textures; glTF can't carry them.
- Turns text/curve objects into meshes so they survive the glTF export.
- category-specific clean-up for the current test models:
    storage        : keeps one SSD (drops the "*_Back" display copy)
    liquid_cooler  : splits into "Pump", "Screen" and "Radiator" groups (each is
                     mounted on its own) and replaces the rigid tubes with
                     Tube_Pump_1/2 + Tube_Rad_1/2 anchor points; the viewer
                     draws the tubes between them.
    ram            : nothing to do: each stick (RAM_Stick_1, RAM_Stick_2) is
                     mounted in its own slot by the viewer.
- Host models get Mount_* empties (where a part's file origin goes; for a split
  part, where that piece's file origin goes), unless the modeller already added
  their own Mount_* of that name:
    case        : Mount_Motherboard, Mount_PSU, Mount_Radiator
    motherboard : Mount_CPU, Mount_Cooler, Mount_Cooler_Screen, Mount_RAM,
                  Mount_RAM_2, Mount_PCIe, Mount_M2
  The default placements below are measured from the reference build the shop
  assembled by hand in Blender (completedcom1.blend: every test model placed in
  the HYTE-style test case), so the web build matches it (metres, Blender Z-up).
  A new model drawn in the same orientation as its test model mounts the same way.
"""
import sys
import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
category, out_path = argv[0], argv[1]

if '--import' in argv:
    source = argv[argv.index('--import') + 1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ext = source.lower().rsplit('.', 1)[-1]
    if ext in ('glb', 'gltf'):
        bpy.ops.import_scene.gltf(filepath=source)
    elif ext == 'fbx':
        bpy.ops.import_scene.fbx(filepath=source)
    elif ext == 'obj':
        bpy.ops.wm.obj_import(filepath=source)
    else:
        raise SystemExit(f'unsupported model format: .{ext}')


def placement(*rows):
    """A mount: three rows of [rotation | translation] (part file -> host file)."""
    m = Matrix.Identity(4)
    for r, row in enumerate(rows):
        for c, v in enumerate(row):
            m[r][c] = v
    return m


# Measured from the reference build (see above). Board file: PCB in the XZ plane,
# components toward -Y, IO edge at -X. Case file: glass at -X, rear at +Y.
BOARD_MOUNTS = {
    'Mount_CPU': placement((1, 0, 0, -0.0003), (0, 0, -1, -0.003), (0, 1, 0, 0.211)),           # in the socket
    'Mount_Cooler': placement((0, 0, 1, -0.0643), (0, 1, 0, -0.0326), (-1, 0, 0, 0.466)),       # pump on the CPU
    'Mount_Cooler_Screen': placement((1, 0, 0, -0.2553), (0, 1, 0, -0.0326), (0, 0, 1, 0.147)),  # pump-top screen
    'Mount_RAM': placement((0, -1, 0, 0.0652), (0, 0, -1, -0.003), (1, 0, 0, 0.206)),           # DIMM slot 1
    'Mount_RAM_2': placement((0, -1, 0, 0.0952), (0, 0, -1, -0.003), (1, 0, 0, 0.206)),         # DIMM slot 2
    'Mount_PCIe': placement((1, 0, 0, 0.0197), (0, 0, -1, -0.0131), (0, 1, 0, 0.1045)),         # top PCIe x16 slot
    'Mount_M2': placement((1, 0, 0, -0.0493), (0, 0, -1, -0.0035), (0, 1, 0, 0.009)),           # M.2 below the PCIe slots
}
CASE_MOUNTS = {
    'Mount_Motherboard': placement((0, 1, 0, 0.042), (-1, 0, 0, 0.0657), (0, 0, 1, 0.06)),      # on the tray, IO at the rear
    'Mount_PSU': placement((0, 0, 1, 0.053), (0, -1, 0, 0.13), (1, 0, 0, 0.123)),               # rear chamber
    'Mount_Radiator': placement((0, 0, -1, -0.013), (-1, 0, 0, 0), (0, 1, 0, 0.42)),            # top of the case
}


def delete(objs):
    for o in list(objs):
        bpy.data.objects.remove(o, do_unlink=True)


def subtree(o):
    return [o, *o.children_recursive]


# ---- scene-only objects ----
delete(o for o in bpy.data.objects if o.type in ('CAMERA', 'LIGHT') or o.name.startswith('Camera_Target'))


def add_empty(name, matrix=None, location=None, parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    if parent:
        e.parent = parent
    if matrix is not None:
        e.matrix_world = matrix
    elif location is not None:
        e.location = location
    return e


def center(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    return sum(pts, Vector()) / len(pts)


# ---- category clean-up for the test models ----
if category == 'storage':
    backs = [o for o in bpy.data.objects if o.name.endswith('_Back') and o.type == 'EMPTY']
    fronts = [o for o in bpy.data.objects if o.name.endswith('_Front') and o.type == 'EMPTY']
    if backs and fronts:
        for b in backs:
            delete(subtree(b))

if category == 'liquid_cooler':
    tubes = [o for o in bpy.data.objects if o.name.startswith('Tube_') and o.type == 'CURVE']
    root = next((o for o in bpy.data.objects if o.name.endswith('_Root')), None)
    pump = add_empty('Pump', parent=root)
    screen = add_empty('Screen', parent=root)
    radiator = add_empty('Radiator', parent=root)
    screen_parts = ('LCD', 'UI_', 'Bracket', 'Back_Frame', 'RGB_Plate', 'RGB_Separator', 'Screen_')
    for o in [o for o in bpy.data.objects if o.parent == root and o not in (pump, screen, radiator) and o not in tubes]:
        mw = o.matrix_world.copy()
        if o.name.startswith(('Radiator', 'Fan_')):
            o.parent = radiator
        elif o.name.startswith(screen_parts):
            o.parent = screen
        else:
            o.parent = pump
        o.matrix_world = mw
    if not screen.children:
        delete([screen])
    # Tube ends: the pump fittings and the radiator barbs (two each, top and bottom).
    for group, prefix, names in ((pump, 'Tube_Pump', ('Fittings_Black', 'Fittings_Silver')), (radiator, 'Tube_Rad', ('Radiator_Barbs',))):
        parts = [bpy.data.objects[n] for n in names if n in bpy.data.objects]
        if not parts:
            continue
        c = center(parts)
        zs = [(o.matrix_world @ Vector(v)).z for o in parts for v in o.bound_box]
        lo, hi = min(zs), max(zs)
        for i, z in enumerate((lo + (hi - lo) * 0.25, lo + (hi - lo) * 0.75), start=1):
            add_empty(f'{prefix}_{i}', matrix=Matrix.Translation((c.x, c.y, z)), parent=None).parent = group
            e = bpy.data.objects[f'{prefix}_{i}']
            e.matrix_world = Matrix.Translation((c.x, c.y, z))
    delete(tubes)

# ---- text and curves -> meshes ----
for o in [o for o in bpy.data.objects if o.type in ('FONT', 'CURVE')]:
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')


# ---- procedural colours -> baked textures ----
# glTF can't carry Blender's procedural shaders (gradients, colour ramps, noise...): a
# material whose colour comes from one exports as plain white. Such materials get
# their colour baked (Cycles) into a small image on a fresh UV map, and the material
# is rewired to that image, as base colour and (when it glowed) as emission.
BAKE_SIZE = 256


def principled(mat):
    return next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)


def surface_node(mat):
    out = next((n for n in mat.node_tree.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None) \
        or next((n for n in mat.node_tree.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    links = out.inputs['Surface'].links if out else []
    return links[0].from_node if links else None


def needs_bake(mat):
    if not mat or not mat.use_nodes:
        return False
    kinds = {n.type for n in mat.node_tree.nodes}
    if 'BSDF_TRANSPARENT' in kinds:  # glass / see-through mesh: the viewer handles those
        return False
    surface = surface_node(mat)
    if surface is None:
        return False
    if surface.type != 'BSDF_PRINCIPLED':
        return True
    b = surface
    return b.inputs['Base Color'].is_linked or b.inputs['Emission Color'].is_linked


def emission_strength(mat):
    b = principled(mat)
    s = b.inputs.get('Emission Strength') if b else None
    return float(s.default_value) if s and not s.is_linked else 0.0


def image_node(mat, name):
    """A new image node (on the BakeUV map) made the active node: Cycles bakes into it."""
    nodes = mat.node_tree.nodes
    img = bpy.data.images.new(name, BAKE_SIZE, BAKE_SIZE)
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = img
    uv = nodes.new('ShaderNodeUVMap')
    uv.uv_map = 'BakeUV'
    mat.node_tree.links.new(uv.outputs['UV'], tex.inputs['Vector'])
    for n in nodes:
        n.select = False
    tex.select = True
    nodes.active = tex
    return tex


def bake_object(obj, slots, kind):
    """One bake of `obj`: each slot in `slots` gets its own image; every other slot a throw-away one
    (Cycles needs an active image in every material of the object). Returns {slot index: image node}."""
    out, scratch = {}, []
    for i, slot in enumerate(obj.material_slots):
        if not slot.material:
            continue
        tex = image_node(slot.material, f'{obj.name}_{i}_{kind}')
        if i in slots:
            out[i] = tex
        else:
            scratch.append((slot.material, tex))
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if kind == 'EMIT':
        bpy.ops.object.bake(type='EMIT', margin=4, use_clear=True)
    else:
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=4, use_clear=True)
    for mat, tex in scratch:
        img = tex.image
        mat.node_tree.nodes.remove(tex)
        bpy.data.images.remove(img)
    for tex in out.values():
        tex.image.pack()
    return out


def add_bake_uv(obj):
    layer = obj.data.uv_layers.new(name='BakeUV')
    obj.data.uv_layers.active = layer
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')


by_object = {}
for o in bpy.data.objects:
    if o.type != 'MESH' or not len(o.data.polygons):
        continue
    slots = [i for i, slot in enumerate(o.material_slots) if needs_bake(slot.material)]
    if slots:
        by_object[o] = slots

if by_object:
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 1
    count = 0
    for o, slots in by_object.items():
        o.data = o.data.copy()  # a mesh shared with other objects keeps its own UVs/materials
        # Every material on this object becomes its own copy, so baking never edits another object's.
        # Set on the (already copied) mesh, not the object: the glTF export of a mesh with
        # modifiers reads the mesh's materials.
        for i, slot in enumerate(o.material_slots):
            if slot.material:
                mat = slot.material.copy()
                slot.link = 'DATA'
                o.data.materials[i] = mat
        add_bake_uv(o)
        lit = [i for i in slots if surface_node(o.material_slots[i].material).type == 'BSDF_PRINCIPLED']
        glowing = [i for i in slots if i not in lit]
        if lit:
            for i, tex in bake_object(o, lit, 'COLOR').items():
                mat = o.material_slots[i].material
                b = principled(mat)
                glow = b.inputs['Emission Color'].is_linked or emission_strength(mat) > 0
                mat.node_tree.links.new(tex.outputs['Color'], b.inputs['Base Color'])
                if glow:
                    mat.node_tree.links.new(tex.outputs['Color'], b.inputs['Emission Color'])
                    # Strong glow (Blender scenes use 3-8) washes the baked colours out to white
                    # on screen; at 1 the RGB colours stay visible while still lit.
                    strength = b.inputs['Emission Strength']
                    if strength.is_linked:
                        mat.node_tree.links.remove(strength.links[0])
                    strength.default_value = 1.0
        if glowing:
            # e.g. an emission/add-shader screen: bake what it emits and show that as a glowing surface.
            for i, tex in bake_object(o, glowing, 'EMIT').items():
                mat = o.material_slots[i].material
                nodes, links = mat.node_tree.nodes, mat.node_tree.links
                new = nodes.new('ShaderNodeBsdfPrincipled')
                new.inputs['Base Color'].default_value = (0, 0, 0, 1)
                new.inputs['Emission Strength'].default_value = 1.0
                links.new(tex.outputs['Color'], new.inputs['Emission Color'])
                out = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
                links.new(new.outputs['BSDF'], out.inputs['Surface'])
        count += len(slots)
    print('BAKED', count, 'material slot(s) on', len(by_object), 'object(s)')

# ---- mount points on hosts ----
mounts = BOARD_MOUNTS if category == 'motherboard' else CASE_MOUNTS if category == 'case' else {}
for name, matrix in mounts.items():
    if name not in bpy.data.objects:
        add_empty(name, matrix=matrix)

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format='GLB',
    export_yup=True,
    export_apply=True,
    export_cameras=False,
    export_lights=False,
    export_extras=False,
)
print('EXPORTED', out_path)
