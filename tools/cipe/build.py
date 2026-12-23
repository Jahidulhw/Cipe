"""Build the character with Blender in background mode from the project root."""
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from base import WORK
from human import human, settle_head
from hair import hair
from outfit import cardigan, shirt, trousers
from headset import headset

bpy.ops.wm.read_factory_settings(use_empty=True)
rig, points, weights, bones = human()
hair(rig)
shirt(rig)
cardigan(rig)
trousers(rig, points, weights)
headset(rig)
settle_head(rig)
assert len(rig.data.bones) == 163
triangles=sum(len(o.data.loop_triangles) for o in rig.children if o.type=='MESH')
if triangles>=150000:
    raise ValueError(f'Character exceeds budget with {triangles:,} triangles')
print(f'Character total {triangles:,} triangles')
output = HERE.parents[1] / "public/models/cipe.glb"
result=bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB',
                                 export_animations=False, export_skins=True,
                                 export_def_bones=False, export_yup=True,
                                 export_image_format='AUTO')
if 'FINISHED' not in result:
    raise RuntimeError('Could not export Cipe')
if '--blend' in sys.argv:
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK/'Cipe-standing.blend'),compress=True)
