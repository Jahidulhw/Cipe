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

// Her subtitles, how to skip, and the arrow.
export function createGuideHud({ skip }, root = document.body) {
  const hud = document.createElement('div')
  hud.id = 'guide'
  hud.innerHTML = `
    <div class="guide-line" role="status"><b></b><span></span></div>
    <div class="guide-skip"><kbd>${skip.label}</kbd><span>Hold to skip the tour</span><i></i></div>
    <div class="guide-arrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 12h-5v10H9V12H4Z" fill="currentColor"/></svg><b></b></div>`
  root.append(hud)
  const $ = selector => hud.querySelector(selector)
  const line = $('.guide-line'), name = $('.guide-line b'), words = $('.guide-line span')
  const hint = $('.guide-skip'), hold = $('.guide-skip i'), arrow = $('.guide-arrow'), who = $('.guide-arrow b'), point = $('.guide-arrow svg')
  const state = {}
  // Only touch the page when something changed.
  function set(key, value, apply) {
    if (state[key] === value) return
    state[key] = value
    apply(value)
  }
  return {
    show(on) { set('on', on, v => hud.classList.toggle('on', v)) },
    // How long he has held the key, from 0 to 1, or null once it can't be skipped.
    skipping(share) {
      set('hint', share !== null, v => hint.classList.toggle('shown', v))
      if (share !== null) set('hold', Math.round(share * 50), v => { hold.style.width = `${v * 2}%` })
    },
    say(speaker, caption) {
      set('shown', Boolean(caption), v => line.classList.toggle('shown', v))
      if (!caption) return
      set('name', speaker, v => { name.textContent = v })
      set('words', caption.says, v => { words.textContent = v })
      set('sound', caption.sound, v => line.classList.toggle('sound', v))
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
