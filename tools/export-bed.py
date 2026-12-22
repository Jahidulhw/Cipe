"""Run from the project root with Blender 5.2 and Node on PATH:
blender -b --factory-startup --python-exit-code 1 --python tools/export-bed.py

Model in metres from the head/open corner: x towards the foot, y towards
the wall, z up. The last transform puts the origin and yaw in game space.
Fabric UVs are in metres, so the prints keep their scale across the folds.
"""
import json
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path
from subprocess import check_output

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
bed = json.loads(check_output([
    'node', '--input-type=module', '-e',
    "import {furniture} from './src/config.js'; console.log(JSON.stringify(furniture.bed))",
], cwd=ROOT))
L, W, H = bed['w'], bed['d'], bed['h']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, roughness, metal=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (1, 1, 1, 1)
    mat.roughness = roughness
    mat.metallic = metal
    mat.use_backface_culling = True
    return mat


wood = material('Walnut', .43)
pull = material('AntiqueBrass', .37, .72)
cotton = material('Ticking', .91)
patch = material('Patchwork', .94)
stars = material('Stars', .9)
rockets = material('Rockets', .98)
binding = material('Binding', .91)
illustration = material('PrintedCotton', .89)


def clamp(t):
    return min(1, max(0, t))


def smooth(t):
    t = clamp(t)
    return t*t*(3-2*t)


def bell(t):
    return exp(-t*t)


def mesh(name, mat, points, faces, uv=None, tint=(1, 1, 1), bevel=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    if bevel:
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        edges = [e for e in bm.edges if e.calc_face_angle(0) > .6]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=3, affect='EDGES',
                        clamp_overlap=False, profile=.5)
        bm.to_mesh(data)
        bm.free()
    data.update()
    data.materials.append(mat)
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj['tint'] = tint
    coords = data.uv_layers.new()
    for face in data.polygons:
        face.use_smooth = True
        for i in face.loop_indices:
            index = data.loops[i].vertex_index
            if uv is not None:
                coords.data[i].uv = uv[index]
            else:
                x, y, z = data.vertices[index].co
                # Run the grain along the rails and across the end boards.
                along_y = abs(face.normal.x) > .7 or ('Cap' in name and abs(face.normal.z) > .7)
                a, b = (y, x) if along_y else (x, y)
                if abs(face.normal.z) < .7:
                    b = z
                if 'Stile' in name:
                    a, b = b, a
                coords.data[i].uv = (a*.82 + .27*z, b*1.17)
    if bevel:
        mod = obj.modifiers.new('Plane normals', 'WEIGHTED_NORMAL')
        mod.weight = 70
    return obj


def grid(name, mat, cols, rows, point, tint=(1, 1, 1), flip=False):
    points, faces, uv = [], [], []
    for j in range(rows+1):
        for i in range(cols+1):
            p, tex = point(i/cols, j/rows)
            points.append(p)
            uv.append(tex)
            if i and j:
                k = len(points)-1
                loop = (k-cols-2, k-cols-1, k, k-1)
                faces.append(loop[::-1] if flip else loop)
    return mesh(name, mat, points, faces, uv, tint)


def cord(name, points, radius, tint):
    """A sewn welt with a continuous normal around each corner."""
    verts, faces = [], []
    for i, center in enumerate(points):
        tangent = (points[(i+1) % len(points)]-points[i-1]).normalized()
        side = tangent.cross(Vector((0, 0, 1))).normalized()
        up = tangent.cross(side)
        for j in range(6):
            a = j*tau/6
            verts.append(center + radius*(side*cos(a)+up*sin(a)))
            base = 6*i
            next_base = (base+6) % (6*len(points))
            k = (j+1) % 6
            faces.append((base+j, base+k, next_base+k, next_base+j))
    mesh(name, binding, verts, faces, tint=tint)


def box(name, x, y, z, length, width, height, tint, radius=.004, mat=wood):
    verts = [(x+i*length/2, y+j*width/2, z+k*height/2)
             for k in (-1, 1) for j in (-1, 1) for i in (-1, 1)]
    faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3),
             (0, 4, 6, 2), (1, 3, 7, 5)]
    mesh(name, mat, verts, faces, tint=tint, bevel=radius)


def endboard(foot):
    name = 'Foot' if foot else 'Head'
    x = L-.036 if foot else .036

    def crest(t):
        if foot:
            # Short level return at the post, then a rising ogee.
            return bed['footLow'] + (bed['footHigh']-bed['footLow'])*smooth((t-.08)/.89)
        return bed['headHeight'] - .112*(2*t-1)**2

    def panel(part, depth, inset, top, bottom, tint, radius):
        verts, faces = [], []
        steps = 64
        for i in range(steps+1):
            y = inset + (W-2*inset)*i/steps
            high = crest(y/W)-top
            low = .035 if bottom is None else high-bottom
            for a, h in [(-1, low), (1, low), (1, high), (-1, high)]:
                verts.append((x+a*depth/2, y, h))
            if i:
                for j in range(4):
                    a, b = 4*i+j, 4*i+(j+1)%4
                    faces.append((a-4, b-4, b, a))
        faces += [(0, 1, 2, 3), tuple(range(4*steps, 4*steps+4))]
        mesh(name+part, wood, verts, faces, tint=tint, bevel=radius)

    panel('Panel', .044, .024, .039, None, (.55, .215, .15), .004)
    panel('Bead', .055, .016, .031, .014, (.46, .15, .083), .003)
    panel('Cap', .072, .001, 0, .034, (.91, .364, .194), .005)
    if foot:
        # Small flake in the finish where hands catch the level return.
        for j, tone in enumerate([(.34, .132, .047), (.12, .042, .019)]):
            points = [(x, .067, crest(0)+.00024+j*.00015)]
            for i in range(32):
                a = tau*i/32
                r = (1-.24*j)*(1+.11*sin(7*a)+.07*sin(13*a))
                points.append((x+.009*r*cos(a), .067+.017*r*sin(a), points[0][2]))
            mesh('Lacquer', binding, points, [(0, i+1, (i+1)%32+1) for i in range(32)],
                 tint=tone)
    for y in (.047, W-.047):
        top = crest(y/W)-.039
        box(name+'Stile', x, y, top/2, .059, .068, top, (.66, .233, .123), .005)


def frame():
    endboard(False)
    endboard(True)
    for y in (.044, W-.044):
        box('SideRail', L/2, y, .377, L-.104, .048, .194, (.58, .206, .14))
        box('RailLip', L/2, y, .466, L-.109, .062, .027, (.84, .32, .17))
        box('RailBead', L/2, y, .291, L-.109, .055, .017, (.74, .26, .135))
    box('Deck', L/2, W/2, .447, L-.112, W-.12, .051, (.39, .14, .09))
    box('Plinth', L/2, W/2, .155, L-.116, W-.106, .263, (.18, .064, .05))
    span = L/2-bed['drawerInset']
    for x in (L/2-span/2, L/2+span/2):
        box('Drawer', x, .042, .16, span-.009, .034, .231, (.73, .274, .155), .006)
        box('DrawerReveal', x, .024, .16, span-.064, .009, .18, (.35, .11, .064), .003)
        box('DrawerField', x, .022, .16, span-.079, .015, .165, (.65, .238, .124), .006)
        for offset in (-bed['pullInset'], bed['pullInset']):
            radius = bed['pullRadius']
            profile = [(.001, .015), (radius, .015), (radius, .012), (.015, .01),
                       (.007, .009), (.007, .002), (.014, 0), (.015, -.005),
                       (.012, -.01), (.007, -.012), (0, -bed['pullDepth'])]

            def knob(u, v):
                r, depth = profile[round(v*(len(profile)-1))]
                return (x+offset+r*cos(tau*u), depth, .16+r*sin(tau*u)), (u, v)

            grid('Knob', pull, 24, len(profile)-1, knob, (.45, .218, .078))


def mattress():
    box('Mattress', L/2, W/2, H-.106, L-.13, W-.064, .212,
        (.98, .957, .90), .048, cotton)
    for h in (H-.038, H-.173):
        perimeter = []
        for sx, sy, start in [(1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)]:
            for i in range(10):
                a = (start+i/9)*pi/2
                perimeter.append(Vector((L/2+sx*(L/2-.113)+.048*cos(a),
                                         W/2+sy*(W/2-.08)+.048*sin(a), h)))
        cord('MattressWelt', perimeter, .0035, (.91, .874, .8))


def wrinkle(x, y):
    # Uneven diagonal creases, gathered more tightly where fabric is caught.
    a = 26*x + 17*y + 2.3*sin(12*y-4*x) + sin(15*x+6*y)
    b = 39*y - 11*x + 1.7*cos(8*x+6*y) + sin(13*x-7*y)
    return (.010*sin(a) + .008*cos(b) + .0045*sin(2.1*a-b) +
            .003*cos(79*x+53*y+sin(b)) + .002*sin(121*y-34*x+1.2*sin(a)))


def quilt_height(x, y):
    # Long, tapered folds radiate from the two gathered corners. The negative
    # return beside each fold makes a crease rather than a rounded mound.
    result = .062 + .017*cos(7*x+8*y) + .012*sin(13*x-9*y) + wrinkle(x, y)
    for start, slope, width, height, center in (
        (.22, .59, .064, .041, .32), (.61, -.42, .053, .054, .14),
        (.74, .33, .049, .052, .20), (.96, .55, .074, .068, .36),
        (1.22, -.38, .05, .047, .22), (1.63, -.61, .072, .066, .33),
        (1.70, .42, .037, .045, .20), (1.83, -.08, .038, .037, .49),
    ):
        k = (x-start-slope*y+.028*sin(9*y+start*12))/width
        result += height*(bell(k)-.42*bell(1.3*k-1.85))*bell((y-center)/.38)
    # Lightly compressed under the two pillows.
    load = smooth((x-.53)/.28)*smooth((1.9-x)/.22)*smooth((y-.26)/.27)
    return H + max(.024, result) * (.59+.41*smooth((x-.35)/.26)) * (1-.59*load)


def comforter(u, v):
    drape = bed['drape']
    x = .077+(L-.151)*u
    # At the head there is only a short tuck. Closer to the foot the hem
    # sweeps down over the side rail and bunches behind the post.
    hang = smooth((x-drape['start']+.095)/.34)*smooth((drape['end']+.01-x)/.17)
    pleat = .55*sin(28*x+1.4*sin(15*x))+.31*sin(53*x+.3)+.14*sin(85*x-1.1)
    drop = .05 + .007*cos(16*x) + hang*(.278+.044*sin(11*x)+.022*pleat)
    front = max(0, 1-v/.26)
    across = max(0, (v-.26)/.74)
    y = .105 + across*(W-.17)
    tuck = smooth(u/.045)*smooth((1-u)/.042)
    x += tuck*(.011*sin(13*y+6*u)+.008*cos(18*y-10*u)+.012*sin(20*u+3*y)*front)
    base = quilt_height(x, y)
    loft = .46+.54*tuck
    z = H+(base-H)*loft
    if front:
        roll = min(1, front/.55)*pi/2
        depth = .084 + hang*(.055 + .028*pleat)
        y -= depth*sin(roll) + hang*.009*front*sin(36*x+front*4)
        radius = min(.067, drop*.73)
        z -= radius*(1-cos(roll)) + (drop-radius)*front**1.56
        z += front*(H+.051-base)*.72 + front*.011*sin(38*x+front*4)
    # UVs allow for the extra cloth pulled down the front.
    return (x, y, z), (u*(L-.14), 1.14*across-front*drop+.025*sin(7*u+4*v)+.014*sin(x*18-y*8))


def spline(points, t):
    """Catmull-Rom through a cross section, including folded-back fabric."""
    t = clamp(t)*(len(points)-1)
    i = min(len(points)-2, int(t))
    f = t-i
    a, b, c, d = [points[max(0, min(len(points)-1, j))] for j in range(i-1, i+3)]
    return b + .5*f*(c-a + f*(2*a-5*b+4*c-d + f*(3*(b-c)+d-a)))


def blanket(u, v):
    # The cross-section doubles back twice. Lifting and twisting those
    # pleats along the length gives the throw a rolled edge and deep pockets.
    x = .68+1.11*u + (.081*sin(7*v)+.024*cos(18*v))*(.86+.26*cos(tau*u))
    t = v + .028*sin(8*u+4*v)*sin(pi*v)
    near = .355+.098*cos(5*u)+.046*sin(13*u)+.112*(2*u-1)**4
    far = .925+.036*sin(7*u-1.7)
    cross = spline([0, .09, .175, .21, .16, .14, .21, .31, .45, .50,
                    .56, .62, .60, .68, .80, .91, 1], t)
    rise = spline([0, .021, .038, .049, .073, .097, .119, .125, .082, .065,
                   .09, .135, .172, .207, .212, .184, .143], t)
    y = near+(far-near)*cross + (.035*sin(8*u+t*6)+.011*sin(19*u-12*t))*sin(pi*t)
    # A broad slump over the body pillow. Let short wrinkles in the lower
    # layer die out as the throw bridges across the tops of the folds.
    mound = bell((u-.51)/.32)
    load = smooth(u/.18)*smooth((1-u)/.19)
    twist = .025*sin(11*u-6*v)+.018*sin(16*u+8*v)+.012*cos(23*u-19*v)
    loft = (.62+.55*mound+.14*sin(8*u-5*v))*(.45+.55*load)
    roll = .078*mound*bell((v-.67)/.26)
    support = quilt_height(x, y)
    top = H+.055 + rise*loft + roll + twist + .65*wrinkle(x, v*.55)
    # Beyond the end of the bolster the corner falls back to the quilt.
    end = smooth((1.755-x)/.19)
    pillow = H+.04 + end*(.255+.037*sin(5*x-6)-.065*(1-load))
    top += max(0, pillow-top)*smooth((y-.63)/.225)
    contact = smooth(v/.32)*smooth(u/.12)*smooth((1-u)/.13)
    z = max(support+.014, top*contact + (support+.017)*(1-contact))
    z += (1-contact)*smooth((y-.66)/.19)*max(0, pillow-z)
    z = support+.015 + (z-support-.015)*smooth((1.815-x)/.14)
    return (x, y, z), (1.27*u+.046*sin(6*v+4*u), .99*v+.032*cos(11*u))


def cover(name, mat, cols, rows, surface, thickness, trim):
    grid(name, mat, cols, rows, surface)
    # A rolled hem, with a shadowed underside returning behind the print.
    def back(u, v):
        (x, y, z), uv = surface(u, v)
        inset = .024*smooth((.26-v)/.16) if mat == patch else 0
        return (x, y+inset, z-thickness), uv

    grid(name+'Lining', mat, cols//2, rows//2, back, (.68, .73, .8), True)
    for i, edge in enumerate([lambda u: (u, 0), lambda u: (1, u),
                              lambda u: (1-u, 1), lambda u: (0, 1-u)]):
        def hem(u, v):
            a, b = edge(u)
            top = Vector(surface(a, b)[0])
            bottom = Vector(back(a, b)[0])
            p = bottom.lerp(top, v)
            axis = 1 if i%2 == 0 else 0
            p[axis] += (-1 if i in (0, 3) else 1)*.006*sin(pi*v)
            return p, (u, v)
        grid(name+'Hem', binding, cols if i%2 == 0 else rows, 4, hem, trim)


def pillow(long):
    name, mat = ('BodyPillow', stars) if long else ('Pillow', patch)
    length, width = (1.48, .365) if long else (.447, .73)
    cols, rows = (94, 34) if long else (44, 58)

    def shell(u, v, side=1):
        # Pinch the cover at the sewn edge, leave loose ears at the corners.
        a, b = 2*u-1, 2*v-1
        dx = a*length/2*(1-.02*b**4)
        dy = b*width/2*(1-.053*a**4)+.008*sin(13*a+3*b)
        fill = max(0, (1-a**4)*(1-b*b))**.47
        crinkle = .006*sin(15*a+3*b+sin(7*b))*b**4 + .005*sin(18*b-3*a)*a**6
        pinch = .009*sin(38*dx-5*b)*b**6+.005*sin(57*dy+3*a)*a**4
        if long:
            x = .952+dx+.016*b
            y = W-.286+dy+.066*cos(4*a+.34)-.05*a
            middle = H+.149+.026*sin(5*a)+.048*b+.021*a*b
            thick = .126+.018*sin(5*a+1)-.032*bell((a-.26)/.19)
        else:
            x = .336+dx-.027*b
            y = .387+dy+.011*a
            middle = H+.121-.043*a+.003*b-.022*a*b
            thick = .11-.035*bell(2.1*a)*bell(2.7*b)+.009*sin(3*b)
        z = middle + crinkle + pinch + side*fill*(thick+.32*wrinkle(x, y))
        if side < 0:
            z = max(z, H+.016)
        return (x, y, z), (length*u+.056*a**5, width*v+.079*b**5)

    grid(name, mat, cols, rows, shell)
    grid(name+'Back', mat, cols, rows, lambda u, v: shell(u, v, -1), flip=True)
    seam = []
    for a, b, du, dv, n in [(0, 0, 1, 0, cols), (1, 0, 0, 1, rows),
                           (1, 1, -1, 0, cols), (0, 1, 0, -1, rows)]:
        seam.extend(Vector(shell(a+du*i/n, b+dv*i/n)[0]) for i in range(n))
    cord(name+'Piping', seam, .0028, (.53, .66, .75) if long else (.07, .18, .3))


def bed_surface():
    verts, faces = [], []
    for obj in scene.objects:
        start = len(verts)
        verts.extend(v.co for v in obj.data.vertices)
        faces.extend(tuple(start+i for i in f.vertices) for f in obj.data.polygons)
    return BVHTree.FromPolygons(verts, faces)


def printed_pillow():
    # A single non-repeating print on the wall side.

    # The pillow moves independently of the baked bedding.
    cols, rows = 108, 38

    def shell(u, v, side=1):
        a, b = 2*u-1, 2*v-1
        x = .997 + .518*a*(1-.017*b**6) + .012*b
        center = spline([1.045, 1.07, 1.09, 1.09, 1.067, 1.04, 1.02], u)
        height = spline([.34, .353, .362, .363, .369, .382, .377, .354], u)
        roll = .67 + .09*sin(6*u)
        across = .156*b*(1-.045*a**4) + .005*sin(13*a+4*b)
        # Side darts and short puckers radiate in from the piping, leaving
        # the central panel gently rounded and the print legible.
        fill = max(0, (1-a**8)*(1-b*b))**.47
        loft = .084 - .013*bell((u-.35)/.13) + .006*cos(10*u)
        folds = (.009*b**4*sin(36*a+6*b+sin(11*a)) +
                 .007*a**6*sin(17*b+5*a) + .004*sin(15*a-4*b)*b*b)
        depth = side*fill*(loft + .22*wrinkle(x, across)) + folds
        y = center + across*cos(roll) - depth*sin(roll)
        z = H + height + across*sin(roll) + depth*cos(roll)
        # Allow extra width around the curved sides of the case.
        return (x, y, z), (v-.023*b*(1-b*b), u-.009*a*(1-a**4))

    grid('PrintedPillow', illustration, cols, rows, shell)
    grid('PrintedPillowBack', cotton, cols, rows, lambda u, v: shell(u, v, -1), flip=True)
    seam = []
    for a, b, du, dv, n in [(0, 0, 1, 0, cols), (1, 0, 0, 1, rows),
                           (1, 1, -1, 0, cols), (0, 1, 0, -1, rows)]:
        seam.extend(Vector(shell(a+du*i/n, b+dv*i/n)[0]) for i in range(n))
    cord('PrintedPillowPiping', seam, .0024, (.82, .815, .81))


def bake():
    # Cosine-weighted visibility, stored with the stain as linear vertex
    # colour. Only the bed occludes itself, so no room lightmaps change.
    tree = bed_surface()
    printed_pillow()
    rays = []
    for i in range(32):
        r, a = sqrt((i+.5)/32), i*2.39996323
        rays.append(Vector((r*cos(a), r*sin(a), sqrt(1-r*r))))
    for obj in scene.objects:
        data = obj.data
        colors = data.color_attributes.new(name='Shade', type='BYTE_COLOR', domain='POINT')
        is_wood = data.materials[0] == wood
        for vert in data.vertices:
            n = vert.normal
            p = vert.co + n*.001
            basis = n.to_track_quat('Z', 'Y').to_matrix()
            loss = 0
            for ray in ([] if obj.name.startswith('PrintedPillow') else rays):
                hit = tree.ray_cast(p, basis @ ray, .34)[3]
                if hit is not None:
                    loss += exp(-hit*9)
            light = max(.15, (1-loss/len(rays))**1.4)
            rgb = Vector(obj['tint'])
            if is_wood:
                # Worn lacquer breaks along rounded edges. Keep small flecks
                # of lighter, amber wood at the exposed corner of the cap.
                x, y, z = vert.co
                bevel = min(1, (1-max(map(abs, n)))*8)
                fleck = .5+.24*sin(187*x+161*y+78*z)+.26*cos(937*(y+z))
                wear = bevel*(.18+.66*fleck)
                if obj.name == 'FootCap' and z > bed['footLow']-.008:
                    wear += bell((y-.062)/.023)*.8
                rgb += Vector((.55, .38, .21))*wear
                light = .43+.57*light
            colors.data[vert.index].color = (*[clamp(c*light) for c in rgb], 1)
        data.color_attributes.active_color = colors
        data.transform(Matrix.Translation((L/2, W/2, 0)) @ Matrix.Diagonal((-1, -1, 1, 1)))


frame()
mattress()
cover('Comforter', patch, 148, 112, comforter, .028, (.086, .208, .325))
pillow(False)
pillow(True)
cover('Throw', rockets, 100, 96, blanket, .014, (.14, .428, .685))
bake()
target = ROOT/'public/models/bed.glb'
target.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB', export_yup=True,
                          export_vertex_color='ACTIVE', export_apply=True,
                          export_animations=False, export_loglevel=-1)
print(f'Wrote {target} ({target.stat().st_size:,} bytes)')
