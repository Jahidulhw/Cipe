import { trophies } from '../config.js'
import { gunSpec } from './guns.js'
import { gunPicture } from './weapons.js'

// The run's overlay: the door timer and arrow, health and stamina, the
// shelf count, prompts, messages, the hurt flash and the fade to black.
export function createHud(root = document.body) {
  const hud = document.createElement('div')
  hud.id = 'run'
  hud.innerHTML = `
    <div class="run-info"><span class="run-door-number"></span><span class="run-shelf"></span><span class="run-bank"></span><span class="run-purse"></span><span class="run-carry">Carrying a figure</span></div>
    <div class="run-weapons"></div>
    <div class="run-ammo"><b></b><span></span><i></i></div>
    <div class="run-marker"></div>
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
    bank: $('.run-bank'), purse: $('.run-purse'), weapons: $('.run-weapons'),
    ammo: $('.run-ammo'), ammoCount: $('.run-ammo b'), ammoName: $('.run-ammo span'), ammoReload: $('.run-ammo i'),
    marker: $('.run-marker'),
  }
  let marker = 0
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
    // Coins in the bank, and carried on this trip (null at home).
    coins(bank, carried) {
      set('bank', bank, v => { parts.bank.textContent = `● ${v}` })
      set('purse', carried, v => {
        parts.purse.textContent = `+${v ?? 0} carried`
        parts.purse.classList.toggle('shown', v !== null)
      })
    },
    // The weapon slots: ids, with the selected index.
    weapons(ids, selected) {
      set('weapons', ids.join() + '/' + selected, () => {
        parts.weapons.replaceChildren(...ids.map((id, i) => {
          const slot = document.createElement('div')
          slot.className = 'run-slot' + (i === selected ? ' selected' : '')
          const key = document.createElement('kbd')
          key.textContent = i + 1
          const picture = document.createElement('div')
          picture.className = 'run-picture'
          picture.innerHTML = gunPicture(id)
          slot.append(key, picture)
          return slot
        }))
      })
    },
    // name, rounds in the magazine and in reserve (null for the keyboard), reload 0-1.
    ammo(id, loaded, reserve, reload) {
      set('ammoName', id, v => { parts.ammoName.textContent = v === 'keyboard' ? 'Keyboard' : gunSpec(v).name })
      set('ammoCount', `${loaded}/${reserve}`, () => {
        parts.ammoCount.textContent = loaded === null ? '∞' : `${loaded} / ${reserve}`
        parts.ammo.classList.toggle('low', loaded === 0)
      })
      parts.ammoReload.style.width = `${(reload * 100).toFixed(0)}%`
    },
    // A cross around the reticle when a shot lands, red for a kill.
    hit(kill) {
      marker = 0.2
      parts.marker.classList.toggle('kill', kill)
      parts.marker.style.opacity = 1
    },
    fade(value) { set('fade', Math.round(value * 100), v => { parts.fade.style.opacity = v / 100 }) },
    update(dt) {
      if (marker > 0) {
        marker = Math.max(0, marker - dt)
        parts.marker.style.opacity = (marker / 0.2).toFixed(2)
      }
      if (messageTime > 0 && (messageTime -= dt) <= 0) parts.message.classList.remove('shown')
      if (hurt > 0) {
        hurt = Math.max(0, hurt - dt * 2.5)
        parts.hurt.style.opacity = hurt.toFixed(2)
      }
    },
  }
}
