import { BufferAttribute, BufferGeometry, Line, LineBasicMaterial, PointLight } from 'three'
import { thumbnail } from '../firearms/thumbnails.js'

// The hotbar's pictures: a fist drawn here, the guns rendered from their
// armory models.
const fistArt = `
    <g fill="#d9a77f" stroke="#7a5238" stroke-width="2" stroke-linejoin="round">
      <rect x="30" y="20" width="40" height="34" rx="9"/>
      <path d="M30 30h-6a6 6 0 0 0 0 12h6"/>
      <path d="M38 20v14M48 20v14M58 20v14" fill="none"/>
      <path d="M30 44h22a6 6 0 0 0 0-10H38" fill="#e7b893"/>
    </g>
    <rect x="34" y="54" width="32" height="10" rx="3" fill="#252631"/>`

export function gunPicture(id) {
  if (id === 'fist') return `<svg viewBox="0 0 100 70" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${fistArt}</svg>`
  const src = thumbnail(id)
  return src ? `<img alt="" src="${src}">` : ''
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
