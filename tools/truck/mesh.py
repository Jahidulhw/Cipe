"""Small rigid toy parts. Author in game coordinates, in metres, facing +Z."""
from math import cos, sin, pi, tau
from pathlib import Path

import bpy
from mathutils import Vector, Matrix


def blender(p):
    return (p[0], -p[2], p[1])


def srgb(hex_code):
    return tuple(i / 255 for i in bytes.fromhex(hex_code))


class Part:
    """Join all surfaces sharing a pivot into a single vertex-painted mesh."""

    def __init__(self, toy, name, pivot, parent=None):
        self.name, self.pivot, self.parent = name, Vector(pivot), parent
        self.points, self.colors, self.faces, self.smooth = [], [], [], []
        self.tags, self.around = [], []
        toy.parts.append(self)

    def vertex(self, point, paint, shade=1, around=0):
        color, finish = paint
        self.tags.append((finish, 0))
        self.around.append(around)
        self.points.append(blender(Vector(point) - self.pivot))
        self.colors.append((*[min(1, c * shade) for c in srgb(color)], 1))
        return len(self.points) - 1

    def face(self, points, smooth=True):
        self.faces.append(points)
        self.smooth.append(smooth)

    def bridge(self, low, high, smooth=True):
        for i in range(max(len(low), len(high))):
            ids = [low[(i-1) % len(low)], low[i % len(low)], high[i % len(high)], high[(i-1) % len(high)]]
            self.face(list(dict.fromkeys(ids)), smooth)

    def loft(self, rows, paint, sides=14, tilt=0):
        """[centre x, height, centre z, half width, half depth] from bottom up."""
        last = None
        for j, (x, y, z, w, d) in enumerate(rows):
            ring = []
            for i in range(sides if w else 1):
                a = i * tau / sides
                dx, dz = w * sin(a), d * cos(a)
                color = paint[i % len(paint)] if isinstance(paint, list) else paint
                ring.append(self.vertex((x + dx*cos(tilt), y + dx*sin(tilt), z + dz),
                                        color, .78 + .22 * j / (len(rows)-1), i / sides))
            if last:
                self.bridge(last, ring)
            elif w:
                self.face(ring[::-1], False)
            last = ring
        if len(last) > 1:
            self.face(last, False)

    def oval(self, p, radii, paint, tilt=0, sides=10, rings=6, taper=0):
        x, y, z = p
        w, h, d = radii if isinstance(radii, tuple) else (radii,) * 3
        rows = []
        for i in range(rings+1):
            a = pi * (i / rings - .5)
            r = cos(a) * (1 + taper * sin(a)) if 0 < i < rings else 0
            rows.append((x-h*sin(tilt)*sin(a), y+h*cos(tilt)*sin(a), z, r*w, r*d))
        self.loft(rows, paint, sides, tilt)

    def pipe(self, path, radius, paint, sides=6):
        chain = [Vector(p) for p in path]
        last = normal = None
        for i, point in enumerate(chain):
            axis = (chain[min(i+1, len(chain)-1)] - chain[max(0, i-1)]).normalized()
            normal = (axis.cross(normal).cross(axis) if normal else axis.orthogonal()).normalized()
            across = axis.cross(normal)
            r = radius[i] if isinstance(radius, list) else radius
            color = paint[i % len(paint)] if isinstance(paint, list) else paint
            ring = [self.vertex(point + r * (normal*cos(tau*j/sides) + across*sin(tau*j/sides)), color, around=j/sides)
                    for j in range(sides)]
            if last:
                self.bridge(last, ring)
            else:
                self.face(ring[::-1], False)
            last = ring
        self.face(last, False)

    def block(self, p, size, paint, bevel=.01, tilt=0):
        half = Vector(size) * .5
        b = min(bevel, min(half) * .85)
        rot = Matrix.Rotation(tilt, 3, 'Z')
        last = None
        for dy, inset in [(-half.y, b), (-half.y+b, 0), (half.y-b, 0), (half.y, b)]:
            ring = []
            for i in range(8):
                a = (i + (i % 2)) * pi/4
                x = (half.x-b) * (1 if i < 4 else -1) + (b-inset*.85)*sin(a)
                z = (half.z-b) * (1 if (i+2)%8 < 4 else -1) + (b-inset*.85)*cos(a)
                ring.append(self.vertex(Vector(p) + rot @ Vector((x, dy, z)), paint, .94 if dy < 0 else 1))
            if last:
                self.bridge(last, ring, False)
            else:
                self.face(ring[::-1], False)
            last = ring
        self.face(last, False)

    def finish(self, material):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        assert not mesh.validate(), self.name
        for face, smooth in zip(mesh.polygons, self.smooth):
            face.use_smooth = smooth
        colors = mesh.color_attributes.new(name='COLOR_0', type='BYTE_COLOR', domain='POINT')
        for vertex, rgba in zip(colors.data, self.colors):
            vertex.color_srgb = rgba
        mesh.color_attributes.active_color = colors
        # Use the driver's shader, with one draw per joint. The tag selects
        # the finish and the distance around each ring determines the weave.
        tags = mesh.attributes.new('_TAG', 'FLOAT2', 'POINT')
        for tag, values in zip(tags.data, self.tags):
            tag.vector = values
        uv = mesh.uv_layers.new()
        for face in mesh.polygons:
            us = [self.around[i] for i in face.vertices]
            seam = max(us) - min(us) > .5
            for i, u in zip(face.loop_indices, us):
                uv.data[i].uv = (1 if seam and u == 0 else u, 0)
        mesh.materials.append(material)
        self.obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(self.obj)
        if self.parent:
            self.obj.parent = self.parent.obj
        self.obj.location = blender(self.pivot - self.parent.pivot if self.parent else self.pivot)
        return len(mesh.loop_triangles)


class Toy:
    def __init__(self, name):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.name, self.parts = name, []

    def part(self, name, pivot=(0, 0, 0), parent=None):
        return Part(self, name, pivot, parent)

    def export(self):
        material = bpy.data.materials.new('Enamel')
        material.use_nodes = True
        nodes = material.node_tree.nodes
        shader = nodes.get('Principled BSDF')
        shader.inputs['Roughness'].default_value = .44
        paint = nodes.new('ShaderNodeVertexColor')
        paint.layer_name = 'COLOR_0'
        material.node_tree.links.new(paint.outputs['Color'], shader.inputs['Base Color'])
        count = sum(part.finish(material) for part in self.parts)
        print(f'{self.name}: {count:,} triangles, {len(self.parts)} moving parts')
        output = Path(__file__).resolve().parents[2] / 'public/models/truck' / (self.name + '.glb')
        output.parent.mkdir(exist_ok=True)
        result = bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB',
                                          export_animations=False, export_yup=True, export_attributes=True,
                                          export_vertex_color='ACTIVE', export_materials='EXPORT')
        if 'FINISHED' not in result:
            raise RuntimeError(f'Could not export {self.name}')
