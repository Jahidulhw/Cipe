import { Color } from 'three'
import { yard } from '../../config.js'
import { createRandom } from '../../world/random.js'
import { canvas } from './render.js'

const tau = 2 * Math.PI

// A cutout branch grown from the centre of the card. Broad clumps split
// into sprays of individual leaves so the skyline and its shadow are porous.
export function leafSpray() {
  const c = canvas(512)
  const rand = createRandom(yard.artSeed + 7)
  function twig(x, y, angle, length, depth) {
    const a = x + Math.cos(angle)*length, b = y + Math.sin(angle)*length
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(a,b)
    c.strokeStyle = '#604739'
    c.lineWidth = depth + 1
    c.stroke()
    if (depth) {
      for (let i = -1; i <= 1; i++) {
        twig(a,b,angle + rand.range(-.34,.34) + i*.85, length*rand.range(.49,.74), depth-1)
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const r = rand.range(3,11), theta = rand()*tau, d = rand.range(0,62)
        const tone = Math.round(rand.range(125,255))
        c.fillStyle = 'rgb(' + tone + ',' + tone + ',' + Math.round(tone*.91) + ')'
        c.beginPath()
        c.ellipse(a + Math.cos(theta)*d,b + Math.sin(theta)*d,r,r*.49,theta+.4,0,tau)
        c.fill()
      }
    }
  }
  for (let i = 0; i < 11; i++) twig(256,256,tau*i/11,rand.range(20,80),3)
  twig(256,256,1,15,3)
  return c
}

export function trees(b, low) {
  const rand = createRandom(yard.artSeed + 3)
  const bark = [0x624c40,0x6e5b4a,0x4e4036]
  const greens = [0x70943a,0x528138,0x648143,0x809d42,0x548043,0x48692f]
  const hue = new Color()
  function tree(x, z, s, color, far = false) {
    const wood = rand.pick(bark)
    const origin = [x,0,z]
    const fork = [x+rand.range(-.22,.22), s*rand.range(2.25,3.35), z+rand.range(-.22,.22)]
    b.rod(wood, origin, fork, .32*s, true)
    for (let j = 0; j < (far ? 5 : 8); j++) {
      const theta = j*2.4+rand.range(-.35,.35)
      const r = rand.range(1.1,2.4)*s
      const middle = [fork[0]+Math.cos(theta)*r, fork[1]+rand.range(1.2,3.1)*s, fork[2]+Math.sin(theta)*r]
      const joint = [fork[0]+Math.cos(theta+.52)*r*.45, fork[1]+s*.85, fork[2]+Math.sin(theta+.52)*r*.45]
      b.rod(wood, fork, joint, s*.15, true)
      b.rod(wood, joint, middle, s*.103, true)
      for (let k = 0; k < 3; k++) {
        const angle = theta + (k-1)*1.18
        const d = rand.range(.8,1.9)*s
        const high = j%3 === 0
        const tip = [middle[0]+Math.cos(angle)*d, middle[1]+s*(high ? 3.3 : rand.range(.7,2.5)), middle[2]+Math.sin(angle)*d]
        b.rod(wood,middle,tip,s*.074,true)
        const count = far ? 11 : low ? 16 : 29
        for (let i = 0; i < count; i++) {
          const a = rand()*tau, h = rand.range(-1,1), radius = s*rand.range(.28,1.86)
          const dx = Math.cos(a)*radius, dz = Math.sin(a)*radius
          const span = s*rand.range(1.45,2.68)*(far ? 1.28 : 1)
          const light = rand.range(.76,1.24) * (1+.16*h) * (high ? 1.14 : 1)
          const tint = hue.setHex(color).multiplyScalar(light).getHex()
          b.add(b.pane,'leaves',tint,tip[0]+dx,tip[1]+h*s,tip[2]+dz,
            span,span*.93,1,a+rand.range(-.9,.9),rand.range(-1.4,1.4),rand()*tau)
        }
      }
    }
  }
  for (const [i,[x,z,s]] of yard.trees.entries()) {
    tree(x,z,s,[0x88a837,0x5f892d,0xb88b31,0xc2522f][i] ?? rand.pick(greens))
  }
  for (let z = -41.6; z < 38; z += 4.8) tree(rand.range(-31.6,-30.3),z,rand.range(1.1,1.8),rand.pick(greens),true)
  for (let x = -30; x < 5; x += 5.3) tree(x,rand.range(-41.5,-36),rand.range(.93,1.4),rand.pick(greens),true)
  for (const x of [-28,-14,11,23]) tree(x,45,rand.range(.83,1.3),rand.pick(greens),true)
}
