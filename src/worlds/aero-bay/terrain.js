import { bay } from '../../config.js'
import { createRandom } from '../../world/random.js'

const { abs, min, max, sin, cos, hypot, exp } = Math
const mix = (a, b, t) => a + (b - a) * t
export function ramp(a, b, x) {
  const t = max(0, min(1, (x-a)/(b-a)))
  return t*t*(3-2*t)
}

// Signed distances, positive inland. The headlands shelter a wide inlet.
export function coast(x) {
  return -21 - 54*ramp(6, 88, abs(x)) + 3*sin(0.12*x) + 2*cos(0.21*x)
}
export function edge(x, z) {
  return min(bay.rim - max(abs(x), z), z - coast(x) + bay.shallows)
}
export function limit(p, radius) {
  const margin = edge(p.x, p.z)
  if (margin >= radius) return
  // Slide along the tangent to a curving beach, including during a dodge.
  if (p.z - coast(p.x) + bay.shallows < radius) {
    const slope = (coast(p.x+0.1) - coast(p.x-0.1)) * 5
    p.x -= slope * min(1, radius-margin) / (1+slope*slope)
  }
  const bound = bay.rim - radius
  p.x = min(bound, max(-bound, p.x))
  p.z = min(bound, max(coast(p.x) - bay.shallows + radius, p.z))
}

function segment(x, z, ax, az, bx, bz) {
  const dx = bx-ax, dz = bz-az
  const t = max(0, min(1, ((x-ax)*dx + (z-az)*dz) / (dx*dx+dz*dz)))
  return hypot(x-ax-t*dx, z-az-t*dz)
}
export function pathOffset(t) {
  return 3.9*sin(t*0.157)*ramp(2, 16, t)
}
export function path(x, z) {
  const center = pathOffset(bay.entrance.z-z)
  return min(
    hypot(x-center, max(0, z-bay.entrance.z, -14-z)) - bay.pathWidth/2,
    segment(x,z,-2,22,-16,5) - 1.55,
    segment(x,z,-16,5,-40,-13) - 1.55,
    segment(x,z,-2,10,24,0) - 1.6,
    segment(x,z,24,0,52,-20) - 1.35,
    segment(x,z,-40,-13,-60,-43) - 1.3,
  )
}
export function surface(x, z) {
  const { plaza: p, garden: g, hall: h } = bay
  return min(path(x,z), hypot(x-p.x,z-p.z)-p.radius, hypot(x-g.x,z-g.z)-g.radius-1.5,
    max(abs(x-h.x)-h.w/2-1.5, abs(z-h.z)-h.d/2-1.5))
}

// One height function for rendering, feet, navigation, projectiles and pickups.
// The path slopes straight down to the water between the two grassy ridges.
export function elevation(x, z) {
  const { plaza: p, garden: g, hall: h, sea } = bay
  const beach = z - coast(x)
  if (beach <= 0) return sea + max(-4, beach*0.14)
  const lane = path(x,z)
  const rolling = 3.3 + 2.3*sin(0.118*x+0.055*z)*cos(0.161*z) + 1.8*sin(x*0.205-z*0.087)
  const crest = 4*exp(-((x-17)**2 + (z-27)**2)/86) + 2.7*exp(-((x+16)**2+(z-35)**2)/90)
  const rim = ramp(74, 104, max(abs(x),z)) * (14+4*sin(z*0.16+x*0.12))
  let y = min(1, (z-44)*0.145) + ramp(0, 15, lane) * (rolling+crest) + rim
  y = mix(y, p.y, ramp(p.radius+7, p.radius+0.6, hypot(x-p.x,z-p.z)))
  y = mix(y, g.y, ramp(g.radius+9, g.radius+1.6, hypot(x-g.x,z-g.z)))
  for (const [cx, cz, r] of bay.domes) y = mix(y, sea+2.2, ramp(r+7,r+1,hypot(x-cx,z-cz)))
  y = mix(y, 0, ramp(6, 1.5, hypot(x-bay.entrance.x,z-bay.entrance.z)))
  y = mix(sea + beach*0.102, max(sea+1.7,y), ramp(6, 20, beach))
  // Keep the hall's entire foundation above the descending beach, and
  // grade its seaward exit down to the sand without disturbing the tide line.
  const hallEdge = max(abs(x-h.x)-h.w/2,abs(z-h.z)-h.d/2)
  const foundation = ramp(9, 1.6, hallEdge)*ramp(0,4.2,beach)
  return mix(y, h.y, foundation)
}
// The low wall along the top of the beach: its middle line and its flat top.
const { seawall } = bay
export const wallLine = x => coast(x) + seawall.inland
export const wallTop = x => elevation(x, wallLine(x)) + seawall.top
// The ground under feet and shots. It is only ever higher than the terrain
// where the wall stands, so the terrain itself stays as it was drawn.
export function footing(x, z) {
  const ground = elevation(x, z)
  const { from, to, width, ramp: rise } = seawall
  if (x < from - rise || x > to + rise || abs(z - wallLine(x)) > width + rise * 2) return ground
  const slope = (wallLine(x + 0.2) - wallLine(x - 0.2)) / 0.4
  const away = max(abs(z - wallLine(x)) / hypot(1, slope), from - x + width / 2, x - to + width / 2)
  return mix(ground, max(ground, wallTop(min(to, max(from, x)))), ramp(width / 2 + rise, width / 2, away))
}
export function speedAt(x,z) {
  return z < coast(x) ? bay.wadingSpeed : 1
}

// Keep the entrance panorama stable. Scatter the remaining grove anew per visit.
export function scenery(seed) {
  const rng = createRandom(seed)
  const boxes = [], trees = [], palms = []
  function box(kind, x, z, w, d, h, y = elevation(x,z)) {
    boxes.push({kind, x, z, w, d, h, y})
  }
  function round(x,z,r,h) {
    // Thin strips keep the collision contour close to the curved wall.
    const n = 11
    for (let i = 0; i < n; i++) {
      const t = (2*i+1)/n-1
      box('round', x, z+t*r, 2*r*Math.sqrt(1-t*t), 2*r/n, h, elevation(x,z))
    }
  }
  const {hall, garden, plaza} = bay
  round(garden.x,garden.z,garden.radius+1.45,22)
  round(plaza.x,plaza.z,3.1,12)
  for (const [x,z,r] of bay.domes) round(x,z,r,r+1)
  for (const [x,z,h] of bay.turbines) box('mast', x,z,1.25,1.25,h)
  // Pip's cottage, her bench and the curved wall behind the globe.
  const {cottage, bench, mural} = bay
  round(cottage.x,cottage.z,cottage.radius+0.1,cottage.radius+0.6)
  const c = abs(cos(bench.yaw)), n = abs(sin(bench.yaw))
  box('bench',bench.x,bench.z,(bench.width*c+bench.depth*n)*0.8,(bench.width*n+bench.depth*c)*0.8,bench.seat)
  for (let i=0;i<14;i++) {
    const a = mural.angle + ((i+0.5)/14-0.5)*mural.arc, length = mural.arc*mural.radius/14
    box('wall',plaza.x+mural.radius*cos(a),plaza.z+mural.radius*sin(a),
      length*abs(sin(a))+mural.thick*abs(cos(a)),length*abs(cos(a))+mural.thick*abs(sin(a)),mural.height)
  }
  const {x,z,w,d,entry,height} = hall
  for (const side of [-1,1]) {
    box('pane',x+side*w/2,z,0.26,d,height)
    for (const sign of [-1,1]) {
      box('pane',x+side*(w+entry)/4,z+sign*d/2,(w-entry)/2,0.26,height)
      box('planter',x+side*(w/2-2),z+sign*(d/2-2),1.4,1.4,1)
    }
  }
  const cleared = (x, z) => bay.clearings.some(([ax,az,bx,bz,r]) => segment(x,z,ax,az,bx,bz) < r)
  function plant(list,x,z,s) {
    const palm = list === palms
    const size = (palm ? 0.43 : 0.66)*s
    list.push({x,z,s, y:elevation(x,z), phase:rng()*6.28})
    box('trunk',x,z,size,size,(palm ? 6 : 4)*s)
  }
  for (const point of [[-6.9,34,1.1],[9.6,29,0.89],[-13,29,0.8],[14,37,1.25],[-21,35,1.32],
    [-27,16,0.94],[12,14,0.86],[26,18,1.15],[-34,2,1.1],[-9,55,1.2],[13,59,1.08],[60.4,-39.6,1.3]]) plant(trees,...point)
  for (const x of [-31,-26,-15,-11,10,14,35,41,48,61]) plant(palms,x,coast(x)+rng.range(3,7),rng.range(0.86,1.4))
  for (const list of [palms, trees]) {
    const palm = list === palms, count = palm ? bay.palms : bay.trees
    for (let i=0; i<2000 && list.length<count; i++) {
      const x = rng.range(-90,90), z = palm ? coast(x)+rng.range(2,9) : rng.range(-60,92)
      if (edge(x,z)<3 || surface(x,z)<3 || z-coast(x)<(palm ? 2 : 13)) continue
      if ((abs(x)<25 && z<58) || cleared(x,z)) continue
      if (boxes.some(b=>abs(x-b.x)<b.w/2+4 && abs(z-b.z)<b.d/2+4)) continue
      plant(list,x,z,rng.range(0.74,1.42))
    }
  }
  return {boxes,trees,palms}
}

// Find the first intersection with a hillside, including from below sea level.
export function groundRay(origin, direction, maxDistance) {
  const above = t => origin.y + direction.y*t - footing(origin.x + direction.x*t, origin.z + direction.z*t)
  for (let t=0; t<maxDistance; t+=0.45) {
    if (above(t)>0) continue
    let near = max(0,t-0.45), far = t
    for (let i=0;i<6;i++) {
      const mid = (near+far)/2
      if (above(mid)>0) near = mid
      else far = mid
    }
    return far
  }
  return maxDistance
}
