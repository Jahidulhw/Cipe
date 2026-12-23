import {
  Color, LineCurve3, Mesh, MeshBasicMaterial, PointLight, SpotLight, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { door, fan, lighting, room, windowCover } from './config.js'
import { box, frame, group, paint, place, plane, turned } from './forms.js'
import { createCurtain } from './curtain.js'
import { createDoor } from './door.js'

const railY = room.height - room.creamBand
const panelProfile = [
  [0, 0], [0.003, 0.007], [0.006, 0.01],
  [0.011, 0.01], [0.014, 0.006], [0.017, 0],
]

function panelLayout(width, side) {
  const margin = room.panelMargin
  const panels = []
  function span(from, to, count) {
    // A strip of wall too narrow for a panel stays plain.
    if (to - from < 0.3) return
    const w = (to - from - margin * (count + 1)) / count
    const h = railY - room.baseHeight - margin * 2
    for (let i = 0; i < count; i++) {
      const x = from + margin + w / 2 + i * (w + margin)
      panels.push({ x, y: room.baseHeight + margin + h / 2, w, h })
    }
  }
  if (side === 'left') {
    const gap = door.width / 2 + door.casing
    span(-width / 2, -door.z - gap, 1)
    span(-door.z + gap, width / 2, 1)
  } else if (side === 'right') {
    const gap = windowCover.width / 2 + windowCover.overlap
    span(-width / 2, windowCover.z - gap, 1)
    span(windowCover.z + gap, width / 2, 1)
  } else {
    span(-width / 2, width / 2, 3)
  }
  return panels
}

function addBase(wall, material, from, to) {
  if (to - from < 0.005) return
  const x = (from + to) / 2
  const w = to - from
  const d = room.baseDepth
  const h = room.baseHeight
  box(wall, material, w, h - 0.011, d, x, (h - 0.011) / 2, d / 2, 0.002)
  box(wall, material, w, 0.017, d - 0.004, x, h - 0.0085, (d - 0.004) / 2, 0.004)
  box(wall, material, w, 0.018, d + 0.009, x, 0.009, (d + 0.009) / 2, 0.005)
}

// Wall-local X goes to the viewer's right and Z points into the room.
function createWall(scene, side, w, x, z, rotation) {
  const wall = group(scene, x, 0, z)
  wall.name = side
  wall.rotation.y = rotation
  const panels = panelLayout(w, side)
  const plaster = paint(room.paint)
  if (side === 'left') {
    // Around the doorway: either side of it, and above it up to the rail.
    const left = -door.z - door.width / 2, right = -door.z + door.width / 2
    plane(wall, plaster, left + w / 2, railY, (left - w / 2) / 2, railY / 2, 0).name = 'plaster'
    plane(wall, plaster, w / 2 - right, railY, (right + w / 2) / 2, railY / 2, 0).name = 'plaster'
    plane(wall, plaster, door.width, railY - door.height, -door.z, (railY + door.height) / 2, 0).name = 'plaster'
  } else {
    plane(wall, plaster, w, railY, 0, railY / 2, 0).name = 'plaster'
  }
  plane(wall, paint(room.band), w, room.creamBand, 0, railY + room.creamBand / 2, 0).name = 'plaster'

  const trim = paint(room.paint, { roughness: 0.59 })
  for (const p of panels) {
    frame(wall, trim, p.w, p.h, panelProfile, p.x, p.y)
  }
  box(wall, trim, w, 0.045, 0.018, 0, railY, 0.009, 0.004)
  box(wall, trim, w, 0.016, 0.031, 0, railY + 0.017, 0.0155, 0.004)
  box(wall, trim, w, 0.012, 0.023, 0, railY - 0.019, 0.0115, 0.003)

  const base = paint('#e9e1d7')
  if (side === 'left') {
    const gap = door.width / 2 + door.casing
    addBase(wall, base, -w / 2, -door.z - gap)
    addBase(wall, base, -door.z + gap, w / 2)
    createDoor(wall)
  } else {
    addBase(wall, base, -w / 2, w / 2)
  }
  if (side === 'right') createCurtain(wall)
}

// A caged ceiling fan. The glowing ring around the blades is the room's main
// light, hung from the canopy on thin dark spokes that clear the blade tips.
function lightingAndFixture(scene) {
  const fixture = group(scene, 0, room.height, 0)
  fixture.name = 'fixture'
  const metal = paint('#9a9ca1', { metalness: 0.2, roughness: 0.45 })
  // Lit mostly from below by the ring, so keep the undersides a clean grey.
  const blade = paint('#c3c5ca', { roughness: 0.6, emissive: '#55565b' })
  const dark = paint('#26262b', { metalness: 0.5, roughness: 0.45 })
  const y = -fan.drop
  turned(fixture, metal, [[0, -0.034], [0.048, -0.034], [0.06, -0.022], [0.063, 0]], 0, 0, 0, 40)
  turned(fixture, metal, [[0.012, y + 0.04], [0.012, -0.03]], 0, 0, 0, 16)
  turned(fixture, metal, [
    [0, y - 0.046], [0.028, y - 0.045], [0.056, y - 0.034], [0.068, y - 0.012],
    [0.068, y + 0.016], [0.05, y + 0.032], [0.014, y + 0.042],
  ], 0, 0, 0, 40)

  const rotor = group(fixture, 0, y - 0.012, 0)
  rotor.name = 'rotor'
  for (let i = 0; i < fan.blades; i++) {
    const arm = group(rotor)
    arm.rotation.y = i * Math.PI * 2 / fan.blades
    box(arm, dark, 0.05, 0.008, 0.026, 0.078, 0.004, 0, 0.002)
    const reach = fan.ring / 2 - 0.04
    const length = reach - 0.085
    box(arm, blade, length, 0.006, fan.bladeWidth, 0.085 + length / 2, 0, 0, 0.003).rotation.x = 0.16
  }

  const ring = new Mesh(
    new TorusGeometry(fan.ring / 2, fan.tube, 16, 96),
    new MeshBasicMaterial({ color: new Color('#fff6e8').multiplyScalar(fan.glow) }),
  )
  ring.name = 'bulb'
  ring.rotation.x = Math.PI / 2
  place(fixture, ring, 0, y, 0)
  for (let i = 0; i < fan.spokes; i++) {
    const a = (i + 0.5) * Math.PI * 2 / fan.spokes
    const from = new Vector3(0.014 * Math.cos(a), -0.06, 0.014 * Math.sin(a))
    const to = new Vector3(fan.ring / 2 * Math.cos(a), y + fan.tube * 0.6, fan.ring / 2 * Math.sin(a))
    place(fixture, new Mesh(new TubeGeometry(new LineCurve3(from, to), 1, 0.0035, 6), dark))
  }

  const ceilingLight = new SpotLight(lighting.warm, lighting.overhead, 0, Math.PI / 2, 0.38)
  ceilingLight.castShadow = true
  ceilingLight.shadow.mapSize.set(2048, 2048)
  ceilingLight.shadow.focus = 0.82
  ceilingLight.shadow.camera.near = 0.25
  ceilingLight.shadow.camera.far = 5
  ceilingLight.shadow.radius = 3
  ceilingLight.shadow.normalBias = 0.006
  ceilingLight.shadow.bias = -0.00012
  ceilingLight.name = 'ceilingLight'
  // Hang the source just under the hub so the blades above it cast nothing.
  place(scene, ceilingLight, 0, room.height - fan.drop - 0.07, 0)

  for (const side of [-1, 1]) {
    const z = windowCover.z + side * windowCover.width / 3
    const light = new PointLight(lighting.daylight, lighting.windowFill, 5.6, 1.7)
    place(scene, light, room.width / 2 + 0.47, windowCover.lift + windowCover.heightScale * 1.38, z)
  }
}

export function createRoom(scene) {
  const { width, height, depth } = room
  const floor = plane(scene, paint('#a77044'), width, depth, 0, 0, 0)
  floor.name = 'floor'
  floor.rotation.x = -Math.PI / 2
  const ceiling = plane(scene, paint(room.ceiling), width, depth, 0, height, 0)
  ceiling.name = 'ceiling'
  ceiling.rotation.x = Math.PI / 2

  createWall(scene, 'back', width, 0, -depth / 2, 0)
  createWall(scene, 'desk', width, 0, depth / 2, Math.PI)
  createWall(scene, 'left', depth, -width / 2, 0, Math.PI / 2)
  createWall(scene, 'right', depth, width / 2, 0, -Math.PI / 2)
  lightingAndFixture(scene)
}
