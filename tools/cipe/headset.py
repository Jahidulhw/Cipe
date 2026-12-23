"""Headset in the skull's rest space. Build each finish separately and join
the parts so the entire headset, boom included, is one removable mesh.
"""
from mesh import *


def headset(rig):
    plastic=Part('Headset',material('Carbon shell',(27,28,32),.32,.16))
    rubber=Part('Cushions',material('Leatherette',(20,19,23),.52))
    trim=Part('Hinges',material('Gunmetal',(65,65,71),.27,.76))
    foam=Part('Windscreen',material('Mic foam',(34,32,37),.89))
    y0,z0=-.056,1.627

    def cup(part,s,profile,steps=36,dy=0,dz=0):
        # Lathe an oval section round the ear, with a small forward cant.
        def point(u,v):
            a=tau*u
            x,ry,rz=profile[round(v*(len(profile)-1))]
            y=ry*sin(a)
            z=rz*cos(a)
            return (s*x*.001,y0+(y-.10*z+dy)*.001,z0+(z+.10*y+dz)*.001),(u,v),None
        part.grid(steps,len(profile)-1,point,True,flip=s<0)

    for s in (-1,1):
        cup(rubber,s,[(103,23,30),(91,22,31),(84,25,35),(82,35,45),
                (84,43,52),(87,46,56),(94,48,57),(102,48,57),
                (106,45,54),(107,33,42),(103,23,30)])
        cup(plastic,s,[(104,0,0),(104,45,53),(106,47,55),(109,47,55),
                (111,46,54),(112,44,52),(118,45,53),(123,44,51),
                (126,41,48),(128,34,42),(129,32,40),(128,30,38),
                (128,0,0)])
        cup(trim,s,[(110,46,54),(111,47,55),(112,46,54)])
        cup(trim,s,[(128,33,41),(129.4,32,40),(129,31,39)])
        cup(plastic,s,[(128,29,37),(129.5,28,36),(130,24,32),(130,0,0)])
        # Sliding bracket and the two swivel pins at the ends of the yoke.
        slide=[(s*.112,y0-.003,1.681),(s*.113,y0-.004,1.71),
               (s*.11,y0-.005,1.721)]
        plastic.tube(slide,.009,10)
        trim.tube([(s*.113,y0-.004,1.707),(s*.113,y0-.004,1.709)],.0095,12)
        for side in (-1,1):
            yoke=[]
            for j in range(16):
                a=j*pi/30
                y=side*.049*sin(a)
                z=.059*cos(a)
                yoke.append((s*.115,y0+y-.10*z,z0+z+.10*y))
            plastic.tube(yoke,.0049,9)
            for part,x,r in [(plastic,.117,.008),(trim,.121,.0055),(plastic,.123,.0037)]:
                part.tube([(s*(x-.004),*yoke[-1][1:]),(s*x,*yoke[-1][1:])],r,14)
        # Recessed rocker keys on the rear of the housing.
        for h in [-.012,-.022]:
            rubber.tube([(s*.117,y0+.044,z0+h),(s*.117,y0+.048,z0+h)],.0039,10)

    def arch(part,depth,thickness,bend,end):
        def point(u,v):
            a=(v-.5)*2*end
            b=u*tau
            # Rounded rectangular section for the padded underside.
            def radius(x):
                return (1 if x>=0 else -1)*abs(x)**.55
            offset=bend+thickness*radius(cos(b))
            return ((.117+offset)*sin(a),y0+depth*radius(sin(b))-.006*cos(a),
                    1.669+(.135+offset)*cos(a)),(u,v),None
        part.grid(16,42,point,True)
    arch(plastic,.017,.0035,0,1.415)
    arch(rubber,.016,.006,-.008,1.18)
    for s in (-1,1):
        trim.tube([(.117*sin(a),y0+s*.017-.006*cos(a),1.669+.135*cos(a))
                   for a in (j*.057 for j in range(-24,25))],.00085,6)

    # Off-axis mic leaves the lips visible in the front view.
    cup(plastic,-1,[(119,9,9),(130,9,9),(133,7,7),(133,0,0)],20,-26,-26)
    cup(trim,-1,[(133,6,6),(133.5,5,5),(133.5,0,0)],20,-26,-26)
    def boom(t):
        return Vector((-.129+.094*t*t,-.084-.116*sin(1.42*t),1.601-.033*sin(1.9*t)))
    rubber.tube([boom(i/24) for i in range(25)],.00235,9)
    plastic.tube([boom(0),boom(.12)],.0043,10)
    for t in [.10,.13,.16,.84,.87]:
        trim.tube([boom(t),boom(t+.012)],.0032,10)
    foam.tube([boom(.87+i*.015) for i in range(12)],
              lambda t:.008*min(1,.45+3.8*sin(t*pi)),14)
    bpy.ops.object.select_all(action='DESELECT')
    for part in (plastic,rubber,trim,foam):
        obj=part.finish(rig)
        obj.select_set(True)
        if part is plastic:bpy.context.view_layer.objects.active=obj
    bpy.ops.object.join()
