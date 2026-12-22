"""Bake the shelf by default, or pass -- desk or -- dresser."""
import math
import sys
from pathlib import Path
from struct import iter_unpack, unpack_from
from subprocess import check_output
from mathutils import Vector
from mathutils.bvhtree import BVHTree

model = sys.argv[-1] if sys.argv[-1] in ('desk', 'dresser') else 'shelf'
data = memoryview(check_output(['node', 'tools/export-shelf.mjs', model]))
stamp, count = unpack_from('<II', data)
vertices = list(iter_unpack('<fff', data[8:8+count*12]))
normals = iter_unpack('<fff', data[8+count*12:8+count*24])
faces = list(iter_unpack('<III', data[8+count*24:]))
tree = BVHTree.FromPolygons(vertices, faces, all_triangles=True)

# Cosine-weighted hemisphere at each vertex. A near occluder blocks more
# indirect light than a distant one. Cache coincident vertices at UV seams.
samples = 64
directions = []
for i in range(samples):
    radius = math.sqrt((i+0.5)/samples)
    angle = i*2.39996323
    directions.append(Vector((radius*math.cos(angle), radius*math.sin(angle), math.sqrt(1-radius**2))))

def visibility(point, normal):
    n = Vector(normal)
    if n.length < 0.5:
        return 160
    origin = Vector(point) + 0.00045*n
    basis = n.to_track_quat('Z','Y').to_matrix()
    total = 0
    for direction in directions:
        ray = basis @ direction
        distance = tree.ray_cast(origin, ray, 0.4)[3]
        if distance is not None:
            total += math.exp(-distance*7.4)
    light = 1-total/samples
    if model in ('desk', 'dresser') and normal[1] > 0.99:
        # Soft light from the front of the desk. Weight the upper half
        # of the hemisphere more heavily on horizontal surfaces.
        shadow = 0
        for direction in directions[::4]:
            ray = Vector((0.45*direction.x-0.12, 1, 0.54+0.45*direction.y))
            distance = tree.ray_cast(origin, ray, 0.45)[3]
            if distance is not None:
                shadow += math.exp(-distance*5)
        light *= 1-0.47*shadow/(samples/4)
    return round(255*light)

cache = {}
result = bytearray(data[:4])
for point, normal in zip(vertices, normals):
    key = (point, normal)
    if key not in cache:
        cache[key] = visibility(point, normal)
    result.append(cache[key])
Path(f'public/light/{model}.bin').write_bytes(result)
print(f'Baked {count} vertices for {model} {stamp}.')
