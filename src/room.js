import { Color, Float32BufferAttribute, MeshBasicMaterial, PointLight, SpotLight } from 'three'
import { door, lighting, room, windowCover } from './config.js'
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
  plane(wall, paint(room.paint), w, railY, 0, railY / 2, 0).name = 'plaster'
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

function lightingAndFixture(scene) {
  const fixture = group(scene, 0, room.height, 0)
  fixture.name = 'fixture'
  const metal = paint('#b98c5d', { metalness: 0.85, roughness: 0.29 })
  const glass = new MeshBasicMaterial({ vertexColors: true })
  turned(fixture, metal, [
    [0.173, -0.063], [0.192, -0.054], [0.193, -0.038], [0.178, -0.029],
    [0.184, -0.013], [0.185, 0],
  ], 0, 0, 0, 64)
  const diffuser = turned(fixture, glass, [
    [0, -0.126], [0.061, -0.122], [0.113, -0.108],
    [0.152, -0.086], [0.174, -0.062], [0.175, -0.051],
  ], 0, 0, 0, 64)
  diffuser.name = 'bulb'
  const points = diffuser.geometry.attributes.position
  const colors = []
  const light = new Color('#ffe7bd')
  for (let i = 0; i < points.count; i++) {
    const radius = Math.hypot(points.getX(i), points.getZ(i)) / 0.175
    colors.push(...light.clone().multiplyScalar(0.95 + 9 * (1 - radius ** 4)).toArray())
  }
  diffuser.geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  turned(fixture, metal, [
    [0, -0.14], [0.013, -0.137], [0.024, -0.125], [0.024, -0.122],
  ], 0, 0, 0)

  const ceilingLight = new SpotLight(lighting.warm, lighting.overhead, 0, Math.PI / 2, 0.38)
  ceilingLight.castShadow = true
  ceilingLight.shadow.mapSize.set(2048, 2048)
  ceilingLight.shadow.focus = 0.82
  ceilingLight.shadow.camera.near = 0.25
  ceilingLight.shadow.camera.far = 5
  ceilingLight.shadow.radius = 3
  ceilingLight.shadow.normalBias = 0.006
  ceilingLight.shadow.bias = -0.00012
  place(scene, ceilingLight, 0, room.height - 0.15, 0)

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
