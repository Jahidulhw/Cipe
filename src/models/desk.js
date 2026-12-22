import { MeshBasicMaterial, PointLight, Vector3 } from 'three'
import { furniture } from '../config.js'
import { black, block, cylinder, group, metal, oval, paint, place, rubber, turned, wire } from './kit.js'
import { board, contact } from './finishes.js'
import { nickel, paintedTop, shadeDesk } from './deskFinish.js'
import { monitors } from './screens.js'
import { inputTray } from './deskInput.js'
import { refreshments } from './deskDrinks.js'
import { electronics } from './deskElectronics.js'
import { sideShelf, deskClutter } from './deskClutter.js'

const desk = furniture.desk
const depth = desk.d * desk.depthScale

// The display, headset and two USB extensions all return to separate ports
// at the back of the tower. Work in true metres, including cable thickness.
function cableRouter(top, pc) {
  function onDesk(object, point) {
    return top.worldToLocal(object.localToWorld(new Vector3(...point))).toArray()
  }
  return function connect(device, socket, slot, path) {
    const plug = block(pc, black, -0.042, 0.219 + slot * 0.036, -0.216, 0.018, 0.012, 0.03, 0.003)
    const [px, py, pz] = onDesk(plug, [0, 0, -0.012])
    const [x] = path.at(-1)
    const r = slot === 1 || slot === 4 ? 0.0035 : 0.00235
    const back = -depth / 2
    wire(top, rubber, r, [
      onDesk(device, socket), ...path,
      [x, r + 0.001, back + 0.015], [x, 0.002, back - 0.004],
      [x, -0.012, back - 0.014], [x, -0.038, back - 0.018],
      [x + (px - x) * 0.12, -0.22, back - 0.018], [px - (px - x) * 0.39, py - 0.09, back - 0.015],
      [px - 0.024, py - 0.039, pz - 0.038], [px, py, pz - 0.019], [px, py, pz],
    ], 91)
  }
}

function tower(base) {
  block(base,black,0,0.236,0,0.204,0.434,0.406,0.009)
  block(base,'#222434',0,0.237,0.203,0.194,0.423,0.017,0.013)
  for(let i=0;i<3;i++) {
    const y=0.117+i*0.125
    cylinder(base,rubber,0,y,0.213,0.061,0.006).rotation.x=Math.PI/2
    const ring=new MeshBasicMaterial({color:['#353465','#484175','#664476'][i]})
    turned(base,ring,[[0.05,0],[0.052,0.005],[0.056,0.005],[0.058,0]],0,y,0.219,40).rotation.x=Math.PI/2
    for (let j=0;j<7;j++) {
      const blade=group(base,0,y,0.218)
      blade.rotation.z=j*Math.PI*2/7
      oval(blade,'#414157',0,0.027,0,0.021,0.047,0.006,10).rotation.z=0.45
    }
    cylinder(base,black,0,y,0.221,0.017,0.009).rotation.x=Math.PI/2
  }
  for(const x of [-0.074,0.074]) block(base,black,x,0.012,0,0.021,0.024,0.366)
}

function casework(base, wood) {
  const { w, h, tray } = desk
  const oak = wood.honey.clone()
  oak.color.setRGB(3.45, 2.42, 1.58)
  const edge = depth / 2
  // Pale laminate core showing along the front, with a narrow dark lip.
  board(base, oak, 0, h - 0.021, 0, w, 0.036, depth, 0.0035)
  block(base, '#473932', 0, h - 0.0035, 0, w + 0.002, 0.006, depth + 0.002, 0.0016)
  board(base, oak, 0, h - 0.06, edge - 0.035, w - 0.04, 0.043, 0.021)
  board(base, oak, 0, h - 0.237, -0.188, w - 0.056, 0.37, 0.02)
  for (const s of [-1, 1]) {
    const x = (w / 2 - 0.027) * s
    board(base, oak, x, (h - 0.039) / 2, -0.005, 0.027, h - 0.039, depth - 0.048)
    block(base, rubber, x, 0.011, -0.005, 0.035, 0.022, depth - 0.043, 0.004)
    for (const y of [0.083, h - 0.063]) {
      for (const z of [-0.21, 0.205]) {
        cylinder(base, metal, x + s * 0.014, y, z, 0.005, 0.002).rotation.z = Math.PI / 2
        block(base, '#4a4341', x + s * 0.0152, y, z, 0.0005, 0.001, 0.006).rotation.x = 0.67
      }
    }
    const rail = group(base, tray.x + s * (tray.w / 2 + 0.006), h - tray.drop - 0.013, 0.092)
    block(rail, black, 0, 0.004, -0.048, 0.011, 0.034, 0.395, 0.002)
    block(rail, nickel, 0, 0, 0.112, 0.011, 0.019, 0.401, 0.002)
    for (const z of [-0.187, 0.102]) block(rail, metal, 0, 0.046, z, 0.014, 0.083, 0.028)
  }
  // Three drawers and a plinth beneath the left end.
  const bank = group(base, -0.573, 0, -0.01)
  board(bank, oak, 0, 0.366, -0.021, 0.269, 0.675, depth - 0.085)
  block(bank, '#514131', 0, 0.36, edge - 0.06, 0.27, 0.645, 0.018)
  for (let j = 0; j < 3; j++) {
    const y = 0.166 + 0.209 * j, z = edge - 0.042
    board(bank, oak, 0, y, z, 0.27, 0.205, 0.021, 0.004)
    wire(bank, black, 0.006, [[-0.05,y+0.035,z+0.01],[-0.047,y+0.035,z+0.03],
      [0,y+0.035,z+0.033],[0.047,y+0.035,z+0.03],[0.05,y+0.035,z+0.01]])
  }
  const pc = group(base, 0.572, 0, -0.012)
  tower(pc)
  contact(base, 0, 0.002, 0, w * 0.97, depth, 0.52)
  return { pc, oak }
}

function wastebasket(root) {
  const { x, z } = furniture.basket
  const bin = group(root, x, 0, z)
  bin.rotation.y = 0.09
  const yellow = paint('#e5ac38', { roughness: 0.43 })
  block(bin, yellow, 0, 0.008, 0, 0.209, 0.016, 0.209, 0.006)
  for (let i = 0; i < 4; i++) {
    const wall = group(bin)
    wall.rotation.y = i * Math.PI / 2
    const face = block(wall, yellow, 0, 0.154, 0.119, 0.267, 0.308, 0.005, 0.002)
    const pts = face.geometry.attributes.position
    for (let j = 0; j < pts.count; j++) pts.setX(j, pts.getX(j) * (0.89 + pts.getY(j) * 0.71))
    face.rotation.x = 0.107
    block(wall, '#ffcf57', 0, 0.307, 0.136, 0.278, 0.009, 0.008, 0.003)
  }
  for (let i = 0; i < 6; i++) oval(bin, '#bcb5a9', Math.sin(i*2)*0.06, 0.058+i*0.021, Math.cos(i*2)*0.052, 0.101, 0.098, 0.093, 7)
  contact(bin, 0, 0.002, 0, 0.22, 0.22)
}

export function addDesk(root, wood) {
  const base = group(root, desk.x, 0, desk.z)
  base.rotation.y = desk.yaw
  const { pc, oak } = casework(base, wood)
  const top = group(base, 0, desk.h, 0)
  top.name = 'desktop'
  paintedTop(top, desk.w, depth)
  const connect = cableRouter(top, pc)
  monitors(top, connect, oak)
  sideShelf(top, oak)
  inputTray(top, connect)
  refreshments(top)
  electronics(top, connect)
  deskClutter(top)
  if (wood.deskLight) shadeDesk(base, wood.deskLight)
  wastebasket(root)
}

export function screenLight(scene) {
  const { x, z, h, yaw, tray, screenGlow, keyGlow } = desk
  const lights = group(scene, x, h, z)
  lights.rotation.y = yaw
  place(lights, new PointLight(0xc4b6ff, screenGlow, 1.38, 1.7), -0.05, 0.269, 0.24)
  place(lights, new PointLight(0x56ff8c, keyGlow, 0.35, 1.6), -0.136, -tray.drop + 0.064, depth / 2 + 0.071)
}
