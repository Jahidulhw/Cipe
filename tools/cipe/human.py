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
        # Bring the shoulder in, down and forward in the bind pose. Leave
        # the neck and the inner end of the clavicle where they were.
        offset=np.array([-s*.025,-.012,-.016])
        bones['clavicle'+side]['tail']+=offset*.5
        bones['shoulder01'+side]['head']+=offset*.5
        joint=shoulder+offset
        bones['shoulder01'+side]['tail']=joint
        e=joint+np.array([s*.069,.013,-.25])
        p=e+np.array([-s*.005,-.074+s*.009,-.252])
        R1=orient(e-joint,[0,1,0])@orient(upper,[0,1,0]).T*np.linalg.norm(e-joint)/np.linalg.norm(upper)
        R2=orient(p-e,[0,1,0])@orient(lower,[0,1,0]).T*np.linalg.norm(p-e)/np.linalg.norm(lower)
        R3=orient([-s*.043,-.12,-1],[s*.06,1,-.1])@orient(tip(3)-wrist,tip(5)-tip(2)).T
        def move(v,part):
            if part=='upper':return joint+R1@(v-shoulder)
            if part=='lower':return e+R2@(v-elbow)
            if part=='hand':
                q=R3@(v-wrist)
                # Ease the splayed base fingers into a relaxed arc.
                t=smooth((-q[2]-.088)/.116)
                thumb=smooth((-s*q[0]-.021)/.04)*smooth((q[2]+.145)/.05)
                q[0]-=s*(.026+.003*s)*t
                q[0]+=s*.014*thumb
                q[1]-=(q[1]+.027)*(.38*t+.08*smooth((-q[2]-.055)/.06))
                q[2]+=.021*t*t-.021*thumb
                return p+q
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
        # Use the existing two forearm bones to round a bent elbow. Put
        # their pivots either side of the crease, keeping the wrist fixed.
        for a,b,point in [('upperarm02','lowerarm01',mix(e,joint,.13)),
                          ('lowerarm01','lowerarm02',mix(e,p,.13))]:
            bones[a+side]['tail']=point
            bones[b+side]['head']=point
        for i,v in enumerate(orig):
            if v[0]*s<0:continue
            if v[0]*s>.42 and v[1]<-.105:
                xyz[i]=move(v,'hand')
            elif v[2]<.94:
                xyz[i]=move(v,'leg')
    return orig

def skin(rig,orig,points,uv,faces,weights):
    mat=material('Warm skin',(0,0,0),albedo='skin.jpg',normal='pores.png',variations=True)
    head=Part('Face and neck',mat)
    hands=Part('Hands',mat)
    lookup={}
    for face in faces:
        centre=sum(orig[i] for i,t in face)/len(face)
        x,y,z=centre
        # End the hidden torso under the neckline. With the shoulder slope
        # of the cardigan the original trapezius would pierce the knit.
        if not ((z>1.375 and (z>1.53 or abs(x)<.084)) or (abs(x)>.443 and y<-.174)):continue
        part=head if z>1.375 else hands
        ids=[]
        for i,t in face:
            if i not in lookup:
                pos=points[i].copy()
                g=weights[i].copy()
                if part is head:
                    pos[0]*=1-.25*bell((pos[2]-1.5)/.024)*smooth((abs(pos[0])-.048)/.034)
                    g=blend(g,{'spine01':1},smooth((1.53-pos[2])/.037))
                else:
                    # The first forearm joint now bends at the elbow. All
                    # wrist skin must follow the distal part of the forearm.
                    side='.L' if x>0 else '.R'
                    if 'lowerarm01'+side in g:
                        g['lowerarm02'+side]=g.get('lowerarm02'+side,0)+g.pop('lowerarm01'+side)
                    # Taper the cut end of the skin inside the knit cuff.
                    taper=smooth((pos[2]-.875)/.045)
                    axis=rig.data.bones['wrist'+side].head_local
                    pos[:2]=mix(pos[:2],np.array(axis[:2]),.52*taper)
                    g=blend(g,{'lowerarm02'+side:1},taper)
                lookup[i]=part.vertex(pos,g)
            ids.append(lookup[i])
        part.face(ids,[uv[t] for i,t in face])
    hand_mesh=hands.finish(rig)
    subdivide(hand_mesh)
    # Keep the extra topology around lids and lips, simplify the fingers.
    dec=hand_mesh.modifiers.new('Hand detail','DECIMATE')
    dec.ratio=.44
    bpy.ops.object.modifier_move_up(modifier=dec.name)
    bpy.ops.object.modifier_apply(modifier=dec.name)
    skin_obj=head.finish(rig)
    subdivide(skin_obj)
    mesh=skin_obj.data
    # Fit the covered base after subdivision so the change stops below
    # the jaw and cannot influence the face or the stubble attachment.
    for v in mesh.vertices:
        p=v.co
        if p.z<1.52:
            p.x*=1-.21*smooth((1.52-p.z)/.035)*smooth((abs(p.x)-.044)/.024)
            if p.y>0:
                p.y*=1-.28*smooth((1.50-p.z)/.045)
    return BVHTree.FromPolygons([v.co for v in mesh.vertices],[f.vertices[:] for f in mesh.polygons])

def eyes(rig,points):
    # Evaluate the publisher's barycentric eye attachment, including its
    # three landmark scales. All measurements here are in Blender metres.
    path=WORK/'system/eyes/high-poly/high-poly'
    lines=path.with_suffix('.mhclo').read_text().split('verts 0')[1].strip().splitlines()
    scale=np.array([abs(points[a,k]-points[b,k])/size for k,(a,b,size) in
                    enumerate([(5399,11998,1.6482),(962,5320,2.2795),(791,881,2.7213)])])
    eye=Part('Brown eyes',material('Iris and sclera',(0,0,0),.24,albedo='brown.png'))
    coat=material('Tear film',(42,37,35),.065)
    coat.use_backface_culling=True
    film=coat.node_tree.nodes.get('Principled BSDF')
    film.inputs['Alpha'].default_value=.19
    film.inputs['Coat Weight'].default_value=.85
    film.inputs['Coat Roughness'].default_value=.08
    cornea=Part('Corneas',coat)
    coords=[]
    for row in lines:
        v=np.fromstring(row,sep=' ')
        co=v[3:6]@points[v[:3].astype(int)]+scale*v[[6,8,7]]*[1,-1,1]
        coords.append(co)
    uv=[]
    ids={}
    for row in path.with_suffix('.obj').read_text().splitlines():
        if row.startswith('vt '):uv.append(tuple(map(float,row.split()[1:3])))
        if row.startswith('f '):
            face=[tuple(int(i)-1 for i in vert.split('/')[:2]) for vert in row.split()[1:]]
            # The transparent outer shell has its own island in the lower
            # right corner. Give it real specular highlights over the iris.
            u,v=np.mean([uv[t] for i,t in face],axis=0)
            part=cornea if u>.82 and v<.18 else eye
            for i,t in face:
                co=coords[i]
                if (part,i) not in ids:
                    ids[part,i]=part.vertex(co,{'eye.L' if co[0]>0 else 'eye.R':1})
            part.face([ids[part,i] for i,t in face],[uv[t] for i,t in face])
    eye.finish(rig)
    cornea.finish(rig)

def mouth(rig):
    # A recessed oral shadow and the exposed rims of the upper incisors.
    inside=Part('Mouth interior',material('Mucosa',(51,21,23),.58))
    inside.grid(12,3,lambda u,v:(((u-.5)*.054,-.144+.025*(u-.5)**2,
                1.568+v*.027),(u,v),{'jaw':.5,'head':.5}))
    inside.finish(rig)
    teeth=Part('Upper incisors',material('Enamel in shadow',(149,123,105),.36))
    for s in [-1,1]:
        for i in range(3):
            def surface(u,v):
                x=.008*i+.008*u
                p=(s*x,-.151+.021*(x/.036)**2+.00037*cos(tau*u),
                   1.57995+.009*v+.00019*cos(tau*u)+.0005*i+.00015*s)
                return p,(u,v),None
            teeth.grid(6,2,surface,flip=s<0)
    teeth.finish(rig)

def facial_hair(rig,tree,points):
    rand=random.Random(535)
    brows=Part('Brows and lashes',material('Brow hair',(44,34,31),.66))
    beard=Part('Facial hair',material('Umber stubble',(72,51,44),.75))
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
        for i in range(780):
            t=rand.random()
            x=.010+.042*t+rand.gauss(0,.00135)
            z=1.671+.004*t-.005*smooth((t-.63)/.45)+s*.00086+rand.gauss(0,.00172)*(1.06-.53*t)
            tuft(brows,s*x,z,s*rand.uniform(.0025,.006)*(.53+.6*t),
                 .0024*(1-t)**3-.0025*t**4+rand.uniform(-.00065,.00065),.00034,.00021,'oculi01'+side if t<.55 else 'oculi02'+side)
        for i in range(465):
            t=rand.random()
            x=.001+.026*t
            z=1.600-.010*t*t+rand.gauss(0,.0019)
            tuft(beard,s*x,z,s*(.00055+.0017*t),-rand.uniform(.001,.0038),.0004,.000075)
        for i in range(615):
            t=rand.random()
            x=.041*t
            z=1.536+rand.gauss(.0008,.0056)+.005*t
            if i<48:z=1.559+rand.gauss(0,.0023); x*=.23
            tuft(beard,s*x,z,s*rand.uniform(-.0007,.0012),-rand.uniform(.001,.0034),.0011,.0001,'jaw')
        upper=[points[i+(6784 if s==1 else 0)] for i in [63,60,57,54,1,0,6,9,12,15,18]]
        for a,b in zip(upper,upper[1:]):
            for k in range(6):
                root=Vector(mix(a,b,k/6))
                root.y-=.00038
                d=Vector((s*rand.random()*.0021,-rand.uniform(.0024,.004),rand.uniform(.0002,.0015)))
                g={'orbicularis03'+side:1}
                brows.face([brows.vertex(q,g) for q in (root-Vector((.00018,0,.00016)),root+Vector((.00018,0,.00016)),root+d)])
    brows.finish(rig)
    beard.finish(rig)

def human():
    points,uv,faces,groups,bones,weights=base()
    orig=standing(points,bones)
    rig=skeleton(bones)
    tree=skin(rig,orig,points,uv,faces,weights)
    eyes(rig,points)
    mouth(rig)
    facial_hair(rig,tree,points)
    return rig,points,weights,bones

def settle_head(rig):
    """Give the head a small resting incline. Move the bind skeleton with
    the surfaces, easing the change through the neck above the shirt.
    """
    from mathutils import Matrix
    hinge=Vector((0,-.055,1.544))
    rot=Matrix.Rotation(.052,3,'X') @ Matrix.Rotation(-.018,3,'Y')
    def turn(p,t):
        return p.lerp(hinge+rot@(p-hinge),t)
    def neck(p):
        return smooth((p.z-1.473)/.067)
    for obj in rig.children:
        if obj.type!='MESH':continue
        whole=obj.name in {'Headset','Layered hair cards','Flyaways'}
        for vertex in obj.data.vertices:
            v=vertex.co
            if whole or v.z>1.473:
                vertex.co=turn(v,1 if whole else neck(v))
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    bones=rig.data.edit_bones
    ends={b.name:[turn(p,neck(p)) for p in (b.head,b.tail)] for b in bones}
    for b in bones:
        b.head,b.tail=ends[b.name]
    bpy.ops.object.mode_set(mode='OBJECT')
