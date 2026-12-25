"""blender -b -t 4 --factory-startup -P tools/bake-eco-trees.py

Four original Eco trees. The round masses are closed meshes. Each spray of
folded leaves grows from an actual face of a mass. Store the clump centre
for the storm animation, and two lighting weights in the unused leaf UVs.
"""
import math
import random
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parents[1] / 'public/bay/trees.glb'
up = Vector((0, 0, 1))
rand = random.Random(17112)
vary = rand.uniform


def radial(angle):
    return Vector((math.cos(angle), math.sin(angle), 0))


class Part:
    def __init__(self):
        self.points, self.faces, self.uv, self.centres = [], [], [], []

    def vertex(self, p, u, v, centre=None):
        self.points.append(p)
        self.uv.append((u, 1 - v))
        if centre is not None:
            # Custom glTF attributes, unlike positions, are not rotated to Y-up.
            self.centres.append((centre.x, centre.z, -centre.y))
        return len(self.points) - 1

    def finish(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.update()
        assert not mesh.validate()
        for face in mesh.polygons:
            face.use_smooth = True
        uv = mesh.uv_layers.new()
        for poly in mesh.polygons:
            # On a branch's closing quad go up to U=1, not back across the bark.
            seam = not self.centres and len(poly.vertices) == 4 and max(self.uv[i][0] for i in poly.vertices) > .8
            for loop in poly.loop_indices:
                u, v = self.uv[mesh.loops[loop].vertex_index]
                uv.data[loop].uv = (1 if seam and u == 0 else u, v)
        if self.centres:
            attr = mesh.attributes.new('_PIVOT', 'FLOAT_VECTOR', 'POINT')
            for value, xyz in zip(attr.data, self.centres):
                value.vector = xyz
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def bough(part, path, radii, sides):
    """Loft rings along the bent centreline, including a flared foot and end caps."""
    rings, length = [], 0
    cross = (path[-1] - path[0]).orthogonal().normalized()
    for i, (p, r) in enumerate(zip(path, radii)):
        if i:
            length += (p - path[i - 1]).length
        axis = (path[min(i + 1, len(path) - 1)] - path[max(0, i - 1)]).normalized()
        side = axis.cross(cross).normalized()
        cross = side.cross(axis)
        ring = []
        for j in range(sides):
            a = math.tau * j / sides
            ridge = 1 + .07 * math.sin(5 * a + i * .4)
            q = p + (cross * math.cos(a) + side * math.sin(a)) * r * ridge
            ring.append(part.vertex(q, j / sides, length * .66))
        if rings:
            for j in range(sides):
                part.faces.append((rings[-1][j-1], rings[-1][j], ring[j], ring[j-1]))
        rings.append(ring)
    part.faces.extend([rings[0][::-1], rings[-1]])


def sphere(detail):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    bm.verts.index_update()
    result = [v.co.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return result


small, rounder = sphere(1), sphere(2)


def spray(part, origin, normal, centre, light):
    # A little fan with a midrib, darker at the base. Anchor it just inside
    # the surface so the leaves stay attached even as the wind moves them.
    side = normal.orthogonal().normalized()
    along = normal.cross(side)
    turn = vary(0, math.tau)
    for a in (turn - .83, turn, turn + .83):
        d = along * math.cos(a) + side * math.sin(a)
        length = vary(.15, .3)
        w = normal.cross(d) * length * vary(.23, .33)
        base = origin - normal * .035
        tip = base + (d + normal * vary(.54, .94)) * length
        ridge = base.lerp(tip, .52) + normal * length * .15
        edge = ridge - normal * length * .21
        tone = light + vary(.08, .34)
        a, b, c, e, f = [part.vertex(p, tone, weight, centre) for p, weight in
                          [(base, -.7), (edge-w, .44), (ridge, 1.15), (edge+w, .58), (tip, 1.42)]]
        part.faces.extend([(a, b, c), (a, c, e), (b, f, c), (c, f, e)])


def clump(crown, leaves, centre, radii, light, fine=False, fringe=False):
    crown.volumes.append((centre, min(radii)))
    vertices, faces = small if fine else rounder
    offset = len(crown.points)
    for p in vertices:
        surface = centre + Vector([a * b for a, b in zip(p, radii)]) * vary(.91, 1.09)
        crown.vertex(surface, light, .5 + .5 * p.z, centre)
    for face in faces:
        crown.faces.append(tuple(offset + i for i in face))
    if fringe:
        outward = Vector((centre.x, centre.y, centre.z - 5)).normalized()
        for face in rand.sample(faces, 15 if fine else 47):
            a, b, c = [crown.points[offset+i] for i in face]
            normal = (b-a).cross(c-a).normalized()
            if normal.dot(outward) > .06:
                crown.buds.append(((a+b+c)/3, normal, centre, light))


# Each profile is a stack of overlapping whorls: height, radius of the
# whorl, size of each cushion, number of cushions, and lean towards the sun.
profiles = [
    [(3.88, 1.64, 1.27, 8, 0), (5.1, 1.79, 1.48, 8, .1), (6.25, 1.21, 1.24, 6, .16), (6.95, .35, 1, 3, .18)],
    [(3.92, 2.23, 1.31, 10, 0), (4.94, 2.01, 1.42, 9, -.2), (5.85, 1.07, 1.29, 5, -.55)],
    [(3.72, 1.34, 1.27, 7, 0), (5.02, 1.51, 1.24, 8, 0), (6.27, 1.05, 1.28, 6, -.22), (7.56, .45, 1.04, 4, -.35)],
    [(3.58, 1.75, 1.1, 8, .46), (4.65, 1.87, 1.42, 8, .33), (5.7, 1.46, 1.15, 7, -.23), (6.77, .77, 1.14, 4, -.94)],
]

# These tips fall separately in the storm. Share a tapered mesh across them.
tip = Part()
bough(tip, [-up * .5, up * .5], [1, .34], 6)
prototype = tip.finish('Tip')
for index, profile in enumerate(profiles):
    wood, crown, leaves = Part(), Part(), Part()
    crown.volumes, crown.buds = [], []
    bend = radial(index * 1.77)
    path = [-up*.53, up*.1, up*.54+bend*.06, up*1.82-bend*.09, up*2.65+bend*.08, up*4.6+bend*.36]
    bough(wood, path, [.56, .44, .32, .29, .24, .13], 12)
    for j in range(6):
        d = radial(j * math.tau / 6 + vary(-.21, .21))
        bough(wood, [up*.35, d*.39+up*.09, d*.84-up*.19], [.23, .15, .055], 6)
    # Fill the interior even from directly underneath.
    clump(crown, leaves, up * 4.89, (2.4, 2.4, 2.18), .24)
    for layer, (z, distance, r, count, shift) in enumerate(profile):
        for j in range(count):
            a = math.tau*j/count + layer * 2.4 + vary(-.12, .12)
            d = radial(a)
            p = d * (distance * vary(.92, 1.08)) + up * (z + vary(-.23, .23))
            p.x += shift
            tone = .32 + .12 * layer + vary(-.15, .15)
            clump(crown, leaves, p, (r, r, r*.89), tone, fringe=True)
            # Overlapping secondary clumps wrap the side and the lower lip.
            for k in range(4):
                angle = a + (k % 2 - .5) * 1.56 + vary(-.28, .28)
                offset = radial(angle)*.79 + up * ((k//2 - .5)*1.15 + .19*layer)
                q = p + offset.normalized()*r*.88
                size = r * vary(.4, .62)
                clump(crown, leaves, q, (size, size, size*.87), tone+vary(-.09, .13), True, True)
            if layer == 0 and j % 2 == 0:
                base = path[3].lerp(path[4], j / count)
                joint = base.lerp(p, .54) + d*.29 + radial(a+1.57)*.24 - up*.18
                bough(wood, [base, base.lerp(joint, .55)-up*.1, joint, p], [.19, .166, .128, .08], 8)
                # Both ends lie inside the solid canopy.
                end = p + radial(a+.6)*.36 + up*.71
                twig = prototype.copy()
                bpy.context.collection.objects.link(twig)
                twig.name = f'Tip{index}_{j}'
                twig.location = (p+end)*.5
                twig.rotation_mode = 'QUATERNION'
                twig.rotation_quaternion = up.rotation_difference((end-p).normalized())
                twig.scale = (.085, .085, (end-p).length)
    # Bake contact shade, and don't grow sprays inside a neighbouring lobe.
    def gap(p, own):
        return min((p-q).length - r for q, r in crown.volumes if own is not q)

    for i, p in enumerate(crown.points):
        u, v = crown.uv[i]
        cavity = gap(p, None)
        crown.uv[i] = (u + max(-.4, min(.1, cavity * .92)), v)
    for p, normal, centre, light in crown.buds:
        if gap(p, centre) > -.09:
            spray(leaves, p, normal, centre, light)
    wood.finish(f'Trunk{index}')
    crown.finish(f'Crown{index}')
    leaves.finish(f'Leaves{index}')

bpy.data.objects.remove(prototype, do_unlink=True)
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_attributes=True,
                          export_materials='NONE', export_animations=False, export_yup=True)
