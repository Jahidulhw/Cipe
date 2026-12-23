"""Read MPFB's CC0 mesh, joint landmarks, morph deltas and Default weights.
Keep the landmark cubes through every morph, then omit them from the export.
"""
import gzip
import json
import os
from pathlib import Path
import numpy as np

WORK = Path(os.environ.get("CIPE_BUILD", Path.home() / "AppData/Local/Cipe-3D"))
DATA = WORK / "data"
RIG = DATA / 'rigs/standard'

def base():
    xyz, tex, faces, groups = [], [], [], {}
    for line in (DATA / '3dobjs/base.obj').read_text().splitlines():
        if line.startswith('v '):
            xyz.append(list(map(float, line.split()[1:])))
        elif line.startswith('vt '):
            tex.append(list(map(float, line.split()[1:3])))
        elif line.startswith('g '):
            group = line.split()[1]
            groups.setdefault(group, set())
        elif line.startswith('f '):
            face = [tuple(int(i)-1 for i in vert.split('/')[:2]) for vert in line.split()[1:]]
            groups[group].update(i for i, _ in face)
            if group == 'body':
                faces.append(face)
    xyz = np.array(xyz)
    def morph(path, amount):
        with gzip.open(DATA / ('targets/'+path+'.target.gz')) as file:
            values = np.loadtxt(file)
        xyz[values[:, 0].astype(int)] += values[:, 1:] * amount

    for name, mix in [('caucasian', .69), ('asian', .26), ('african', .05)]:
        morph('macrodetails/' + name + '-male-young', mix)
    for size, mix in [('averagemuscle-maxweight', .19),
                      ('maxmuscle-averageweight', .13)]:
        morph('macrodetails/universal-male-young-' + size, mix)
    for key, value in {
        'head-oval': .39, 'head-fat-incr': .22, 'head-scale-horiz-incr': .12,
        'head-scale-vert-incr': .12, 'chin-width-decr': .23, 'chin-prominent-decr': .16,
        'chin-height-incr': .16, 'eyebrows-trans-down': .28,
        'nose-scale-vert-incr': .06, 'nose-point-width-incr': .29,
        'nose-scale-depth-decr': .125, 'nose-width1-decr': .10, 'nose-point-up': .16,
        'nose-nostrils-width-incr': .135, 'nose-trans-up': .095,
        'mouth-scale-horiz-decr': .045, 'mouth-lowerlip-volume-incr': .32,
        'mouth-upperlip-height-incr': .19, 'mouth-angles-up': .14,
        'mouth-lowerlip-height-incr': .12, 'mouth-trans-backward': .11,
        'neck-scale-horiz-incr': .12, 'torso-scale-horiz-incr': .24,
    }.items():
        morph(key.split('-')[0]+'/'+key, value)
    for side in ('l-', 'r-'):
        for key, value in {
            # Open the middle of each lid and keep the outer corners relaxed.
            'eye-scale-incr': .44,
            'eye-height2-incr': .11 if side == 'l-' else .085,
            'eye-height3-decr': .105, 'eye-bag-incr': .045,
            'eye-eyefold-down': .25, 'eye-trans-out': .065, 'cheek-volume-incr': .38,
        }.items():
            morph(('eyes/' if key.startswith('eye') else 'cheek/') + side + key, value)

    points = xyz[:, [0, 2, 1]] * [1., -1., 1.]
    body = list(groups['body'])
    points[:, 2] -= points[body, 2].min()
    points *= 1.774 / points[body, 2].max()
    # Soft local edits, including the eye helpers and the joint landmarks.
    # Slightly higher left lid and cheek, offset tip and uneven resting lip.
    x, y, z = points.T.copy()
    def falloff(cx, cz, rx, rz):
        return np.exp(-((x-cx)/rx)**2-((z-cz)/rz)**2)*np.clip((-y-.067)/.05, 0, 1)
    points[:, 0] += .0012*falloff(0, 1.614, .016, .022)
    points[:, 2] += .0011*falloff(.036, 1.657, .032, .029)
    points[:, 2] -= .0014*falloff(-.023, 1.582, .018, .015)
    points[:, 1] -= .0014*falloff(-.043, 1.62, .024, .033)
    points[:, 1] += .0024*falloff(0, 1.676, .058, .015)
    for sign in [-1,1]:
        points[:, 2] -= .0009*falloff(sign*.044, 1.657, .013, .011)
        points[:, 1] -= .0016*falloff(sign*.033, 1.643, .021, .009)
        # Flatten the upper arch and bow the lower lid just under the iris.
        # Keep the eyeball helpers and corneas at their original centres.
        lid = falloff(sign*.032, 1.652, .0092, .011)
        points[body, 2] -= .00112*lid[body]
    points[:, 0] += .006*x/.06*falloff(0, 1.586, .095, .04)
    points[:, 1] -= .002*falloff(0, 1.581, .065, .04)
    points[:, 2] += .0012*falloff(0, 1.616, .018, .014)
    rig = json.loads((RIG/'rig.default.json').read_text())
    def joint(info):
        if 'cube_name' in info:
            return points[list(groups[info['cube_name']])].mean(0)
        if 'vertex_index' in info:
            return points[info['vertex_index']]
        return points[info['vertex_indices']].mean(0)

    for bone in rig.values():
        for end in ('head', 'tail'):
            bone[end] = joint(bone[end]).copy()
    weights = [{} for _ in xyz]
    for bone, values in json.loads((RIG/'weights.default.json').read_text())['weights'].items():
        if bone in rig:
            for index, weight in values:
                weights[index][bone] = weight
    # Part the lips at rest, fading the change out before the corners.
    # The two loops nearly touch, so position alone cannot distinguish them.
    for i in body:
        lower=weights[i].get('oris01',0)
        upper=weights[i].get('oris05',0)
        amount=np.exp(-(x[i]/.017)**2-((z[i]-1.581)/.016)**2)
        points[i,2]+=amount*(.00135*upper-.0042*lower)
        points[i,1]+=amount*.0012*lower
    return points, tex, faces, groups, rig, weights
