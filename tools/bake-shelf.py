"""Bake soft contact shadows for the static shelf. Run in Blender from the project root."""
import math
from pathlib import Path
from struct import iter_unpack, unpack_from
from subprocess import check_output
from mathutils import Vector
from mathutils.bvhtree import BVHTree

data = memoryview(check_output(['node', 'tools/export-shelf.mjs']))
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
    return round(255*(1-total/samples))

cache = {}
result = bytearray(data[:4])
for point, normal in zip(vertices, normals):
    key = (point, normal)
    if key not in cache:
        cache[key] = visibility(point, normal)
    result.append(cache[key])
Path('public/light/shelf.bin').write_bytes(result)
print(f'Baked {count} vertices for shelf {stamp}.')
