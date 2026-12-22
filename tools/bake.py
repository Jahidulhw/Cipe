"""Offline diffuse lighting for the Phase 1 shell, including indirect bounces.

From the project root, run node tools/export-room.mjs and then
blender -b --factory-startup --python tools/bake.py
Optional arguments after -- are pixels per metre and sample count.
"""
import json
import sys
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[1]
data = json.loads((root / 'node_modules/.cache/room.json').read_text())
opts = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
density, samples = (int(opts[0]), int(opts[1])) if opts else (464, 48)
preview = 'preview' in opts
target = root / ('node_modules/.cache/preview' if preview else 'public/light')
target.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
if not preview and 'OPTIX' in {v[0] for v in prefs.get_device_types(bpy.context)}:
    prefs.compute_device_type = 'OPTIX'
    prefs.refresh_devices()
    if any(dev.type == 'OPTIX' for dev in prefs.devices):
        for dev in prefs.devices:
            dev.use = dev.type == 'OPTIX'
        scene.cycles.device = 'GPU'
scene.cycles.samples = samples
scene.cycles.use_adaptive_sampling = False
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 5
scene.cycles.sample_clamp_indirect = 8
scene.render.use_persistent_data = True
scene.render.image_settings.file_format = 'JPEG'
scene.render.image_settings.quality = 97
scene.view_settings.view_transform = 'Standard'
scene.render.dither_intensity = 0.7
print('Rendering with', scene.cycles.device, flush=True)


def triples(values):
    return list(zip(*[iter(values)] * 3))


def material(color, emitter=False, cloth=False):
    mat = bpy.data.materials.new('surface')
    if not mat.node_tree:
        mat.use_nodes = True
    nodes = mat.node_tree.nodes
    wire = mat.node_tree.links.new
    output = nodes.get('Material Output').inputs['Surface']
    if emitter:
        light = nodes.new('ShaderNodeEmission')
        light.inputs['Color'].default_value = (*color, 1)
        wire(light.outputs[0], output)
        return mat

    # Trace the true paint, wood and textile colors for bounce light. On the
    # primary ray, use a grey card so Three can supply the detailed albedo.
    path = nodes.new('ShaderNodeLightPath')
    mix = nodes.new('ShaderNodeMixRGB')
    wire(path.outputs['Is Camera Ray'], mix.inputs[0])
    mix.inputs[1].default_value = (*color, 1)
    mix.inputs[2].default_value = (0.32, 0.32, 0.32, 1)
    occlusion = nodes.new('ShaderNodeAmbientOcclusion')
    occlusion.inputs['Distance'].default_value = 0.19
    occlusion.samples = 4
    wire(mix.outputs[0], occlusion.inputs['Color'])
    contact = nodes.new('ShaderNodeMixRGB')
    contact.inputs[0].default_value = 0.78
    wire(mix.outputs[0], contact.inputs[1])
    wire(occlusion.outputs['Color'], contact.inputs[2])
    diffuse = nodes.new('ShaderNodeBsdfDiffuse')
    wire(contact.outputs[0], diffuse.inputs['Color'])
    result = diffuse.outputs[0]
    if cloth:
        through = nodes.new('ShaderNodeBsdfTranslucent')
        through.inputs['Color'].default_value = (0.00125, 0.00125, 0.00115, 1)
        both = nodes.new('ShaderNodeAddShader')
        wire(result, both.inputs[0])
        wire(through.outputs[0], both.inputs[1])
        result = both.outputs[0]
    wire(result, output)
    return mat


objects = []
for item in data['meshes']:
    mesh = bpy.data.meshes.new(item['name'] or 'trim')
    coords = triples(item['positions'])
    mesh.from_pydata(coords, [], triples(item['indices'] or range(len(coords))))
    mesh.update()
    mesh.normals_split_custom_set_from_vertices(triples(item['normals']))
    if item['name'] == 'bulb':
        # The fan ring has about twice the surface of the old dome diffuser.
        # Halve its radiance so the room keeps the same total light.
        mat = material((56, 50, 44), emitter=True)
    else:
        mat = material(item['color'], cloth=item['name'] == 'curtain')
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(mesh.name, mesh)
    scene.collection.objects.link(obj)
    objects.append((obj, item['projection']))

# Only diffuse sky light reaches the room through the closed curtain.
window = data['windowCover']
x = data['room']['width'] / 2 - 0.012
z = window['z']
r = window['width'] / 2
low = window['lift'] + window['heightScale'] * 0.64
high = window['lift'] + window['heightScale'] * 2.05
mesh = bpy.data.meshes.new('daylight')
mesh.from_pydata([(x, low, z - r), (x, low, z + r), (x, high, z + r),
                  (x, high, z - r)], [], [(0, 1, 2, 3)])
mesh.materials.append(material((26, 31, 40), emitter=True))
source = bpy.data.objects.new('daylight', mesh)
scene.collection.objects.link(source)
source.visible_camera = False

cam = bpy.data.cameras.new('projection')
cam.type = 'ORTHO'
camera = bpy.data.objects.new('projection', cam)
scene.collection.objects.link(camera)
scene.camera = camera
for name, view in data['views'].items():
    for obj, receiver in objects:
        obj.visible_camera = receiver == name
    right, up = Vector(view['right']), Vector(view['up'])
    normal = right.cross(up)
    camera.matrix_world = Matrix.Translation(Vector(view['center']) + normal * 0.5) @ (
        Matrix([right, up, normal]).transposed().to_4x4())
    cam.ortho_scale = max(view['width'], view['height'])
    scene.render.resolution_x = round(view['width'] * density)
    scene.render.resolution_y = round(view['height'] * density)
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(target / (name + '.jpg'))
    bpy.ops.render.render(write_still=True)
