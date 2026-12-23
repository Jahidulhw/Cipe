"""Small surface builders. Coordinates are metres, Z up, the camera looks along +Y."""
from math import cos, sin, exp, pi, tau, sqrt
import bpy
from mathutils import Vector
from base import WORK

def subdivide(obj):
    sub=obj.modifiers.new('Surface smoothing','SUBSURF')
    sub.levels=sub.render_levels=1
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.modifier_move_up(modifier=sub.name)
    bpy.ops.object.modifier_apply(modifier=sub.name)

def material(name, rgb, rough=.7, metal=0, albedo=None, normal=None, alpha=False, variations=False):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    tree=mat.node_tree
    bs=tree.nodes.get('Principled BSDF')
    def link(a,b):
        tree.links.new(a,b)
    def img(path,data=False):
        n=tree.nodes.new('ShaderNodeTexImage')
        n.image=bpy.data.images.load(str(WORK/path),check_existing=True)
        if data:
            n.image.colorspace_settings.name='Non-Color'
        return n.outputs
    bs.inputs['Base Color'].default_value=(*[(c/255)**2.2 for c in rgb],1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    if albedo:
        im=img(albedo)
        link(im['Color'],bs.inputs['Base Color'])
        if alpha:
            link(im['Alpha'],bs.inputs['Alpha'])
    if variations:
        link(img('rough.png',True)['Color'],bs.inputs['Roughness'])
    if normal:
        bump=tree.nodes.new('ShaderNodeNormalMap')
        link(img(normal,True)['Color'],bump.inputs['Color'])
        link(bump.outputs[0],bs.inputs['Normal'])
    return mat

def mix(a,b,t):
    return a*(1-t)+b*t

def smooth(x):
    t=min(1,max(0,x))
    return t*t*(3-2*t)

def bell(x):
    return exp(-x*x)

def profile(keys,z):
    # Cubic Hermite interpolation, with horizontal derivatives at extrema.
    def tangent(i,k):
        if i==0 or i==len(keys)-1:return 0
        a,b,c=keys[i-1:i+2]
        d,e=(b[k]-a[k])/(b[0]-a[0]),(c[k]-b[k])/(c[0]-b[0])
        return 0 if d*e<=0 else 2*d*e/(d+e)
    i=next((i for i in range(len(keys)-1) if z<=keys[i+1][0]),len(keys)-2)
    a,b=keys[i:i+2]
    w=b[0]-a[0]
    t=min(1,max(0,(z-a[0])/w))
    return tuple(mix(a[k],b[k],smooth(t))+w*t*(1-t)*((1-t)*tangent(i,k)-t*tangent(i+1,k))
                 for k in range(1,len(a)))

def blend(a,b,t):
    if t<=0:return a
    if t>=1:return b
    return {k:mix(a.get(k,0),b.get(k,0),t) for k in set(a)|set(b)}

class Part:
    def __init__(self,name,mat,bone='head'):
        self.name,self.mat,self.bone=name,mat,bone
        self.points=[]
        self.faces=[]
        self.uv=[]
        self.weights=[]

    def vertex(self,co,weight=None):
        self.points.append(tuple(co))
        self.weights.append(weight or {self.bone:1})
        return len(self.points)-1

    def face(self,ids,uv=None):
        self.faces.append(ids)
        self.uv.extend(uv if uv is not None else [(0,0)]*len(ids))

    def grid(self,n,m,point,closed=False,flip=False,omit=None):
        # point returns (position, uv, weights). Keep a separate UV on each
        # side of the seam while sharing normals, positions and bone weights.
        ids,tex=[],[]
        for j in range(m+1):
            row=[]
            coords=[]
            for i in range(n+1):
                p,t,w=point(i/n,j/m)
                row.append(row[0] if i==n and closed else self.vertex(p,w))
                coords.append(t)
            ids.append(row)
            tex.append(coords)
        for j in range(m):
            for i in range(n):
                if omit and omit(i,j):continue
                q=[(j,i),(j,i+1),(j+1,i+1),(j+1,i)]
                if flip:q.reverse()
                self.face([ids[r][s] for r,s in q],[tex[r][s] for r,s in q])

    def tube(self,path,radius,sides=8,bone=None,loop=False):
        p=list(map(Vector,path))
        rings=[]
        for j,c in enumerate(p):
            d=(p[(j+1)%len(p) if loop else min(j+1,len(p)-1)]-p[j-1 if loop else max(j-1,0)]).normalized()
            if not j:
                x=d.orthogonal().normalized()
            y=d.cross(x).normalized()
            x=y.cross(d).normalized()
            r=radius(j/(len(p)-1)) if callable(radius) else radius
            weights=bone(c) if callable(bone) else bone
            rings.append([self.vertex(c+r*(x*cos(tau*i/sides)+y*sin(tau*i/sides)),weights) for i in range(sides)])
        for j in range(len(rings) if loop else len(rings)-1):
            a,b=rings[j],rings[(j+1)%len(rings)]
            for i in range(sides):
                self.face((a[i-1],a[i],b[i],b[i-1]))
        if not loop:
            self.face(rings[0][::-1])
            self.face(rings[-1])

    def finish(self,rig):
        if not self.faces:return
        data=bpy.data.meshes.new(self.name)
        data.from_pydata(self.points,[],self.faces)
        data.materials.append(self.mat)
        coords=data.uv_layers.new()
        for li,t in enumerate(self.uv):
            coords.data[li].uv=t
        for face in data.polygons:
            face.use_smooth=True
        data.update()
        obj=bpy.data.objects.new(self.name,data)
        bpy.context.scene.collection.objects.link(obj)
        groups={}
        for i,weights in enumerate(self.weights):
            top=sorted(weights.items(),key=lambda e:-e[1])[:4]
            total=sum(v for _,v in top)
            for key,value in top:
                if value<=0:continue
                if key not in groups:
                    assert key in rig.data.bones,key
                    groups[key]=obj.vertex_groups.new(name=key)
                groups[key].add([i],value/total,'REPLACE')
        obj.parent=rig
        obj.modifiers.new('Default','ARMATURE').object=rig
        print(self.name, sum(len(f)-2 for f in self.faces),flush=True)
        return obj
