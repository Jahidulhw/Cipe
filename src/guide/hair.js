import { Color, MathUtils } from 'three'
import { block, group, oval, paint, wire } from '../models/kit.js'
import { lock, rings } from './sculpt.js'

const { smoothstep } = MathUtils

// Tint each sculpted lock from root to tip, with a cooler underside and
// fine longitudinal bands. The material adds the moving studio highlights.
export function createHair(head) {
  const silk = paint('#ffffff', { roughness: 0.5, vertexColors: true })
  const crown = new Color('#abf0cf'), mid = new Color('#52d9ca'), tip = new Color('#268ca6')
  const sky = new Color('#d6ffde'), deep = new Color('#205676')
  function tint(t, a, offset = 0) {
    const edge = Math.cos(a)
    const color = crown.clone().lerp(mid, smoothstep(t, 0.07, 0.68))
    color.lerp(tip, smoothstep(t, 0.55, 1))
    color.lerp(deep, 0.16 * (1 - edge) + offset)
    const sheen = (0.5 + 0.5*Math.cos(5*a + t)) ** 8
    const band = Math.exp(-(((t - 0.31 + 0.026*Math.cos(4*a)) / 0.055) ** 2))
    return color.lerp(sky, (0.085*sheen + 0.31*band) * Math.max(0, edge))
  }
  rings(head, silk, 52, 100, (t, a) => {
    const front = Math.cos(a)
    const hem = 2.67 - 1.86*smoothstep(front, 0.11, 0.81)
    const v = (1 - t)*hem
    const r = Math.sin(v)*(1 + 0.012*Math.cos(a*16 + v*2))
    const shade = tint(v/3, a*14 + v, 0.06)
    return [143*r*Math.sin(a), 5 + 145*Math.cos(v), 139*r*front - 9, shade]
  })

  function fringe(path, shade = 0) {
    lock(head, silk, path, (t, a) => tint(t*0.8, a, shade), 24)
  }
  // The part sweeps off centre, leaving a window around each eye.
  fringe([[1,147,10,2,3],[-4,136,62,23,14],[-8,102,103,34,17],[-6,53,125,35,15],
    [2,11,130,28,12],[11,-17,123,15,8],[24,-35,118,0,0]])
  fringe([[3,147,4,1,1],[17,136,59,15,11],[24,98,106,20,12],[23,55,124,17,11],
    [29,21,128,8,7],[46,0,119,0,0]], 0.02)
  fringe([[-3,147,13,1,1],[-27,136,56,18,14],[-49,101,93,22,11],
    [-70,61,101,18,11],[-86,25,88,10,9],[-91,-1,84,0,0]])
  fringe([[5,149,6,1,1],[40,135,54,20,12],[62,102,87,26,14],[77,56,101,22,14],
    [87,8,93,12,10],[85,-33,87,0,0]])
  fringe([[-27,142,18,3,1],[-57,124,68,14,10],[-72,90,84,22,12],[-84,55,89,16,12],
    [-91,8,90,11,7],[-89,-17,86,0,0]],0.06)
  // A loose loop at the crown.
  fringe([[1,146,24,3,2],[-4,164,16,5,4],[6,176,8,4,3],[34,175,2,3,2],[55,163,0,0,0]])
  fringe([[1,150,20,2,1],[6,167,9,2.6,2],[25,174,6,2,1.5],[45,169,3,0,0]])

  const tails = []
  for (const s of [-1, 1]) {
    const mirror = path => path.map(([x, ...rest]) => [x*s, ...rest])
    fringe(mirror([[8,146,12,1,1],[56,133,47,25,12],[92,98,73,32,16],[110,46,76,32,17],
      [109,-4,73,25,17],[98,-43,78,18,10],[80,-64,81,8,6],[62,-66,93,0,0]]))
    fringe(mirror([[33,141,1,3,1],[96,107,47,18,12],[128,61,50,25,14],[131,1,48,22,14],
      [117,-56,56,18,11],[93,-82,67,10,7],[70,-81,84,0,0]]), 0.06)
    fringe(mirror([[66,132,10,1,1],[112,91,67,7,6],[129,44,78,7,5],
      [130,-5,74,6,5],[124,-34,69,0,0]]))
    fringe(mirror([[2,148,30,1,1],[55,136,55,4,3],[94,105,82,4,3],
      [110,82,91,3,3],[120,59,93,0,0]]))
    // Layered tapered points frame the nape.
    for (let i = 0; i < 4; i++) {
      const a = 0.18 + 0.35*i
      const p = (y, r, w, d, drift) => [r*Math.sin(a + drift), y, -r*Math.cos(a + drift) - 6, w, d]
      lock(head, silk, mirror([p(139,46,5,4,0.08),p(106,102,22,10,0.02),p(49,137,29,10,0),
        p(-18,141,30,13,-0.04),p(-76,119,27,11,-0.08),p(-111,90,15,8,-0.16),
        p(-118-i*3,70,0,0,-0.31)]), (t,b) => tint(t, b, 0.06), 18, [s*Math.sin(a),0,-Math.cos(a)])
    }
    const tail = group(head, 124*s, 51, -53)
    tails.push(tail)
    function strand(path, depth = 0) {
      lock(tail, silk, mirror(path), (t, a) => tint(t + 0.13, a, depth), 22)
    }
    strand([[-17,3,1,9,12],[16,2,-6,38,40],[44,-42,-13,46,45],[49,-134,-26,43,39],
      [68,-225,-52,46,37],[76,-323,-55,48,36],[51,-413,-38,40,29],[6,-459,-20,25,18],[-55,-444,0,0,0]], 0.14)
    strand([[0,6,2,11,11],[30,-9,11,30,26],[41,-77,14,38,34],[39,-170,12,34,32],
      [54,-257,0,42,34],[46,-332,-4,42,31],[17,-382,-7,29,21],[-24,-409,-9,13,11],[-68,-397,-8,0,0]])
    strand([[7,-4,-3,8,8],[27,-57,-45,24,27],[23,-151,-65,35,27],[33,-265,-85,33,28],
      [16,-358,-74,27,17],[-11,-400,-66,12,10],[-51,-407,-48,0,0]], 0.24)
    strand([[10,-12,0,7,6],[44,-90,31,13,11],[69,-194,25,17,12],[108,-281,1,18,11],
      [128,-353,-7,15,11],[117,-404,-2,7,5],[94,-425,-4,0,0]], 0.06)
    strand([[-2,8,3,6,4],[27,22,-6,3,3],[61,2,-12,2,2],[78,-48,-13,2,1],[79,-86,-11,0,0]])
    strand([[42,-78,26,5,4],[76,-163,40,6,4],[108,-224,34,5,3],[108,-271,8,4,2],
      [65,-306,20,2,1],[45,-334,15,0,0]])
    strand([[49,-280,-50,6,4],[101,-326,-41,8,6],[99,-406,-31,7,4],
      [55,-459,-19,5,3],[14,-468,-10,2,1],[-22,-466,-1,0,0]], 0.16)
    strand([[33,-69,34,3,2],[15,-174,43,9,6],[4,-258,30,8,5],
      [-10,-332,21,5,3],[-40,-373,24,0,0]])
    // Lacquer frames with a raspberry inlay around the two ponytail roots.
    const clip = group(head, 132*s, 77, -38)
    clip.rotation.set(-0.56, -0.07*s, 0.26*s)
    for (const y of [-61,61]) {
      block(clip, '#201c30', 0,y,0, 20,13,113, 3)
      block(clip, '#fc4088', 0,y,0, 5,14,114, 1)
    }
    for (const z of [-58,58]) {
      block(clip, '#252238', 0,0,z, 20,134,14, 3)
      block(clip, '#f73886', 0,0,z, 5,132,15, 1)
    }
    const ear = group(head, 122*s, -29, 0)
    ear.rotation.y = -s*0.26
    oval(ear, '#201c32', 0,0,0, 42,94,79, 32)
    oval(ear, '#f65396', s*13,0,0, 26,80,73, 32)
    oval(ear, '#332e47', s*19,0,0, 24,72,67, 32)
    for (let i = -1; i <= 1; i++) block(ear, '#ff639b', s*31,0,i*6, 2,22-9*Math.abs(i),2, 0.8)
  }
  wire(head, '#2c243c', 2.65, [[-139,-34,2],[-139,-66,43],[-108,-88,88],[-73,-91,104]])
  oval(head, '#393448', -70,-91,104, 19,9,10).rotation.z = -0.13
  return tails
}
