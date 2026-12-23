import {
  BackSide, BoxGeometry, CapsuleGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry,
  DirectionalLight, DoubleSide, Fog, GridHelper, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, PointLight, Quaternion, Scene, SphereGeometry, Vector3,
} from 'three'
import { combat, monsters, trophies, world } from '../config.js'
import { createRandom } from './random.js'

// One of Cipe's figures as plain shapes: a base, a body and a head.
export function createFigure(color, height = trophies.height) {
  const figure = new Group()
  figure.name = 'figure'
  const paint = new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25 })
  const base = new Mesh(new CylinderGeometry(0.45, 0.5, 0.12, 16), new MeshLambertMaterial({ color: '#2a2633' }))
  base.position.y = 0.06
  const body = new Mesh(new ConeGeometry(0.32, 0.55, 16), paint)
  body.position.y = 0.4
  const head = new Mesh(new SphereGeometry(0.22, 16, 12), paint)
  head.position.y = 0.82
  figure.add(base, body, head)
  figure.scale.setScalar(height / 1.04)
  return figure
}

const unitBox = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
const shadowGeometry = new CircleGeometry(1, 20).rotateX(-Math.PI / 2)
const shadowMaterial = new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })

// A soft dark disc on the floor that grounds a moving shape without shadow maps.
export function blobShadow(radius) {
  const blob = new Mesh(shadowGeometry, shadowMaterial)
  blob.scale.setScalar(radius)
  blob.position.y = 0.01
  blob.renderOrder = -1
  return blob
}

// The Three.js scene for a layout. dispose() frees everything it made.
export function buildWorld(layout) {
  const scene = new Scene()
  scene.name = 'world'
  // A dome rather than a background colour: seen through the bedroom
  // doorway, only the part inside the doorway may be drawn.
  scene.fog = new Fog(world.sky, ...world.fog)
  const sky = new Mesh(new SphereGeometry(world.far * 0.6, 24, 12),
    new MeshBasicMaterial({ color: world.sky, side: BackSide, fog: false, depthWrite: false }))
  sky.name = 'sky'
  sky.renderOrder = -10
  sky.frustumCulled = false
  sky.onBeforeRender = (renderer, scene, camera) => {
    sky.position.setFromMatrixPosition(camera.matrixWorld)
    sky.updateMatrixWorld()
  }
  scene.add(sky)
  scene.add(new HemisphereLight('#f2f6ff', '#5d5a55', 2.2))
  const sun = new DirectionalLight('#fff2dc', 1.6)
  sun.position.set(30, 50, 20)
  scene.add(sun)

  const floor = new Mesh(new PlaneGeometry(world.size, world.size), new MeshLambertMaterial({ color: world.floor }))
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)
  const grid = new GridHelper(world.size, world.size / 2, world.grid, world.grid)
  grid.position.y = 0.005
  scene.add(grid)

  // One instanced mesh per kind of cover keeps the draw calls to a handful.
  const rng = createRandom(layout.seed ^ 0x5bd1e995)
  const matrix = new Matrix4(), tint = new Color()
  for (const kind of ['wall', 'block', 'low']) {
    const boxes = layout.boxes.filter(box => box.kind === kind)
    const mesh = new InstancedMesh(unitBox, new MeshLambertMaterial({ color: '#ffffff' }), boxes.length)
    boxes.forEach((box, i) => {
      matrix.compose(new Vector3(box.x, 0, box.z), new Quaternion(), new Vector3(box.w, box.h, box.d))
      mesh.setMatrixAt(i, matrix)
      const base = kind === 'wall' ? world.wall : world.cover
      mesh.setColorAt(i, tint.set(base).offsetHSL(0, 0, (rng() - 0.5) * 0.12 - (kind === 'low' ? 0.08 : 0)))
    })
    mesh.name = kind
    scene.add(mesh)
  }

  const door = createWorldDoor(layout.door)
  scene.add(door.root)

  const figure = createFigure(trophies.colors[0], 0.55)
  figure.position.set(layout.figure.x, 0.25, layout.figure.z)
  const figureShadow = blobShadow(0.3)
  figureShadow.position.set(layout.figure.x, 0.01, layout.figure.z)
  scene.add(figure, figureShadow)

  // Coins lying about, and coins dropped by monsters.
  const loot = layout.loot.map(({ x, z, value }) => {
    const mesh = createCoins(value)
    mesh.position.set(x, 0, z)
    scene.add(mesh)
    return { x, z, value, mesh }
  })

  let time = 0
  return {
    scene, door, figure, loot,
    drop(x, z, value) {
      const mesh = createCoins(value)
      mesh.position.set(x, 0, z)
      scene.add(mesh)
      const pile = { x, z, value, mesh }
      loot.push(pile)
      return pile
    },
    take(pile) {
      pile.mesh.removeFromParent()
      loot.splice(loot.indexOf(pile), 1)
    },
    // Colour of the figure hidden here: the shelf slot it will fill.
    paintFigure(color) {
      figure.traverse(mesh => {
        if (mesh.isMesh && mesh.material.emissive && mesh.material.color.getHexString() !== '2a2633') {
          mesh.material.color.set(color)
          mesh.material.emissive.set(color)
        }
      })
    },
    takeFigure() {
      figure.visible = false
      figureShadow.visible = false
    },
    // near: the camera's distance to the door, to fade the beam up close.
    update(dt, urgent, near = Infinity, open = 1) {
      time += dt
      figure.rotation.y += dt * 1.2
      figure.position.y = 0.25 + Math.sin(time * 2.4) * 0.08
      for (const pile of loot) pile.mesh.rotation.y += dt * 1.5
      door.update(time, urgent, near, open)
    },
    dispose() {
      scene.traverse(node => {
        if (node.geometry && !shared.has(node.geometry)) node.geometry.dispose()
        if (node.material && !sharedMaterials.has(node.material)) node.material.dispose()
      })
      scene.clear()
    },
  }
}

// Geometry shared by every world stays loaded when one is unloaded.
const shared = new Set([unitBox, shadowGeometry])
const sharedMaterials = new Set([shadowMaterial])

// The way home: a glowing purple frame around an open doorway that shows
// Cipe's room, with a tall beam above it that shows over the cover from
// anywhere. From behind it is a plain dark panel.
function createWorldDoor({ x, z, yaw }) {
  const { width, height, frame: thick, glow, beam } = world.door
  const root = new Group()
  root.name = 'worldDoor'
  root.position.set(x, 0, z)
  root.rotation.y = yaw
  const frameMaterial = new MeshLambertMaterial({ color: '#2c2238' })
  const post = new BoxGeometry(thick, height + thick, 0.24)
  for (const side of [-1, 1]) {
    const mesh = new Mesh(post, frameMaterial)
    mesh.position.set(side * (width + thick) / 2, (height + thick) / 2, 0)
    root.add(mesh)
  }
  const lintel = new Mesh(new BoxGeometry(width + 2 * thick, thick, 0.24), frameMaterial)
  lintel.position.y = height + thick / 2
  root.add(lintel)
  // A glowing strip around the opening on the front.
  const glowMaterial = new MeshBasicMaterial({ color: glow, fog: false })
  const strips = [[0.03, height, -(width / 2 + 0.015), height / 2], [0.03, height, width / 2 + 0.015, height / 2],
    [width + 0.06, 0.03, 0, height + 0.015]]
  for (const [w, h, sx, sy] of strips) {
    const strip = new Mesh(new BoxGeometry(w, h, 0.02), glowMaterial)
    strip.position.set(sx, sy, -0.125)
    root.add(strip)
  }
  // Seen from behind, the opening is closed.
  const backing = new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ color: '#1b1522' }))
  backing.position.set(0, height / 2, 0.02)
  root.add(backing)
  const beamMaterial = new MeshBasicMaterial({
    color: glow, transparent: true, opacity: 0.6, depthWrite: false, fog: false, side: DoubleSide,
  })
  const shaft = new Mesh(new CylinderGeometry(0.35, 0.6, beam, 16, 1, true), beamMaterial)
  shaft.position.y = height + beam / 2
  root.add(shaft)
  const light = new PointLight(glow, 20, 12, 1.6)
  light.position.set(0, height * 0.6, -0.6)
  root.add(light)
  const color = new Color(glow), danger = new Color('#ff3b3b'), mix = new Color()

  return {
    root,
    // Seen from the bedroom, through the doorway, the beam rises out of sight.
    set beam(on) { shaft.visible = on && beamMaterial.opacity > 0.01 },
    // urgent: 0 calm, 1 about to shut, when it glows red. open: 0 shut.
    update(time, urgent, near, open = 1) {
      const pulse = 0.85 + 0.15 * Math.sin(time * (3 + 9 * urgent))
      mix.copy(color).lerp(danger, urgent)
      glowMaterial.color.copy(mix).multiplyScalar((0.3 + 0.7 * open) * pulse)
      beamMaterial.color.copy(mix)
      beamMaterial.opacity = (0.15 + 0.5 * open * pulse) * Math.min(1, Math.max(0, (near - 5) / 6))
      shaft.visible = beamMaterial.opacity > 0.01
      light.color.copy(mix)
      light.intensity = 20 * open * pulse
    },
  }
}

const coinGeometry = new CylinderGeometry(0.09, 0.09, 0.025, 14)
const coinMaterial = new MeshLambertMaterial({ color: '#ffcc33', emissive: '#7a5200' })

// A small stack of coins; bigger piles stand taller.
export function createCoins(value) {
  const pile = new Group()
  pile.name = 'coins'
  const count = Math.max(1, Math.min(8, Math.round(value / 3)))
  for (let i = 0; i < count; i++) {
    const coin = new Mesh(coinGeometry, coinMaterial)
    coin.position.set((i % 3 - 1) * 0.05, 0.02 + i * 0.026, ((i * 7) % 3 - 1) * 0.04)
    coin.rotation.y = i
    pile.add(coin)
  }
  pile.add(blobShadow(0.16))
  return pile
}

const runnerBody = new CapsuleGeometry(1, 1, 6, 12)
const bruteBody = new BoxGeometry(1, 1, 1)
const eyeGeometry = new SphereGeometry(1, 10, 8)
const hornGeometry = new ConeGeometry(1, 1, 10)
const eyeMaterial = new MeshBasicMaterial({ color: '#fff7c2' })
for (const geometry of [runnerBody, bruteBody, eyeGeometry, hornGeometry, coinGeometry]) shared.add(geometry)
sharedMaterials.add(eyeMaterial).add(coinMaterial)

// A monster as plain shapes: a red capsule for the fast one, a broad green
// block for the tough one, with glowing eyes on the side that faces you.
export function createMonsterBody(scene) {
  return type => {
    const spec = monsters.types[type]
    const { radius: r, height: h } = spec
    const root = new Group()
    root.name = 'monster'
    const material = new MeshLambertMaterial({ color: spec.color, emissive: '#ffffff', emissiveIntensity: 0 })
    let body
    if (type === 'runner') {
      body = new Mesh(runnerBody, material)
      // The unit capsule is 3 tall: a length of 1 between two caps of radius 1.
      body.scale.set(r * 0.85, h / 3, r * 0.85)
      body.position.y = h / 2
      body.rotation.x = 0.25
    } else {
      body = new Mesh(bruteBody, material)
      body.scale.set(r * 1.8, h * 0.8, r * 1.3)
      body.position.y = h * 0.4
      const head = new Mesh(bruteBody, material)
      head.scale.set(r * 0.9, h * 0.25, r * 0.9)
      head.position.set(0, h * 0.86, r * 0.15)
      root.add(head)
      for (const side of [-1, 1]) {
        const horn = new Mesh(hornGeometry, material)
        horn.scale.set(0.08, 0.3, 0.08)
        horn.position.set(side * r * 0.38, h * 1.02, r * 0.1)
        horn.rotation.z = -side * 0.4
        root.add(horn)
      }
    }
    root.add(body)
    const eyeHeight = type === 'runner' ? h * 0.78 : h * 0.88
    const eyeForward = type === 'runner' ? r * 0.85 : r * 0.6
    for (const side of [-1, 1]) {
      const eye = new Mesh(eyeGeometry, eyeMaterial)
      eye.scale.setScalar(type === 'runner' ? 0.06 : 0.07)
      eye.position.set(side * r * 0.32, eyeHeight, eyeForward)
      root.add(eye)
    }
    root.add(blobShadow(r * 1.1))
    scene.add(root)
    let bob = Math.random() * 10
    return {
      sync(m) {
        root.position.set(m.x, 0, m.z)
        root.rotation.y = m.facing
        // White flash and a squash when hit.
        const k = m.flash / combat.flash
        material.emissiveIntensity = Math.min(1, k) * 0.9
        bob += 0.16
        const squash = 1 - 0.18 * Math.min(1, k)
        root.scale.set(1 / Math.sqrt(squash), squash + 0.03 * Math.sin(bob), 1 / Math.sqrt(squash))
      },
      remove() {
        root.removeFromParent()
        material.dispose()
      },
    }
  }
}

