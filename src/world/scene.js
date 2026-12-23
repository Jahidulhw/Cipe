import {
  BoxGeometry, CapsuleGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry,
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
  scene.background = new Color(world.sky)
  scene.fog = new Fog(world.sky, ...world.fog)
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

  let time = 0
  return {
    scene, door, figure,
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
    update(dt, open, near = Infinity) {
      time += dt
      figure.rotation.y += dt * 1.2
      figure.position.y = 0.25 + Math.sin(time * 2.4) * 0.08
      door.update(time, open, near)
    },
    dispose() {
      scene.traverse(node => {
        if (node.geometry && !shared.has(node.geometry)) node.geometry.dispose()
        if (node.material && node.material !== shadowMaterial && node.material !== eyeMaterial) node.material.dispose()
      })
      scene.clear()
    },
  }
}

// Geometry shared by every world stays loaded when one is unloaded.
const shared = new Set([unitBox, shadowGeometry])

// The way home: a dark frame around a glowing purple panel, with a tall
// beam above it that shows over the cover from anywhere in the world.
function createWorldDoor({ x, z, yaw }) {
  const { width, height, glow, beam } = world.door
  const root = new Group()
  root.name = 'worldDoor'
  root.position.set(x, 0, z)
  root.rotation.y = yaw
  const frame = new MeshLambertMaterial({ color: '#2c2238' })
  const post = new BoxGeometry(0.16, height + 0.16, 0.24)
  for (const side of [-1, 1]) {
    const mesh = new Mesh(post, frame)
    mesh.position.set(side * (width / 2 + 0.08), (height + 0.16) / 2, 0)
    root.add(mesh)
  }
  const lintel = new Mesh(new BoxGeometry(width + 0.32, 0.16, 0.24), frame)
  lintel.position.y = height + 0.08
  root.add(lintel)
  const panelMaterial = new MeshBasicMaterial({ color: glow, side: DoubleSide, fog: false })
  const panel = new Mesh(new PlaneGeometry(width, height), panelMaterial)
  panel.position.y = height / 2
  root.add(panel)
  // Two dark leaves slide in from the sides as the door closes.
  const leafMaterial = new MeshLambertMaterial({ color: '#1b1522', side: DoubleSide })
  const leaves = [-1, 1].map(side => {
    const leaf = new Mesh(new PlaneGeometry(width / 2, height), leafMaterial)
    leaf.position.set(side * width * 0.75, height / 2, 0.01)
    leaf.userData.side = side
    root.add(leaf)
    return leaf
  })
  const beamMaterial = new MeshBasicMaterial({
    color: glow, transparent: true, opacity: 0.6, depthWrite: false, fog: false, side: DoubleSide,
  })
  const shaft = new Mesh(new CylinderGeometry(0.35, 0.6, beam, 16, 1, true), beamMaterial)
  shaft.position.y = height + beam / 2
  root.add(shaft)
  const light = new PointLight(glow, 30, 14, 1.6)
  light.position.set(0, height * 0.6, 0)
  root.add(light)
  const color = new Color(glow)

  return {
    root,
    // open: 1 fully open, 0 shut.
    update(time, open, near) {
      const pulse = 0.85 + 0.15 * Math.sin(time * 3)
      panelMaterial.color.copy(color).multiplyScalar(0.25 + 0.75 * open * pulse)
      beamMaterial.opacity = (0.15 + 0.5 * open * pulse) * Math.min(1, Math.max(0, (near - 5) / 6))
      shaft.visible = beamMaterial.opacity > 0.01
      light.intensity = 30 * open * pulse
      for (const leaf of leaves) leaf.position.x = leaf.userData.side * width * (0.25 + 0.5 * open)
      leaves[0].visible = leaves[1].visible = open < 0.999
    },
  }
}

const runnerBody = new CapsuleGeometry(1, 1, 6, 12)
const bruteBody = new BoxGeometry(1, 1, 1)
const eyeGeometry = new SphereGeometry(1, 10, 8)
const hornGeometry = new ConeGeometry(1, 1, 10)
const eyeMaterial = new MeshBasicMaterial({ color: '#fff7c2' })
for (const geometry of [runnerBody, bruteBody, eyeGeometry, hornGeometry]) shared.add(geometry)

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

