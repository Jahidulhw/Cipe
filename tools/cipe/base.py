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
        'head-oval': .32, 'head-fat-incr': .15, 'head-scale-horiz-incr': .16,
        'head-scale-vert-incr': .08, 'chin-width-decr': .18, 'chin-prominent-decr': .23,
        'chin-height-incr': .11, 'eyebrows-trans-down': .25,
        'nose-scale-vert-incr': .18, 'nose-point-width-incr': .18,
        'nose-scale-depth-decr': .17, 'nose-width1-decr': .09,
        'mouth-scale-horiz-incr': .1, 'mouth-lowerlip-volume-incr': .28,
        'mouth-upperlip-height-incr': .18, 'mouth-angles-down': .11,
        'neck-scale-horiz-incr': .12, 'torso-scale-horiz-incr': .24,
    }.items():
        morph(key.split('-')[0]+'/'+key, value)
    for side in ('l-', 'r-'):
        for key, value in {
            'eye-height2-decr': .24, 'eye-height3-decr': .14, 'eye-bag-incr': .14,
            'eye-eyefold-down': .15, 'eye-trans-out': .05, 'cheek-volume-incr': .26,
        }.items():
            morph(('eyes/' if key.startswith('eye') else 'cheek/') + side + key, value)

    points = xyz[:, [0, 2, 1]] * [1., -1., 1.]
    body = list(groups['body'])
    points[:, 2] -= points[body, 2].min()
    points *= 1.774 / points[body, 2].max()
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
    return points, tex, faces, groups, rig, weights

