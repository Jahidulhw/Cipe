import random
import numpy as np
from mathutils.bvhtree import BVHTree
from base import base, DATA, WORK
from mesh import *

def skeleton(bones):
    arm=bpy.data.armatures.new('MakeHuman Default')
    rig=bpy.data.objects.new('Cipe',arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for name,b in bones.items():
        joint=arm.edit_bones.new(name)
        joint.head=b['head']
        joint.tail=b['tail']
        joint.roll=b['roll']
    for name,b in bones.items():
        if b['parent']:
            joint=arm.edit_bones[name]
            joint.parent=arm.edit_bones[b['parent']]
            joint.use_connect=b['use_connect'] and (joint.head-joint.parent.tail).length<.0001
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig

def orient(aim,across):
    z=Vector(aim).normalized()
    x=Vector(across).cross(z).normalized()
    return np.array([x,z.cross(x),z]).T

def standing(xyz,bones):
    # Rotate the limbs into a soft standing rest pose, including the joints
    # and original skinned fingers, before building the garment patterns.
    orig=xyz.copy()
    for s,side in [(1,'.L'),(-1,'.R')]:
        def start(name):
            return bones[name+side]['head'].copy()
        shoulder=start('upperarm01')
        elbow=start('lowerarm01')
        wrist=start('wrist')
        def tip(n):
            return bones['finger%d-3'%n+side]['tail']
        upper=elbow-shoulder
        lower=wrist-elbow
        e=shoulder+np.array([s*.076,.012,-.247])
        p=e+np.array([s*.005,-.081,-.252])
        R1=orient(e-shoulder,[0,1,0])@orient(upper,[0,1,0]).T
        R2=orient(p-e,[0,1,0])@orient(lower,[0,1,0]).T
        R3=orient([-s*.1,-.22,-1],[s*.16,1,-.15])@orient(tip(3)-wrist,tip(5)-tip(2)).T
        def move(v,part):
            if part=='upper':return shoulder+R1@(v-shoulder)
            if part=='lower':return e+R2@(v-elbow)
            if part=='hand':return p+R3@(v-wrist)
            q=v.copy()
            q[0]-=s*.05*max(0,min(1,(.94-v[2])/.87))
            return q
        for name,bone in bones.items():
            if not name.endswith(side):continue
            if name.startswith('upperarm'):part='upper'
            elif name.startswith('lowerarm'):part='lower'
            elif name.startswith(('wrist','metacarpal','finger')):part='hand'
            elif name.startswith(('upperleg','lowerleg','foot','toe')):part='leg'
            else:continue
            for key in ['head','tail']:
                bone[key]=move(bone[key],part)
        for i,v in enumerate(orig):
            if v[0]*s<0:continue
            if v[0]*s>.42 and v[1]<-.105:
                xyz[i]=move(v,'hand')
            elif v[2]<.94:
                xyz[i]=move(v,'leg')
    return orig

def skin(rig,orig,points,uv,faces,weights):
    mat=material('Warm skin',(0,0,0),albedo='skin.jpg',variations=True)
    part=Part('Face neck and hands',mat)
    lookup={}
    for face in faces:
        centre=sum(orig[i] for i,t in face)/len(face)
        x,y,z=centre
        if not ((z>1.375 and abs(x)<.141) or (abs(x)>.443 and y<-.174)):continue
        ids=[]
        for i,t in face:
            if i not in lookup:lookup[i]=part.vertex(points[i],weights[i])
            ids.append(lookup[i])
        part.face(ids,[uv[t] for i,t in face])
    part.finish(rig)
    return BVHTree.FromPolygons(part.points,part.faces)

def eyes(rig,points):
    # Evaluate the publisher's barycentric eye attachment, including its
    # three landmark scales. All measurements here are in Blender metres.
    path=WORK/'system/eyes/high-poly/high-poly'
    lines=path.with_suffix('.mhclo').read_text().split('verts 0')[1].strip().splitlines()
    scale=np.array([abs(points[a,k]-points[b,k])/size for k,(a,b,size) in
                    enumerate([(5399,11998,1.6482),(962,5320,2.2795),(791,881,2.7213)])])
    eye=Part('Brown eyes',material('Iris and cornea',(0,0,0),.18,albedo='system/eyes/materials/brown_eye.png'))
    for row in lines:
        v=np.fromstring(row,sep=' ')
        co=v[3:6]@points[v[:3].astype(int)]+scale*v[[6,8,7]]*[1,-1,1]
        eye.vertex(co,{'eye.L' if co[0]>0 else 'eye.R':1})
    uv=[]
    for row in path.with_suffix('.obj').read_text().splitlines():
        if row.startswith('vt '):uv.append(tuple(map(float,row.split()[1:3])))
        if row.startswith('f '):
            face=[tuple(int(i)-1 for i in vert.split('/')[:2]) for vert in row.split()[1:]]
            eye.face([i for i,t in face],[uv[t] for i,t in face])
    eye.finish(rig)

def facial_hair(rig,tree,points):
    rand=random.Random(535)
    brows=Part('Brows and lashes',material('Brow hair',(30,24,23),.66))
    beard=Part('Facial hair',material('Umber stubble',(52,36,31),.75))
    def tuft(part,x,z,dx,dz,rise,width,bone='head'):
        pos,normal,idx,distance=tree.ray_cast((x,-.3,z),(0,1,0))
        if pos is None:return
        pos+=normal*(rand.uniform(.0001,.0005))
        direction=Vector((dx,0,dz))
        direction.y=-(dx*normal.x+dz*normal.z)/min(normal.y,-.35)
        cross=direction.cross(normal).normalized()*width
        g={bone:1}
        part.face([part.vertex(p,g) for p in [pos-cross,pos+cross,pos+direction+normal*rise]])
    for s in [-1,1]:
        side='.L' if s==1 else '.R'
        for i in range(460):
            t=rand.random()
            x=.012+.043*t
            z=1.674+.0038*sin(t*pi*.99)-.002*t+rand.gauss(0,.0018)*(.96-.55*t)
            tuft(brows,s*x,z,s*rand.uniform(.004,.009)*(.4+.7*t),
                 .004*(1-t)-.004*t+rand.uniform(-.001,.001),.0008,.00033,'oculi01'+side if t<.55 else 'oculi02'+side)
        for i in range(430):
            t=rand.random()
            x=.0008+.026*t
            z=1.600-.008*t*t+rand.uniform(-.002,.003)
            tuft(beard,s*x,z,s*(.0005+.002*t),-rand.uniform(.001,.005),.00065,.00013)
        for i in range(590):
            t=rand.random()
            x=.031*t
            z=1.536+rand.uniform(-.008,.012)*(1-.54*t)+.003*t
            if i<75:z=1.563-rand.random()*.007; x*=.35
            tuft(beard,s*x,z,s*rand.uniform(-.0007,.0012),-rand.uniform(.001,.0034),.0011,.00017,'jaw')
        upper=sorted([points[i] for i in [14742,14743,14744,14745,14746,14747,14748,14749,14750,14760,14761,14762]],key=lambda p:p[0])
        for a,b in zip(upper,upper[1:]):
            for k in range(6):
                root=Vector(mix(a,b,k/6))
                root.x*=s
                root.y-=.0003
                d=Vector((s*rand.random()*.0017,-.003,rand.uniform(-.0004,.001)))
                g={'orbicularis03'+side:1}
                brows.face([brows.vertex(q,g) for q in (root-Vector((.00025,0,0)),root+Vector((.00025,0,0)),root+d)])
    brows.finish(rig)
    beard.finish(rig)

def human():
    points,uv,faces,groups,bones,weights=base()
    orig=standing(points,bones)
    rig=skeleton(bones)
    tree=skin(rig,orig,points,uv,faces,weights)
    eyes(rig,points)
    facial_hair(rig,tree,points)
    return rig,points,weights,bones
