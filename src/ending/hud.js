import { arrowTo } from '../guide/hud.js'
import { guide } from '../guide/settings.js'

const cards = [
  ['Cipe’s Room', 'A game by Jahidulhw'],
  ['Cipe  ·  Pip  ·  The Wind-Up Clown', 'Aero Bay'],
  ['Character base', 'MakeHuman Community'],
  ['Bay music', 'OpenAI Sound'],
  ['Built with', 'Three.js'],
  ['The End', 'For Pip'],
]
const cardTime = 3.2

// Mounted on entry, never during the preview or while compiling the world.
export function createVisitHud() {
  const root = document.createElement('div')
  root.className = 'final-visit'
  root.innerHTML = `
    <div class="visit-credit"><div></div><div></div></div>
    <div class="guide-line" role="status"><b></b><span></span></div>
    <div class="guide-arrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15 12 7 20 15" fill="none" stroke="currentColor" stroke-width="2"/></svg><span></span></div>`
  const line = root.querySelector('.guide-line'), words = line.querySelector('span')
  const arrow = root.querySelector('.guide-arrow'), title = arrow.querySelector('span')
  line.querySelector('b').textContent = guide.name
  const credit = root.querySelector('.visit-credit')
  let current = -1
  document.body.append(root)
  return {
    update(view, goal, caption) {
      line.classList.toggle('shown', Boolean(caption))
      if (caption && words.textContent !== caption.says) words.textContent = caption.says
      const p = goal && arrowTo(view, goal, innerWidth, innerHeight)
      arrow.classList.toggle('shown', Boolean(p))
      if (!p) return
      if (title.textContent !== goal.name) title.textContent = goal.name
      arrow.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%, -50%)`
      arrow.firstElementChild.style.transform = `rotate(${p.angle}rad)`
    },
    credits(time) {
      const index = Math.floor(time / cardTime)
      if (index >= cards.length) {
        credit.hidden = true
        return true
      }
      if (current !== index) {
        const [title, sub] = cards[index]
        credit.firstElementChild.textContent = title
        credit.lastElementChild.textContent = sub
        current = index
      }
      const local = time % cardTime
      credit.style.opacity = Math.min(1, local / 0.8, (cardTime - local) / 0.8)
      return false
    },
    dispose() { root.remove() },
  }
}
