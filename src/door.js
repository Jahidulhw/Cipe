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

  addBedsideFixtures(wall)
}

function addBedsideFixtures(wall) {
  // Both plates stand just proud of the raised wall moulding.
  const ivory = paint('#eae3d5', { roughness: 0.44 })
  const white = paint('#fff9f0', { roughness: 0.36 })
  const inset = paint('#a59b89')
  const slot = paint('#352f2a')
  const fixtures = group(wall)
  fixtures.name = 'bedsideFixtures'
  function faceplate(z, y, width, height) {
    const plate = group(fixtures, -z, y, 0)
    box(plate, inset, width - 0.003, height - 0.003, 0.01, 0, 0, 0.005, 0.004)
    box(plate, ivory, width, height, 0.009, 0, 0, 0.013, 0.004)
    return plate
  }
  function screw(plate, x, y) {
    const head = turned(plate, ivory, [[0.003, 0], [0.0027, 0.001], [0, 0.0014]],
      x, y, 0.0175, 12)
    head.rotation.x = Math.PI / 2
    box(plate, inset, 0.004, 0.0007, 0.0005, x, y, 0.019).rotation.z = 0.32
  }

  const plate = faceplate(door.switchZ, door.switchHeight, 0.143, 0.112)
  plate.name = 'lightSwitch'
  box(plate, inset, 0.025, 0.049, 0.002, 0, 0, 0.018, 0.001)
  box(plate, white, 0.022, 0.045, 0.006, 0, 0, 0.02, 0.002)
  box(plate, slot, 0.015, 0.024, 0.002, 0, 0, 0.023, 0.001)
  const pivot = group(plate, 0, 0, 0.024)
  pivot.name = 'hardware' // exclude the moving lever from the static projection
  const lever = group(pivot)
  lever.name = 'toggle'
  lever.rotation.x = -0.48
  // The projection adds a light map to the faceplate materials. Keep the
  // projecting hardware on its own material so it receives room light.
  const plastic = white.clone()
  box(lever, plastic, 0.012, 0.016, 0.037, 0, 0, 0.013, 0.0025)
  box(lever, plastic, 0.014, 0.02, 0.009, 0, 0, 0.029, 0.002)
  for (const y of [-0.036, 0.036]) screw(plate, 0, y)

  const outlet = faceplate(door.outletZ, door.outletHeight, 0.081, 0.122)
  outlet.name = 'outlet'
  screw(outlet, 0, 0)
  for (const y of [-0.024, 0.024]) {
    box(outlet, inset, 0.037, 0.034, 0.003, 0, y, 0.018, 0.0015)
    box(outlet, ivory, 0.035, 0.032, 0.005, 0, y, 0.02, 0.0025)
    for (const x of [-0.006, 0.006]) {
      box(outlet, slot, 0.0022, x < 0 ? 0.009 : 0.007, 0.001, x, y + 0.005, 0.023)
    }
    box(outlet, slot, 0.005, 0.005, 0.001, 0, y - 0.007, 0.023, 0.0005)
  }
  const rubber = paint('#241e20', { roughness: 0.66 })
  const plug = group(outlet, 0, -0.024, 0.0225)
  plug.name = 'hardware'
  box(plug, rubber, 0.031, 0.036, 0.031, 0, 0, 0.0155, 0.008)
  for (let i = 0; i < 4; i++) {
    box(plug, rubber, 0.013 - i*0.001, 0.004, 0.013, 0, -0.018 - i*0.004, 0.02, 0.001)
  }
  const floor = 0.024 - door.outletHeight + 0.0035
  const cable = new Mesh(new TubeGeometry(new CatmullRomCurve3([
    [0, -0.025, 0.02], [0.009, -0.068, 0.024], [0.03, -0.14, 0.029],
    [0.065, -0.22, 0.035], [0.07, floor + 0.032, 0.055], [0.095, floor, 0.093],
    [0.175, floor, 0.14], [0.32, floor, 0.21],
  ].map(p => new Vector3(...p))), 56, 0.0034, 8), rubber)
  cable.name = 'outletCable'
  place(plug, cable)
  // Small folded white tag around the descending lead.
  const tag = group(plug, 0.03, -0.14, 0.029)
  tag.rotation.z = 0.38
  box(tag, plastic, 0.011, 0.034, 0.011, 0, 0, 0, 0.003)
  box(tag, plastic, 0.044, 0.032, 0.001, 0.021, 0, 0.004).rotation.y = -0.21
}
