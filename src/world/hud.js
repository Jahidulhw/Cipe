import { coins, combat, monsters, stamina as staminaSpec, trophies } from '../config.js'
import { gunSpec } from './guns.js'
import { gunPicture } from './weapons.js'

// The run's overlay: wave progress and arrow, health and stamina, the
// shelf count, prompts, messages, the hurt flash and the fade to black.
export function createHud(root = document.body) {
  const hud = document.createElement('div')
  hud.id = 'run'
  hud.innerHTML = `
    <div class="run-info"><span class="run-door-number"></span><span class="run-shelf"></span><span class="run-bank"></span><span class="run-carry">Carrying a figure</span></div>
    <div class="run-weapons"><div class="weapon-list"></div></div>
    <div class="run-reward" role="status"></div>
    <div class="run-ammo"><b></b><span></span><i></i></div>
    <div class="run-marker"></div>
    <div class="run-wave">
      <div class="wave-heading">
        <svg width="15" height="17" viewBox="0 0 16 18" aria-label="Door locked"><rect x="2" y="7" width="12" height="10" rx="2" fill="currentColor"/><path d="M4 8V5a4 4 0 1 1 8 0v3" stroke="currentColor" stroke-width="2" fill="none"/><path d="M8 11v3" stroke="#321a25" stroke-width="2"/></svg>
        <strong></strong><span></span>
      </div>
      <div class="run-bar run-boss"><i></i></div>
    </div>
    <div class="run-home">
      <svg class="home-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      </svg>
      <strong></strong><span class="run-distance"></span>
      <svg class="run-arrow" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2 22 21 12 16 2 21Z" fill="currentColor"/>
      </svg>
    </div>
    <div class="run-bars">
      <div class="vital health">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 22 2.6 12.8C-3 6.4 5.8-1.5 12 5.3 18.2-1.5 27 6.4 21.4 12.8Z"/><path d="M3.6 11.6h4.7l2-3.9 3 8.2 2.1-4.3h5" stroke="#431923" stroke-width="1.7" stroke-linejoin="round" fill="none"/></svg>
        <div class="run-bar run-health" role="meter" aria-label="Health" aria-valuemax="${combat.health}"><em></em><i></i></div>
        <b></b>
      </div>
      <div class="vital stamina">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 1h7l-6.8 9.1h6.4L6.4 24 10 14H4Z"/></svg>
        <div class="run-bar run-stamina" role="meter" aria-label="Stamina" aria-valuemax="${staminaSpec.max}"><i></i></div>
        <b></b>
      </div>
    </div>
    <div class="run-prompt"><kbd>E</kbd><span></span><div class="run-hold"><i></i></div></div>
    <div class="run-message"></div>
    <div class="run-hurt"></div>
    <div class="run-fade"></div>`
  root.append(hud)
  const $ = selector => hud.querySelector(selector)
  const parts = {
    number: $('.run-door-number'), shelf: $('.run-shelf'), carry: $('.run-carry'),
    home: $('.run-home'), homeLabel: $('.run-home strong'), arrow: $('.run-arrow'), distance: $('.run-distance'),
    wave: $('.run-wave'), title: $('.wave-heading strong'), progress: $('.wave-heading span'), boss: $('.run-boss i'),
    bars: $('.run-bars'), health: $('.run-health'), stamina: $('.run-stamina'),
    hp: $('.health b'), energy: $('.stamina b'),
    prompt: $('.run-prompt'), key: $('.run-prompt kbd'), promptText: $('.run-prompt span'), hold: $('.run-hold i'),
    message: $('.run-message'), hurt: $('.run-hurt'), fade: $('.run-fade'),
    bank: $('.run-bank'), weapons: $('.weapon-list'),
    ammo: $('.run-ammo'), ammoCount: $('.run-ammo b'), ammoName: $('.run-ammo span'), ammoReload: $('.run-ammo i'),
    marker: $('.run-marker'), reward: $('.run-reward'),
  }
  const flower = document.createElement('img')
  flower.className = 'flower-slot'
  flower.alt = 'Pip’s flower'
  flower.src = new URL('./flower.svg', import.meta.url).href
  const hotbar = root.querySelector('#hotbar')
  const weapons = $('.run-weapons')
  hotbar.append(flower)
  flower.hidden = true
  let marker = 0
  let messageTime = 0
  let rewardTime = 0
  let rewardTotal = 0
  let rewardSource = ''
  let hurt = 0
  const state = {}
  // Only touch the page when something changed.
  function set(key, value, apply) {
    if (state[key] === value) return
    state[key] = value
    apply(value)
  }

  return {
    // The browser takes a moment the first time it draws a new kind of glow.
    // Have it draw the ones that come later once now, too faint to see.
    warm() {
      const show = on => {
        hud.classList.toggle('warming', on)
        parts.wave.classList.toggle('boss', on)
        parts.wave.classList.toggle('warning', on)
      }
      show(true)
      setTimeout(show, 300, false)
    },
    flower(on, level) {
      flower.hidden = !on
      if (on) set('flowerGlow', Math.round(level * 20), v => flower.style.setProperty('--glow', v / 20))
    },
    world(on) {
      ;(on ? weapons : hotbar).append(flower)
      document.body.classList.toggle('in-world', on)
      rewardTime = 0
      parts.reward.classList.remove('shown')
    },
    shelf(count) { set('shelf', count, n => { parts.shelf.textContent = `Shelf ${n}/${trophies.total}` }) },
    door(n) { set('number', n, v => { parts.number.textContent = v && `Door ${v}` }) },
    // Nothing on the screen but the room, for a while.
    bare(on) { set('bare', on, v => document.body.classList.toggle('bare', v)) },
    carrying(on) { set('carry', on, v => parts.carry.classList.toggle('shown', v)) },
    // types is who can come here.
    encounter(run, list, types = monsters.types) {
      set('locked', run.locked, v => parts.wave.classList.toggle('shown', v))
      if (!run.locked) return
      const boss = run.phase === 'boss' && list.find(m => m.type === 'boss')
      set('boss', Boolean(boss), v => parts.wave.classList.toggle('boss', v))
      const waiting = run.phase === 'quiet' || run.phase === 'break'
      const title = run.final ? boss ? boss.spec.name : 'Final boss' : `Wave ${run.wave} / ${run.waveCount}`
      const left = run.pending + list.length + (run.inside ?? 0)
      const status = waiting ? `Starts in ${Math.ceil(run.countdown)}s`
        : boss ? boss.down ? 'Finish him' : boss.winding ? boss.spec.tell ?? 'Slam · Dodge' : `${Math.ceil(boss.health)} / ${Math.ceil(boss.maxHealth)}`
        : run.final ? types.boss.name : run.hold && !left ? 'Listen…' : `${left} left`
      const objective = run.objective
      set('title', objective?.title ?? title, v => { parts.title.textContent = v })
      set('status', objective?.status ?? status, v => { parts.progress.textContent = v })
      set('warning', Boolean(boss?.winding), v => parts.wave.classList.toggle('warning', v))
      if (boss) set('bossHp', Math.max(0, boss.health) / boss.maxHealth, v => { parts.boss.style.width = `${v*100}%` })
    },
    homeward(marker) {
      set('homeShown', !!marker, v => parts.home.classList.toggle('shown', v))
      if (!marker) return
      const { x, y, angle, label, metres } = marker
      parts.home.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`
      set('edge', angle !== null, v => parts.home.classList.toggle('edge', v))
      if (angle !== null) parts.arrow.style.transform = `rotate(${angle}rad)`
      set('homeLabel', label, v => { parts.homeLabel.textContent = v })
      set('distance', metres, v => { parts.distance.textContent = `${v} m` })
    },
    bars(health, stamina) {
      set('health', Math.round(health * combat.health), v => {
        parts.hp.textContent = v
        parts.health.setAttribute('aria-valuenow', v)
        parts.health.style.setProperty('--fill', `${health*100}%`)
        parts.bars.classList.toggle('critical', health <= combat.lowHealth)
      })
      set('stamina', Math.round(stamina * staminaSpec.max), v => {
        parts.energy.textContent = v
        parts.stamina.setAttribute('aria-valuenow', v)
        parts.stamina.style.setProperty('--fill', `${stamina*100}%`)
      })
    },
    // text with its key shown before it, if there is one, and hold progress
    // from 0 to 1 or null. low keeps it clear of a face in the middle.
    prompt(text, hold = null, key = 'E', low = false) {
      set('low', low, v => parts.prompt.classList.toggle('low', v))
      set('key', key, v => {
        parts.key.textContent = v
        parts.key.style.display = v ? '' : 'none'
      })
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
    coins(balance) {
      set('bank', balance, v => { parts.bank.textContent = `${v} coins` })
    },
    reward(amount, source) {
      rewardTotal = rewardTime > 0 && source === rewardSource ? rewardTotal + amount : amount
      rewardTime = coins.rewardSeconds
      rewardSource = source
      parts.reward.textContent = `+${rewardTotal} · ${source}`
      parts.reward.classList.add('shown')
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
    // name, rounds in the magazine and in reserve (null for fists), reload 0-1.
    ammo(id, loaded, reserve, reload) {
      set('emptyHands', id === null, empty => { parts.ammo.hidden = empty })
      if (id === null) return
      set('ammoName', id, v => { parts.ammoName.textContent = v === 'fist' ? 'Fists' : gunSpec(v).name })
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
      if (rewardTime > 0 && (rewardTime -= dt) <= 0) parts.reward.classList.remove('shown')
      if (hurt > 0) {
        hurt = Math.max(0, hurt - dt * 2.5)
        parts.hurt.style.opacity = hurt.toFixed(2)
      }
    },
  }
}
