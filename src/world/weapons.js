import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, Line,
  LineBasicMaterial, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, PointLight,
} from 'three'
import { createFirearmModel } from '../firearms/models.js'
import { thumbnail } from '../firearms/thumbnails.js'
import { gunSpec } from './guns.js'

// The hotbar's pictures: the keyboard drawn here, the guns rendered from
// their armory models.
const keyboardArt = `
    <rect x="8" y="22" width="84" height="26" rx="4" fill="#1d1f24"/>
    <g fill="#39ff7a">${Array.from({ length: 30 }, (_, i) =>
      `<rect x="${13 + (i % 10) * 8}" y="${26 + Math.floor(i / 10) * 7}" width="6" height="5" rx="1"/>`).join('')}</g>`

export function gunPicture(id) {
  if (id === 'keyboard') return `<svg viewBox="0 0 100 70" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${keyboardArt}</svg>`
  const src = thumbnail(id)
  return src ? `<img alt="" src="${src}">` : ''
}

// Where the hand holds each armory model, in its art coordinates (mm,
// barrel along +X): the middle of the pistol grip, or the stock's wrist.
function handHold(spec) {
  if (spec.id === 'vale') return [-15, -67]
  if (spec.id === 'rook') return [-15, -75]
  if (['kestrel', 'swift', 'osprey'].includes(spec.id)) return [-15, -90]
  return [-55, -55]
}

// An armory gun, unchanged, turned so the barrel runs along -Z with the
// hand's hold at the origin. muzzle marks the barrel's end.
export function createGunModel(id) {
  const spec = gunSpec(id)
  const gun = new Group()
  gun.name = id
  const model = createFirearmModel(spec)
  const [x, y] = handHold(spec)
  model.rotation.y = Math.PI / 2
  model.position.set(0, -y * 0.001, x * 0.001)
  gun.add(model)
  const muzzle = new Object3D()
  muzzle.position.set(0, -y * 0.001, (x - spec.muzzle) * 0.001)
  gun.add(muzzle)
  // A bright star at the muzzle for a frame or two after each shot.
  const flash = new Group()
  const flashMaterial = new MeshBasicMaterial({ color: '#ffd36b', transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false })
  for (const turn of [0, Math.PI / 2]) {
    const plane = new Mesh(new PlaneGeometry(0.12, 0.12), flashMaterial)
    plane.rotation.z = turn
    plane.rotation.y = Math.PI / 4
    flash.add(plane)
  }
  const cap = new Mesh(new PlaneGeometry(0.1, 0.1), flashMaterial)
  cap.rotation.x = Math.PI / 2
  flash.add(cap)
  flash.visible = false
  muzzle.add(flash)
  return { model: gun, muzzle, flash }
}

// Bright lines from the muzzle to where each pellet landed, a flash of
// light at the muzzle, both gone in a few hundredths of a second.
export function createShotEffects(scene) {
  const tracers = []
  const material = new LineBasicMaterial({ color: '#fff1b0', transparent: true, fog: false })
  const light = new PointLight('#ffcc66', 0, 7, 1.5)
  scene.add(light)
  let lightTime = 0
  return {
    tracer(from, to) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(new Float32Array([from.x, from.y, from.z, to.x, to.y, to.z]), 3))
      const line = new Line(geometry, material.clone())
      scene.add(line)
      tracers.push({ line, time: 0.07 })
    },
    flash(at) {
      light.position.copy(at)
      light.intensity = 25
      lightTime = 0.05
    },
    update(dt) {
      for (const tracer of [...tracers]) {
        tracer.time -= dt
        tracer.line.material.opacity = Math.max(0, tracer.time / 0.07)
        if (tracer.time <= 0) {
          tracer.line.removeFromParent()
          tracer.line.geometry.dispose()
          tracer.line.material.dispose()
          tracers.splice(tracers.indexOf(tracer), 1)
        }
      }
      if (lightTime > 0 && (lightTime -= dt) <= 0) light.intensity = 0
    },
  }
}
