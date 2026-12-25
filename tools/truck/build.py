"""Blender 5.2, background. The four orders on the Wind-Up Ices menu."""
import sys
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mesh import Toy

# sRGB and the driver's material ids (stuff in src/clown/model.js).
ink, hair, wine = ('030203', 8), ('15161f', 9), ('4d0c12', 6)
mask, stripes, glove = ('e2dccb', 1), ('ffffff', 2), ('cfc8b6', 4)
blue, gold, brass = ('2b4b73', 3), ('b98f26', 3), ('96722c', 7)
ivory, cream, tooth = ('e2dccb', 4), ('bfb69f', 4), ('d3c08c', 6)
red, pink, nose = ('93251f', 5), ('ba786d', 3), ('33587f', 5)
latex, leather = ('8c0a10', 9), ('5b3a1b', 5)
mint, pool = ('77958b', 3), ('345159', 3)
white, sky, lime = ('fff3d0', 0), ('ddecff', 0), ('f3f4c1', 0)
sides = [(-1, 'L'), (1, 'R')]


def key(toy, parent, x, y, z, size):
    # A socket against the body, with a shaft long enough to clear the tail.
    parent.oval((x, y, z+.034), (.055, .055, .045), leather)
    part = toy.part('key', (x, y, z), parent)
    part.pipe([(x, y, z+.05), (x, y, z-size*.72)], size*.09, brass, 10)
    part.oval((x, y, z-size*.72), size*.15, brass)
    for s, _ in sides:
        part.pipe([(x+size*(s*.42+.39*cos(a*pi/6)), y+size*.38*sin(a*pi/6), z-size*.72)
                   for a in range(13)], size*.11, brass)
    return part


def ruff(part, y, r, count=14):
    for i in range(count):
        a = tau*i/count
        part.oval((r*sin(a), y+.012*cos(3*a), r*cos(a)), (r*.43, r*.32, r*.43),
                  ivory if i % 2 else cream, sides=8, rings=4)


def face(toy, head, y, r, d, glow, nose, z=0):
    """Inky eye cups and the running greasepaint from the front of the van."""
    eyes = toy.part('eyes', (r*.41, y, z+d), head)
    for s, _ in sides:
        x = s*r*.41
        head.oval((x, y, z+d*.845), (r*.264, r*(.35 if s<0 else .39), r*.18), ink, -s*.24, 16, 10)
        head.pipe([(x, y-.16*r, z+.92*d), (x*1.11, y-.43*r, z+.86*d),
                   (x*1.3, y-.65*r, z+.74*d)], [.014, .009, .002], ink)
        head.pipe([(s*r*.17, y+r*.4, z+.91*d), (x, y+r*(.5 if s>0 else .62), z+.83*d),
                   (x*1.65, y+r*.44, z+.62*d)], [.004, .011, .003], hair)
        eyes.oval((x*.94, y-.04*r, z+d*.845+r*.18), r*.049, glow)
    head.oval((0, y-.24*r, z+d*1.04), r*.205, nose, sides=16, rings=10)


def smile(head, y, radius, z, count=17):
    """Follow the face round to the cheeks, with two rows of crooked teeth."""
    def arc(a, depth=0):
        return (a*radius, y+radius*.56*a*a, z-radius*.39*a*a+depth)
    path = [i/8-1 for i in range(17)]
    for color, width, dz in [(wine, .295, 0), (ink, .224, .018)]:
        head.pipe([arc(a, dz) for a in path], [radius*width*(1-.9*abs(a)**3) for a in path], color, 10)
    for s, _ in sides:
        for i in range(count):
            a = (i-(count-1)/2+s*.12)*1.79/count
            x, h, d = arc(a, .018+radius*.213*(1-.88*abs(a)**3))
            tall = radius*(.19+.024*sin(4.3*i+s))*(1-abs(a)**3)
            w = radius*.84/count
            head.pipe([(x, h+s*tall, d-.006), (x+.003*sin(i), h+s*.012, d),
                       (x+.004*sin(i), h+s*.002, d+.001)], [w*.82, w, w*.65],
                      brass if i==4 and s<0 else tooth, 6)


def cap(part, x, y, r, high, lean):
    part.loft([(x+lean*t, y+high*t, 0, r*(1-t), r*(1-t)) for t in (0, .48, .98)], stripes, 28)
    part.oval((x+lean, y+high, 0), r*.32, cream)


def puppet():
    toy = Toy('puppet')
    body = toy.part('body', (0, .42, 0))
    body.loft([(0, .36, 0, .13, .115), (0, .44, 0, .178, .145),
               (0, .64, 0, .146, .119), (0, .73, 0, .19, .13), (0, .78, 0, .105, .1)],
              gold, 20)
    body.oval((0, .438, 0), (.186, .038, .157), leather, sides=24)
    body.block((0, .438, .156), (.075, .044, .018), brass, .004)
    for y in (.5, .61, .708):
        body.oval((0, y, .14), .037, blue)
        body.oval((0, y+.008, .167), .011, brass)
    ruff(body, .795, .17)
    key(toy, body, 0, .685, -.16, .22)
    head = toy.part('head', (0, .86, 0), body)
    head.oval((0, 1.044, 0), (.207, .255, .197), mask, sides=26, rings=16, taper=.17)
    face(toy, head, 1.097, .207, .197, sky, nose)
    cap(head, -.016, 1.222, .111, .21, -.079)
    # Hinges behind the cheekbones let the lower row of teeth drop away.
    head.oval((0, .942, .148), (.167, .074, .051), wine)
    head.oval((0, .933, .16), (.151, .06, .053), ink)
    jaw = toy.part('jaw', (0, .929, .04), head)
    jaw.oval((0, .866, .133), (.139, .059, .08), mask)
    jaw.oval((0, .882, .161), (.135, .038, .065), wine)
    for i in range(-7, 8):
        x, y, z = i*.018, .92+.001*i*i, .217-.0011*i*i
        head.block((x, y+.021, z), (.016, .036+.006*sin(i*4), .024), tooth, .003, i*.075)
        jaw.block((x, y-.018, z), (.015, .034, .023), brass if i==-2 else tooth, .003, i*.08)
    for s, suffix in sides:
        jaw.pipe([(s*.191, .94, .047), (s*.135, .872, .149)], .019, brass)
        head.oval((s*.19, .94, .047), .031, brass)
        for i in range(7):
            a = s*(1.34+i*.25)
            head.pipe([(.13*sin(a), 1.22, .13*cos(a)), (.217*sin(a), 1.081, .2*cos(a)),
                       (.208*sin(a), .947, .2*cos(a)), (.225*sin(a), .81+.04*sin(i*3), .19*cos(a))],
                      [.003, .021, .014, .002], hair)
        arm = toy.part('arm'+suffix, (s*.195, .709, 0), body)
        sleeve = blue if s < 0 else gold
        arm.oval((s*.206, .705, 0), .081, sleeve)
        arm.pipe([(s*.212, .692, 0), (s*.291, .505, .023)], [.053, .041], sleeve, 10)
        arm.oval((s*.291, .505, .023), .056, brass)
        fore = toy.part('fore'+suffix, (s*.291, .505, .023), arm)
        fore.pipe([(s*.291, .505, .023), (s*.335, .323, .075)], [.037, .055], sleeve, 10)
        fore.oval((s*.335, .33, .075), (.077, .03, .07), ivory)
        fore.oval((s*.346, .264, .097), (.057, .083, .052), glove)
        for i in range(4):
            x = s*(.303+.029*i)
            fore.pipe([(x, .244, .113), (x, .146-.012*sin(i*3), .13),
                       (x-s*.02, .088+.018*cos(i*2), .167), (x-s*.028, .076+.018*cos(i*2), .19)],
                      [.016, .014, .01, .002], glove, 8)
        fore.pipe([(s*.314, .293, .114), (s*.267, .238, .131), (s*.26, .19, .17)],
                  [.02, .016, .004], glove, 8)
        leg = toy.part('leg'+suffix, (s*.102, .398, 0), body)
        leg.oval((s*.108, .333, 0), (.092, .104, .1), stripes)
        leg.pipe([(s*.109, .31, 0), (s*.125, .115, 0)], .058, stripes, 21)
        leg.oval((s*.12, .223, .004), .061, brass)
        leg.oval((s*.125, .135, 0), (.081, .03, .072), ivory)
        leg.oval((s*.131, .078, .035), (.106, .078, .157), leather)
        leg.oval((s*.133, .069, .174), (.111, .071, .116), blue)
        leg.oval((s*.131, .036, .045), (.109, .036, .204), ink)
    toy.export()


def rabbit():
    toy = Toy('rabbit')
    body = toy.part('body', (0, .32, 0))
    body.oval((0, .445, 0), (.233, .275, .217), mint, taper=-.19, sides=16, rings=10)
    body.oval((0, .423, .162), (.164, .2, .086), ivory, sides=14, rings=8)
    body.oval((0, .38, -.232), .111, ivory)
    key(toy, body, 0, .552, -.216, .23)
    # A sewn-on patch with one unravelled corner.
    body.block((0, .42, .244), (.161, .145, .035), pink, .009, -.18)
    for i in range(-2, 3):
        body.pipe([(.029*i, .473-.006*i, .264), (.029*i+.007, .5-.006*i, .251)], .004, wine)
        body.pipe([(.029*i, .364-.006*i, .264), (.029*i+.007, .342-.006*i, .238)], .004, wine)
    body.oval((0, .652, 0), (.136, .105, .131), pool)
    for s, suffix in sides:
        body.oval((s*.099, .646, .16), (.125, .079, .085), red, s*.24)
        arm = toy.part('arm'+suffix, (s*.204, .56, .018), body)
        arm.oval((s*.28, .443, .052), (.109, .215, .117), mint if s<0 else pool, .41*s)
        arm.oval((s*.331, .31, .108), (.096, .086, .086), ivory)
        arm.oval((s*.331, .31, .179), (.053, .048, .021), pink)
        leg = toy.part('leg'+suffix, (s*.139, .302, 0), body)
        leg.oval((s*.161, .214, -.025), (.139, .163, .147), pool)
        leg.oval((s*.163, .106, .101), (.139, .106, .201), mint)
        for i in range(3):
            leg.oval((s*.163+.054*(i-1), .098, .274-.018*abs(i-1)), (.035, .047, .03), pink)
    body.oval((0, .66, .236), .061, gold)
    head = toy.part('head', (0, .693, 0), body)
    head.oval((0, .91, 0), (.306, .255, .25), mint, sides=20, rings=12)
    for s, suffix in sides:
        ear = toy.part('ear'+suffix, (s*.13, 1.071, 0), head)
        # One ear bent at the seam, with the stuffing poking through.
        if s == -1:
            ear.oval((-.201, 1.225, -.032), (.087, .215, .073), mint, .43)
            ear.oval((-.201, 1.23, .015), (.045, .165, .032), pink, .43)
        else:
            ear.oval((.194, 1.21, 0), (.091, .178, .074), pool, -.52)
            ear.oval((.345, 1.234, .021), (.159, .084, .078), mint, -.45)
            ear.oval((.345, 1.237, .071), (.119, .05, .041), pink, -.45)
            for i in range(3):
                ear.oval((.296+i*.029, 1.326, .023), .044-i*.006, ivory)
        head.oval((s*.086, .852, .216), (.114, .087, .085), ivory)
    head.oval((-.139, .978, .203), (.105, .12, .041), pool, -.26)
    head.oval((-.132, .976, .234), (.084, .086, .03), ink)
    for s, _ in sides:
        head.pipe([(-.132-s*.037, .94, .264), (-.132+s*.037, 1.012, .265)], .009, pink)
    head.oval((.135, .98, .211), (.094, .104, .035), wine)
    head.oval((.135, .98, .22), (.083, .091, .04), ink)
    eye = toy.part('eyes', (.135, .98, .26), head)
    eye.oval((.129, .981, .26), (.014, .014, .011), lime)
    head.oval((0, .889, .295), (.057, .047, .042), red)
    smile(head, .759, .195, .208, 14)
    head.block((.024, .754, .276), (.063, .126, .066), tooth, .009, .23)
    for i in range(5):
        x = -.196-.02*i
        z = .25*sqrt(1-(x/.306)**2)
        head.pipe([(x+.02, .876+i*.022, z+.017), (x-.011, .916+i*.022, z-.008)], .006, ink)
    toy.export()


def balloon():
    toy = Toy('balloon')
    body = toy.part('body', (0, .618, 0))
    body.loft([(0, .531, 0, .074, .071), (0, .598, 0, .018, .018),
               (0, .667, 0, .092, .092)], latex)
    body.oval((0, .591, 0), (.066, .032, .06), gold)
    head = toy.part('head', (0, 1.019, 0), body)
    # The pear-shaped balloon from the mirror, with a painted-on smile.
    head.oval((0, 1.02, 0), (.341, .426, .314), latex, sides=24, rings=16, taper=.18)
    face(toy, head, 1.081, .341, .322, white, nose)
    smile(head, .864, .278, .273, 21)
    for s, suffix in sides:
        # Twisted latex ears and mitten loops made from a single long balloon.
        head.oval((s*.303, 1.344, -.047), (.094, .21, .092), latex, -.98*s)
        head.oval((s*.261, 1.367, .025), (.071, .174, .07), nose, -.54*s)
        head.oval((s*.36, 1.194, 0), (.084, .074, .087), gold)
        arm = toy.part('arm'+suffix, (s*.224, .838, 0), body)
        arm.oval((s*.346, .74, .036), (.09, .21, .094), latex, .88*s, taper=.18)
        arm.oval((s*.46, .651, .072), .08, gold)
        arm.oval((s*.487, .628, .182), (.071, .075, .162), nose)
        loop = [(s*(.486+.092*sin(i*tau/16)), .635+.115*cos(i*tau/16), .323) for i in range(17)]
        arm.pipe(loop, .046, latex, 8)
        arm.oval((s*.486, .751, .325), .052, pink)
        ribbon = toy.part('ribbon'+suffix, (0, .57, 0), body)
        points = [(s*(.026+.056*sin(i*.28)+.005*i), .572-i*.019, .055*sin(.42*i))
                  for i in range(27 if s>0 else 24)]
        ribbon.pipe(points, .012, ivory if s>0 else gold)
        ribbon.block(points[-1], (.064, .084, .018), blue if s>0 else pink, .004, .43*s)
    toy.export()


def jack():
    toy = Toy('jack')
    body = toy.part('body', (0, .18, 0))
    # A music box painted like the serving window, with a waffle cone relief.
    body.block((0, .462, 0), (.937, .71, .79), blue, .039)
    for y in (.138, .788):
        body.block((0, y, 0), (1, .097, .855), wine, .02)
        body.block((0, y+.036, 0), (1.006, .028, .861), gold, .01)
    body.block((0, .451, .396), (.772, .486, .039), gold)
    body.block((0, .45, .417), (.73, .443, .022), pool)
    for i in range(-4, 5):
        x = i*.098
        c = red if i%2 else ivory
        body.block((x, .713, .418), (.098, .092, .071), c)
        body.oval((x, .67, .429), (.049, .068, .036), c)
    for s, _ in sides:
        for z in (-.255, .255):
            body.oval((s*.375, .097, z), (.087, .097, .097), ink)
            body.oval((s*.438, .097, z), (.037, .057, .057), red)
        body.block((s*.426, .459, .391), (.055, .576, .053), brass)
        for y in (.223, .604):
            body.oval((s*.425, y, .422), .02, gold)
        for i in range(3):
            body.block((s*.47, .452, (i-1)*.22), (.026, .397, .17), gold if i==1 else blue)
        body.block((s*.224, .429, .44), (.128, .128, .031), gold, .009, pi/4)
        body.block((s*.224, .429, .458), (.062, .062, .028), red, .006, pi/4)
    body.loft([(0, .251, .45, .009, .007), (0, .447, .45, .082, .058)], gold)
    body.oval((0, .489, .458), (.094, .086, .052), pink)
    body.oval((0, .573, .463), .034, red)
    crank = toy.part('crank', (.482, .448, 0), body)
    crank.pipe([(.472, .448, 0), (.53, .448, 0), (.53, .624, 0), (.587, .624, 0)], .026, gold)
    crank.oval((.598, .624, 0), .065, red)
    body.block((0, .842, 0), (.854, .02, .732), ink)
    lid = toy.part('lid', (0, .84, -.423), body)
    lid.block((0, .877, 0), (1, .079, .845), red, .022)
    lid.block((0, .833, 0), (.898, .027, .746), gold)
    lid.block((0, .82, .002), (.821, .019, .685), blue, .008)
    spring = toy.part('spring', (0, .846, 0), body)
    spring.pipe([(.164*cos(i*pi/8), .846+i*.006, .164*sin(i*pi/8)) for i in range(81)], .035, brass, 8)
    bust = toy.part('bust', (0, 1.326, 0), body)
    ruff(bust, 1.323, .253, 16)
    for s, suffix in sides:
        arm = toy.part('arm'+suffix, (s*.197, 1.314, 0), bust)
        arm.pipe([(s*(.197+.072*i), 1.313-.035*i, .062*i) for i in range(6)],
                 [.089, .12, .112, .121, .101, .125], blue if s<0 else gold, 12)
        arm.oval((s*.556, 1.193, .34), (.16, .17, .168), glove)
        arm.oval((s*.466, 1.15, .445), (.095, .069, .088), glove)
        arm.oval((s*.556, 1.256, .482), (.038, .028, .023), leather)
    head = toy.part('head', (0, 1.36, 0), bust)
    head.oval((0, 1.577, 0), (.284, .316, .27), mask, sides=24, rings=14, taper=.14)
    face(toy, head, 1.654, .284, .27, white, nose)
    smile(head, 1.417, .233, .216)
    for s, _ in sides:
        head.oval((s*.325, 1.603, -.048), (.112, .103, .129), hair)
        head.oval((s*.396, 1.545, .008), .071, gold)
    # A strawberry scoop melting over the mask.
    head.oval((0, 1.797, -.026), (.298, .16, .263), pink, sides=18, rings=8)
    for i in range(12):
        a = tau*i/12
        head.oval((.263*sin(a), 1.774, .229*cos(a)-.017), (.065, .063+.053*(i%4==2), .067),
                  pink if i%2 else red, sides=8, rings=5)
        head.pipe([(.21*sin(a), 1.905, .193*cos(a)), (.21*sin(a+.2), 1.883, .203*cos(a+.2))],
                  .011, [mint, gold, ivory][i%3])
    head.oval((0, 1.979, 0), .083, red)
    head.pipe([(0, 2.013, 0), (.022, 2.102, -.013), (.081, 2.132, -.024)], .012, pool)
    toy.export()


for build in (puppet, rabbit, balloon, jack):
    build()
