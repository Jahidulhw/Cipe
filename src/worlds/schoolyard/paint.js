import { yard } from '../../config.js'
import { createRandom } from '../../world/random.js'
import { canvas } from './render.js'

const tau = Math.PI * 2
const chalk = '#ece8da'
export const span = 84

function fill(c, color, x, z, w, d) {
  c.fillStyle = color
  c.fillRect(x, z, w, d)
}

function stripe(c, color, width, ...points) {
  c.beginPath()
  c.moveTo(...points[0])
  for (const p of points.slice(1)) c.lineTo(...p)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}

function ring(c, x, z, r, color, width = 0) {
  c.beginPath()
  c.arc(x, z, r, 0, tau)
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}

function field(c) {
  const { x, z, w, d, radius, lane, lanes } = yard.track
  c.save()
  c.translate(x, z)
  const shape = margin => {
    c.beginPath()
    c.roundRect(-w/2 + margin, -d/2 + margin, w - 2*margin, d - 2*margin, radius - margin)
  }
  shape(0)
  c.fillStyle = '#ad5248'
  c.fill()
  shape(lanes * lane)
  c.fillStyle = '#41644d'
  c.fill()
  c.save()
  c.clip()
  for (let i = -d/2; i < d/2; i += 4) fill(c, '#b0ca7e10', -w/2, i, w, 2)
  c.restore()
  c.strokeStyle = chalk
  c.lineWidth = 0.067
  for (let i = 0; i <= lanes; i++) {
    shape(i * lane)
    c.stroke()
  }
  for (const side of [-1, 1]) {
    const x = side * w / 2
    stripe(c, chalk, 0.08, [x, 10 * side], [x - side * lanes * lane, 10 * side])
    c.font = 'bold .52px Arial'
    c.textAlign = 'center'
    c.fillStyle = chalk
    for (let i = 0; i < lanes; i++) {
      c.fillText(String(i+1), x - side * lane * (lanes - i - 0.5), 10 * side + 0.67)
    }
  }
  c.restore()
}

function courts(c) {
  const { x, z, w, d, half, gap } = yard.court
  const red = '#ae5848', green = '#468369'
  function key(z, sign) {
    c.save()
    c.translate(x, z)
    c.scale(1, sign)
    c.beginPath()
    c.moveTo(-2.1, 0)
    c.arc(0, 5.6, 2.1, Math.PI, 0, true)
    c.lineTo(2.1, 0)
    c.fillStyle = red
    c.fill()
    c.lineWidth = 0.075
    c.strokeStyle = chalk
    c.stroke()
    stripe(c, chalk, 0.075, [-2.1, 5.6], [2.1, 5.6])
    for (const s of [-1, 1]) {
      for (const y of [1.4, 2.4, 3.45, 4.5]) stripe(c, chalk, 0.075, [s*2.1, y], [s*2.34, y])
    }
    c.beginPath()
    c.moveTo(-6.25, 0)
    c.arc(0, 1.64, 6.25, Math.PI, 0, true)
    c.lineTo(6.25, 0)
    c.stroke()
    c.restore()
  }
  for (const [start, depth] of [[z - d/2, d], [z - d/2 - gap - half, half]]) {
    fill(c, green, x-w/2, start, w, depth)
    key(start + depth, -1)
    if (depth === d) {
      key(start, 1)
      ring(c, x, z, 1.96, red)
      ring(c, x, z, 1.96, chalk, 0.08)
      stripe(c, chalk, 0.075, [x-w/2,z], [x+w/2,z])
      c.strokeStyle = '#eac87d'
      c.lineWidth = 0.06
      c.strokeRect(x-5.6, z-8.5, 11.2, 17)
      for (const i of [-1,1]) stripe(c, '#eac87d', 0.055, [x-5.6,z+i*2.8], [x+5.6,z+i*2.8])
    }
    c.lineWidth = 0.09
    c.strokeStyle = chalk
    c.strokeRect(x-w/2, start, w, depth)
  }
  const { wall } = yard
  fill(c, '#afa48f', wall.x-wall.w/2, wall.z, wall.w, 14)
  c.lineWidth = 0.07
  for (const offset of [-7.65,0.35]) {
    c.strokeRect(wall.x+offset, wall.z, 7.3, 13.7)
    stripe(c, chalk, 0.07, [wall.x+offset, -17.5], [wall.x+offset+7.3, -17.5])
  }
}

// The street on the other sides of the park, with rounded corners, a dark
// line of dirt along the curb, and worn paint at the crossings.
function street(c) {
  const { west, east, wide, corner } = yard.street, asphalt = '#585656', curb = '#8f897d'
  const near = [west + wide/2, east - wide/2], round = corner - wide/2
  for (const [i, x] of near.entries()) {
    const out = i ? 1 : -1
    fill(c, asphalt, i ? x : -42, -42, 42 - Math.abs(x), 84)
    stripe(c, curb, .2, [x - out*.1, -42], [x - out*.1, yard.south - round])
    // The corner at the bottom.
    c.beginPath()
    c.moveTo(x, yard.south - round)
    c.arcTo(x, yard.south, x - out*round, yard.south, round)
    c.lineTo(x - out*.01, yard.south + .01)
    c.closePath()
    c.fillStyle = asphalt
    c.fill()
    c.beginPath()
    c.moveTo(x - out*.1, yard.south - round)
    c.arcTo(x - out*.1, yard.south - .1, x - out*round, yard.south - .1, round - .1)
    c.lineWidth = .2
    c.strokeStyle = curb
    c.stroke()
    // Zebra stripes across the street that goes along the park.
    for (let z = yard.south + .5; z < 41.6; z += 1.05) fill(c, '#d6d1c258', x - out*(round + 1.9) - .85, z, 1.7, .55)
    for (let z = -40; z < 30; z += 7) fill(c, '#d9c27a4d', i ? 41.6 : -39.4, z, .12, 3)
  }
  for (const x of near) stripe(c, '#2622222e', .5, [x + (x < 0 ? -.3 : .3), -42], [x + (x < 0 ? -.3 : .3), yard.south - round])
}

// The blue pavement mural, compass rose and chalk squares are paint only.
function playground(c) {
  const { x, z, radius } = yard.plaza
  ring(c, x, z, 11, '#c9b89d')
  ring(c, x, z, radius - 2.8, '#998f80')
  for (let r = 4.9; r < 11; r += 1.5) ring(c, x, z, r, '#574e4138', 0.033)
  c.save()
  c.translate(-2.2,-21)
  c.scale(1,0.77)
  ring(c,0,0,6.15,'#79b0d3')
  ring(c,0,0,6.15,'#c8d7d5',0.11)
  c.clip()
  for (const pts of [
    [[-6,-3],[-4,-4],[-1.5,-3.5],[-2,-2],[-3.5,-1],[-3,.4],[-4,-.4]],
    [[-3,.3],[-2,0],[-1,1],[-2,3.2],[-2.6,4.4],[-2.4,2]],
    [[-.7,-1],[1,-1.7],[2,0],[1,2.7],[.3,2.1]],
    [[-.7,-1.8],[.5,-3.2],[4,-3.6],[6,-2.5],[4.6,-1.7],[3.2,.5],[2,-1]],
    [[3.4,2.5],[5,1.6],[5.5,3.2],[4,3.6]],
    [[-5,5],[-2,4.7],[2,5],[5,4.4],[4,7],[-5,7]],
  ]) {
    stripe(c, '#daebdf', .09, ...pts, pts[0])
    c.fillStyle = pts[0][1] === 5 ? chalk : '#608b79'
    c.fill()
  }
  c.restore()
  c.save()
  c.translate(12.9,28.8)
  ring(c,0,0,2,'#5b6771')
  for (let i = 0; i < 16; i++) {
    c.rotate(tau/16)
    stripe(c, chalk, .028, [-.18,0],[0,1.91],[.18,0])
    c.fillStyle = i%2 ? chalk : '#f3c465'
    c.fill()
  }
  c.restore()
  for (let i = 0; i < 8; i++) {
    const count = i%3 === 1 ? 2 : 1
    for (let k = 0; k < count; k++) {
      const x = 13.6 + (k - count / 2) * .68, z = 9 - .68*i
      c.strokeStyle = '#ece6ccc0'
      c.lineWidth = .04
      fill(c, ['#74b5c479','#fcad7770','#a9c2888f'][i%3], x,z,.68,.68)
      c.strokeRect(x,z,.68,.68)
      c.fillStyle = chalk
      c.font = 'bold .34px Arial'
      c.fillText(String(1+i+Math.floor((i+1)/3)+k), x+.21, z+.47)
    }
  }
}

export async function pavement(layout, low, pause) {
  const c = canvas(low ? yard.low.paintSize : yard.paintSize)
  const rand = createRandom(yard.artSeed)
  c.scale(c.canvas.width/span, c.canvas.height/span)
  c.translate(span/2, span/2)
  fill(c, '#797979', -span/2, -span/2, span, span)
  fill(c, '#a7a299', 15.5, -34, 8, 66)
  fill(c, '#bab4a7', -30, -34, 53, 4)
  fill(c, '#bfb9ad', -42, 32, 84, 5)
  fill(c, '#bfb9ad', -33, -42, 4, 76)
  fill(c, '#bfb9ad', -33, -42, 33, 8)
  fill(c, '#585656', -42, 37, 84, 5)
  for (let x = -42; x < 42; x += 2) stripe(c, '#37332b78', .023, [x,32], [x,37])
  for (let z = -42; z < 32; z += 2) stripe(c, '#37332b78', .023, [-33,z], [-29,z])
  for (let x = -29; x < 0; x += 2) stripe(c, '#37332b78', .023, [x,-42], [x,-34])
  for (let z = -34; z < 32; z += 2.2) stripe(c, '#443a3270', .023, [15.5,z], [23,z])
  for (const z of [32,34.5,36.68,37]) stripe(c, '#443a326b', .035, [-42,z],[42,z])
  street(c)
  for (const x of [-20,-5,12]) {
    fill(c, '#594942', x,36.21,.93,.47)
    for (let i = 0; i < 14; i++) fill(c, '#191820', x+.042+i*.062,36.25,.036,.38)
  }
  playground(c)
  field(c)
  courts(c)
  await pause()

  // Hairline repairs, chips in the painted lines and mottling in the asphalt.
  for (let i = 0; i < 185; i++) {
    let x = rand.range(-30,23), z = rand.range(-33,36), a = rand()*tau
    const points = [[x,z]]
    for (let j = 0; j < 24; j++) {
      a += rand.range(-.67,.67)
      x += Math.cos(a)*rand()*.24
      z += Math.sin(a)*rand()*.24
      points.push([x,z])
    }
    stripe(c,'#342d2828',.038,...points)
    stripe(c,'#211f2544',.014,...points)
  }
  for (let i = 0; i < 14000; i++) {
    fill(c, i%2 ? '#faf4d624' : '#201c2636', rand.range(-30,24), rand.range(-34,37), rand()*.11, rand()*.045)
  }
  for (const b of layout.boxes) {
    if (b.kind === 'door') continue
    const reach = Math.min(b.h*.5,1.3)
    for (let i = 1; i <= 8; i++) {
      const r = reach*(i/8)**2
      fill(c, '#1d19200e', b.x-b.w/2-r,b.z-b.d/2-r,b.w+2*r,b.d+2*r)
    }
    if (b.kind === 'trunk') {
      ring(c,b.x,b.z,1,'#736457')
      ring(c,b.x,b.z,1,'#ddd4bf',.12)
    }
  }
  for (const [x,z] of yard.trees) {
    for (let i = 0; i < 310; i++) {
      const a = rand()*tau, r = rand()**1.7*6
      c.fillStyle = rand.pick(['#bb893d','#8c592e','#a0a444','#70492c'])
      c.beginPath()
      c.ellipse(x+r*Math.cos(a),z+r*Math.sin(a),.065,.026,a,0,tau)
      c.fill()
    }
  }
  return c
}

function masonry() {
  const c = canvas(1024), rand = createRandom(yard.artSeed)
  fill(c, '#cbb6a6', 0, 0, 1024, 1024)
  for (let row = 0; row < 48; row++) {
    const y = row*1024/48
    for (let i = -1; i < 16; i++) {
      const x = i*64 + row%2*32
      fill(c, rand.pick(['#bb7253','#b96b51','#b7654a','#ad624a','#c47960','#ad5942','#b96c50']), x,y,62,19.6)
      fill(c, '#67392369', x,y,62,1.8)
      fill(c, '#ffe9bf45', x,y+18,62,1)
    }
  }
  return c
}

// Tileable multi-scale noise packed into the three colour channels.
function aggregate() {
  const c = canvas(512), rand = createRandom(yard.artSeed)
  const img = c.createImageData(512,512)
  const tile = new Float32Array(512*512)
  for (let i = 0; i < tile.length; i++) tile[i] = rand()*255
  function sample(u,v,period) { return tile[(u%period) + (v%period)*512] }
  function interp(x,z,period) {
    const i = Math.floor(x), j = Math.floor(z), u = x-i, v = z-j
    return (sample(i,j,period)*(1-u)+sample(i+1,j,period)*u)*(1-v)
      + (sample(i,j+1,period)*(1-u)+sample(i+1,j+1,period)*u)*v
  }
  for (let i = 0; i < tile.length; i++) {
    const x = i%512, z = i>>9
    img.data[4*i] = tile[i]
    img.data[4*i+1] = .6*interp(x/32,z/32,16)+.27*interp(x/16,z/16,32)+.13*interp(x/8,z/8,64)
    img.data[4*i+2] = .62*interp(x/4,z/4,128)+.38*interp(x/2,z/2,256)
    img.data[4*i+3] = 255
  }
  c.putImageData(img,0,0)
  return c
}

function notice() {
  const c = canvas(384,512)
  fill(c,'#1d634e',0,0,384,512)
  c.strokeStyle = chalk
  c.lineWidth = 4
  c.strokeRect(12,12,360,488)
  c.fillStyle = chalk
  c.textAlign = 'center'
  c.font = 'bold 45px Arial'
  c.fillText('SCHOOLYARD',192,79)
  c.font = 'bold 26px Arial'
  c.fillText('COMMUNITY COURTS',192,120)
  fill(c,chalk,34,151,316,4)
  c.font = '25px Arial'
  for (const [i, line] of ['Open until dusk','Keep gates clear','Look out for runners','No glass on the courts','Please keep the yard clean'].entries()) c.fillText(line,192,219+i*53)
  return c
}

export async function paint(layout, low, pause) {
  const paving = await pavement(layout,low,pause)
  await pause()
  return { paving, noise: aggregate(), brick: masonry(), notice: notice() }
}
