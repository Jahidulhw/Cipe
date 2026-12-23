import { trophies } from '../config.js'

// The run's overlay: the door timer and arrow, health and stamina, the
// shelf count, prompts, messages, the hurt flash and the fade to black.
export function createHud(root = document.body) {
  const hud = document.createElement('div')
  hud.id = 'run'
  hud.innerHTML = `
    <div class="run-info"><span class="run-door-number"></span><span class="run-shelf"></span><span class="run-carry">Carrying a figure</span></div>
    <div class="run-home"><div class="run-arrow"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 2 21 20 12 15 3 20Z" fill="currentColor"/></svg></div><div class="run-clock"></div><div class="run-distance"></div></div>
    <div class="run-bars"><div class="run-bar run-health"><i></i></div><div class="run-bar run-stamina"><i></i></div></div>
    <div class="run-prompt"><kbd>E</kbd><span></span><div class="run-hold"><i></i></div></div>
    <div class="run-message"></div>
    <div class="run-hurt"></div>
    <div class="run-fade"></div>`
  root.append(hud)
  const $ = selector => hud.querySelector(selector)
  const parts = {
    number: $('.run-door-number'), shelf: $('.run-shelf'), carry: $('.run-carry'),
    home: $('.run-home'), arrow: $('.run-arrow'), clock: $('.run-clock'), distance: $('.run-distance'),
    health: $('.run-health i'), stamina: $('.run-stamina i'),
    prompt: $('.run-prompt'), promptText: $('.run-prompt span'), hold: $('.run-hold i'),
    message: $('.run-message'), hurt: $('.run-hurt'), fade: $('.run-fade'),
  }
  let messageTime = 0
  let hurt = 0
  const state = {}
  // Only touch the page when something changed.
  function set(key, value, apply) {
    if (state[key] === value) return
    state[key] = value
    apply(value)
  }

  return {
    world(on) { document.body.classList.toggle('in-world', on) },
    shelf(count) { set('shelf', count, n => { parts.shelf.textContent = `Shelf ${n}/${trophies.total}` }) },
    door(n) { set('number', n, v => { parts.number.textContent = `Door ${v}` }) },
    carrying(on) { set('carry', on, v => parts.carry.classList.toggle('shown', v)) },
    // seconds left on the door, or null before the monsters; angle of the
    // door from straight ahead on screen, radians clockwise; metres to it.
    homeward(seconds, angle, metres) {
      set('homeShown', seconds !== null, v => parts.home.classList.toggle('shown', v))
      if (seconds === null) return
      const whole = Math.ceil(seconds)
      set('clock', whole, v => {
        parts.clock.textContent = `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`
        parts.home.classList.toggle('urgent', v <= 15)
      })
      parts.arrow.style.transform = `rotate(${angle.toFixed(3)}rad)`
      set('distance', Math.round(metres), v => { parts.distance.textContent = `${v} m` })
    },
    bars(health, stamina) {
      set('health', Math.round(health * 200), () => { parts.health.style.width = `${(health * 100).toFixed(1)}%` })
      set('stamina', Math.round(stamina * 200), () => { parts.stamina.style.width = `${(stamina * 100).toFixed(1)}%` })
    },
    // text with E shown before it, and hold progress from 0 to 1 or null.
    prompt(text, hold = null) {
      set('prompt', text, v => {
        parts.promptText.textContent = v
        parts.prompt.classList.toggle('shown', Boolean(v))
      })
      set('holding', hold !== null, v => parts.prompt.classList.toggle('holding', v))
      if (hold !== null) parts.hold.style.width = `${(hold * 100).toFixed(1)}%`
    },
    say(text, seconds = 3) {
      parts.message.textContent = text
      parts.message.classList.toggle('shown', Boolean(text))
      messageTime = seconds
    },
    hurt() { hurt = 1 },
    fade(value) { set('fade', Math.round(value * 100), v => { parts.fade.style.opacity = v / 100 }) },
    update(dt) {
      if (messageTime > 0 && (messageTime -= dt) <= 0) parts.message.classList.remove('shown')
      if (hurt > 0) {
        hurt = Math.max(0, hurt - dt * 2.5)
        parts.hurt.style.opacity = hurt.toFixed(2)
      }
    },
  }
}
