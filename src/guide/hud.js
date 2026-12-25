import { MathUtils, Vector3 } from 'three'

const anchor = new Vector3()

// Where to put the arrow when she is out of view: on a ring around the
// middle of the screen, at the bottom when she is behind him. Null in view.
export function arrowTo(view, p, width, height) {
  anchor.copy(p).applyMatrix4(view.matrixWorldInverse)
  const depth = -anchor.z
  const up = Math.tan(MathUtils.degToRad(view.fov / 2)) * depth, across = up * view.aspect
  const beside = Math.abs(anchor.x) > across * 0.96
  if (depth > 0.1 && !beside && Math.abs(anchor.y) < up * 0.96) return null
  // Only just above or below what he sees, or round to the side of him.
  const angle = depth > 0.1 && !beside ? Math.atan2(anchor.x / across, anchor.y / up) : Math.atan2(anchor.x, depth)
  return { angle, x: width / 2 + Math.sin(angle) * width * 0.4, y: height / 2 - Math.cos(angle) * height * 0.27 }
}

// Where a point in view is on the screen.
export function spotOf(view, p, width, height) {
  anchor.copy(p).project(view)
  return { x: (anchor.x + 1) / 2 * width, y: Math.max(24, (1 - anchor.y) / 2 * height) }
}

// Her subtitles, the arrow, and a marker over her head.
export function createGuideHud(root = document.body) {
  const hud = document.createElement('div')
  hud.id = 'guide'
  hud.innerHTML = `
    <div class="guide-line" role="status"><b></b><span></span></div>
    <div class="guide-arrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 12h-5v10H9V12H4Z" fill="currentColor"/></svg><b></b></div>
    <div class="guide-mark" aria-hidden="true"></div>`
  root.append(hud)
  const $ = selector => hud.querySelector(selector)
  const line = $('.guide-line'), name = $('.guide-line b'), words = $('.guide-line span')
  const arrow = $('.guide-arrow'), who = $('.guide-arrow b'), point = $('.guide-arrow svg')
  const mark = $('.guide-mark')
  const state = {}
  // Only touch the page when something changed.
  function set(key, value, apply) {
    if (state[key] === value) return
    state[key] = value
    apply(value)
  }
  return {
    show(on) { set('on', on, v => hud.classList.toggle('on', v)) },
    say(speaker, caption) {
      set('shown', Boolean(caption), v => line.classList.toggle('shown', v))
      if (!caption) return
      set('name', speaker, v => { name.textContent = v })
      set('words', caption.says, v => { words.textContent = v })
      set('sound', caption.sound, v => line.classList.toggle('sound', v))
    },
    mark(at) {
      set('marked', Boolean(at), v => mark.classList.toggle('shown', v))
      if (at) mark.style.transform = `translate3d(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px,0) translate(-50%,-50%)`
    },
    point(speaker, at) {
      set('away', Boolean(at), v => arrow.classList.toggle('shown', v))
      if (!at) return
      set('who', speaker, v => { who.textContent = v })
      arrow.style.transform = `translate3d(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px,0) translate(-50%,-50%)`
      point.style.transform = `rotate(${at.angle.toFixed(3)}rad)`
    },
  }
}
