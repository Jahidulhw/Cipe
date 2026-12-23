"""Build the character with Blender in background mode from the project root."""
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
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
output = HERE.parents[1] / "public/models/cipe.glb"
bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB',
                          export_animations=False, export_skins=True,
                          export_def_bones=False, export_yup=True,
                          export_image_format='AUTO', export_extras=True)
