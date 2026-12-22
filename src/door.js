import { CatmullRomCurve3, Mesh, Path, Shape, ShapeGeometry, TubeGeometry, Vector3 } from 'three'
import { door, room } from './config.js'
import { box, frame, group, paint, place, plane, turned } from './forms.js'

export function createDoor(wall) {
  const { width: w, height: h, thickness, casing, casingDepth } = door
  const face = thickness / 2
  const trim = paint(room.woodwork)
  const white = paint('#f8f4ec', { roughness: 0.55 })
  const brass = paint('#d29a5a', { metalness: 0.91, roughness: 0.24 })
  const dark = paint('#624435', { roughness: 0.44, metalness: 0.66 })
  const root = group(wall, -door.z, 0, 0)
  const surround = w + casing * 2
  const top = h + casing

  box(root, paint('#624435'), w + 0.03, h + 0.01, 0.008, 0, h / 2 + 0.005, 0.005)
  frame(root, trim, surround, top, [
    [0, 0], [0, 0.041], [0.005, casingDepth], [0.014, casingDepth],
    [0.02, 0.044], [0.026, 0.04], [casing - 0.015, 0.039],
    [casing - 0.012, 0.043], [casing - 0.008, 0.043],
    [casing - 0.004, 0.038], [casing - 0.004, 0.006],
  ], 0, top / 2, 0, true)

  // Rails and stiles surround four inset panels with beveled fields.
  const stile = 0.109
  const middle = 0.115
  const panelW = (w - 2 * stile - middle) / 2
  const bottomRail = 0.17
  const midRail = 0.845
  const upperPanel = 1.025
  const topRail = h - 0.113
  const recess = paint('#d5cabc')
  const field = paint('#f1eee7')
  const panelProfile = [
    [0, face], [0.006, face - 0.006], [0.009, face - 0.007],
    [0.013, 0.01], [0.021, 0.01], [0.036, 0.018],
  ]
  const slab = new Shape()
  slab.moveTo(-w / 2, 0.009)
  slab.lineTo(-w / 2, h)
  slab.lineTo(w / 2, h)
  slab.lineTo(w / 2, 0.009)
  slab.closePath()
  for (const side of [-1, 1]) {
    const x = side * (middle + panelW) / 2
    for (const [low, high] of [[bottomRail, midRail], [upperPanel, topRail]]) {
      const center = (high + low) / 2
      const height = high - low
      const hole = new Path()
      hole.moveTo(x - panelW / 2, low)
      hole.lineTo(x + panelW / 2, low)
      hole.lineTo(x + panelW / 2, high)
      hole.lineTo(x - panelW / 2, high)
      hole.closePath()
      slab.holes.push(hole)
      plane(root, recess, panelW, height, x, center, 0.009)
      frame(root, white, panelW, height, panelProfile, x, center)
      plane(root, field, panelW - 0.072, height - 0.072, x, center, 0.018)
    }
  }
  const finish = paint('#f9f7f0', { roughness: 0.48 })
  place(root, new Mesh(new ShapeGeometry(slab), finish), 0, 0, face)

  for (const y of [0.22, 1.01, 1.8]) {
    turned(root, brass, [
      [0, -0.047], [0.008, -0.047], [0.008, 0.047], [0, 0.047],
    ], w / 2, y, 0.042, 24).name = 'hardware'
  }
  const knob = group(root, -w / 2 + door.knobInset, door.knobHeight, face)
  knob.name = 'hardware'
  knob.rotation.x = Math.PI / 2
  turned(knob, dark, [[0.035, 0], [0.035, 0.004], [0, 0.004]], 0, 0, 0)
  turned(knob, brass, [
    [0.033, 0.003], [0.033, 0.006], [0.03, 0.009], [0.021, 0.009],
    [0.017, 0.013], [0.012, 0.014], [0.012, 0.029],
    [0.022, 0.033], [0.028, 0.041], [0.029, 0.051],
    [0.025, 0.061], [0.017, 0.067], [0.009, door.knobDepth - face], [0, door.knobDepth - face],
  ], 0, 0, 0, 64)
  box(knob, dark, 0.003, 0.001, 0.01, 0, door.knobDepth - face, 0)

  const plate = group(wall, -door.switchZ, door.switchHeight, 0)
  plate.name = 'lightSwitch'
  box(plate, trim, 0.076, 0.119, 0.011, 0, 0, 0.005, 0.005)
  box(plate, recess, 0.021, 0.033, 0.003, 0, 0, 0.011, 0.001)
  const lever = group(plate, 0, 0, 0.011)
  lever.name = 'toggle'
  lever.rotation.x = -0.48
  box(lever, white, 0.013, 0.014, 0.021, 0, 0, 0.007, 0.002)
  for (const y of [-0.039, 0.039]) {
    box(plate, recess, 0.006, 0.006, 0.002, 0, y, 0.011, 0.001)
  }

  // Outlet below the switch. A plug in the upper socket feeds a cable that
  // drops to the floor and runs off under the bed.
  const outlet = group(wall, -door.switchZ, door.outletHeight, 0)
  box(outlet, trim, 0.072, 0.116, 0.009, 0, 0, 0.0045, 0.004)
  for (const y of [-0.025, 0.025]) {
    box(outlet, white, 0.036, 0.04, 0.006, 0, y, 0.011, 0.006)
    for (const x of [-0.006, 0.006]) box(outlet, dark, 0.0025, 0.01, 0.002, x, y + 0.004, 0.014)
  }
  const rubber = paint('#202024', { roughness: 0.6 })
  const plug = group(outlet, 0, 0.025, 0.014)
  plug.name = 'hardware'
  box(plug, rubber, 0.026, 0.034, 0.024, 0, 0, 0.012, 0.005)
  const cable = new Mesh(new TubeGeometry(new CatmullRomCurve3([
    [0, -0.017, 0.016], [0.004, -0.09, 0.03], [0.012, -0.37, 0.05], [0.03, -0.436, 0.08],
    [0.09, -0.4415, 0.16], [0.2, -0.4415, 0.2], [0.32, -0.4415, 0.21],
  ].map(p => new Vector3(...p))), 48, 0.0035, 6), rubber)
  cable.name = 'hardware'
  place(plug, cable)
}
