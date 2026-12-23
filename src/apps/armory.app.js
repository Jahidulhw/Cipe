import { gunHandling } from '../config.js'
import { catalog } from '../firearms/catalog.js'
import { createFirearmModel } from '../firearms/models.js'
import { gunIds, gunSpec } from '../world/guns.js'
import { carryLimit, save as gameSave } from '../world/save.js'
import { inspection } from './inspection.js'
import './armory.css'

const icon =
  'data:image/svg+xml,' +
  encodeURIComponent(`<svg width="80" height="80" xmlns="http://www.w3.org/2000/svg">
  <rect width="76" height="76" x="2" y="2" rx="17" fill="#202326"/>
  <g stroke="#ffab52" stroke-width="5" fill="none"><circle cx="40" cy="40" r="22"/>
  <path d="M40 8v20m0 24v20M8 40h20m24 0h20"/></g><circle cx="40" cy="40" r="5" fill="#fff"/></svg>`)

// The gun shop. Coins banked from the worlds buy guns for good and their
// ammo. Equipped guns go on the hotbar beyond the door, after the keyboard.
export function mountArmory(root, save = gameSave) {
  const specs = catalog.filter(spec => gunIds.includes(spec.id)).map(spec => gunSpec(spec.id))
  root.classList.add('armory')
  root.innerHTML = `
    <aside><div class="locker-cap">Coins <b class="armory-balance"></b></div><nav aria-label="Firearms"></nav></aside>
    <div class="armory-main">
      <div class="studio">
        <div class="stamp"><small></small><h2></h2></div>
        <button class="restore" title="Reset view" aria-label="Reset view">⟲</button>
        <canvas aria-label="3D inspection. Drag to rotate, scroll to zoom."></canvas>
        <div class="caption"><span></span><span>Drag to rotate &nbsp; / &nbsp; Scroll to zoom</span></div>
      </div>
      <div class="readout"></div>
      <div class="loadout">
        <span role="status"></span>
        <button class="supply"></button>
        <button class="toggle"></button>
        <button class="equip buy"></button>
      </div>
    </div>`
  const find = selector => root.querySelector(selector)
  const viewer = inspection(find('canvas'), { model: createFirearmModel })
  const buy = find('.buy'), toggle = find('.toggle'), supply = find('.supply')
  const status = find('[role=status]')
  let selected = specs[0]
  let note = ''
  const rows = specs.map(spec => {
    const row = document.createElement('button')
    row.innerHTML = '<img alt=""><span></span><i></i>'
    row.children[0].src = viewer.select(spec, true)
    row.onclick = () => {
      selected = spec
      note = ''
      show()
    }
    find('nav').append(row)
    return row
  })
  function refresh() {
    const { id, price, damage, pellets, rate, magazine, range, ammo } = selected
    find('.armory-balance').textContent = '● ' + save.coins
    rows.forEach((row, i) => {
      const spec = specs[i]
      row.setAttribute('aria-pressed', spec === selected)
      row.children[1].textContent = spec.name
      row.lastChild.textContent = save.owns(spec.id) ? (save.isEquipped(spec.id) ? '✓' : '') : spec.price
    })
    const stats = [
      ['Price', '● ' + price],
      ['Damage', pellets > 1 ? `${damage} × ${pellets}` : String(damage)],
      // A burst rifle's rate counts the pause between bursts.
      ['Fire rate', selected.burst > 1
        ? `${(selected.burst / ((selected.burst - 1) / rate + gunHandling.burstPause)).toFixed(1)} / s, burst`
        : `${rate.toFixed(1)} / s${selected.auto ? ', auto' : ''}`],
      ['Ammo', `${magazine} per mag · ${save.ammo(id)} owned`],
      ['Range', range + ' m'],
    ]
    find('.readout').innerHTML = stats
      .map(([label, value]) => '<div><small>' + label + '</small><strong>' + value + '</strong></div>')
      .join('')
    const owned = save.owns(id)
    const equipped = save.isEquipped(id)
    buy.hidden = owned
    buy.textContent = 'Buy  ● ' + price
    buy.disabled = save.coins < price
    toggle.hidden = !owned
    toggle.textContent = equipped ? 'Unequip' : 'Equip'
    toggle.disabled = !equipped && save.loadout.length >= carryLimit
    supply.hidden = !owned
    supply.textContent = `Ammo +${ammo.rounds}  ● ${ammo.price}`
    supply.disabled = save.coins < ammo.price
    status.textContent = note || (owned
      ? (equipped ? 'On the hotbar' : toggle.disabled ? `Hotbar full · ${carryLimit} guns at most` : 'In the locker')
      : save.coins < price ? `Need ${price - save.coins} more coins` : 'For sale')
  }
  function show() {
    find('.stamp small').textContent = String(specs.indexOf(selected) + 1).padStart(2, '0') + '  /  ' + selected.type
    find('h2').textContent = selected.name
    find('.caption span').textContent = selected.finish
    viewer.select(selected)
    refresh()
  }
  find('.restore').onclick = viewer.reset
  buy.onclick = () => {
    const result = save.buy(selected.id)
    note = result === 'ok' ? `Bought the ${selected.name}` : result === 'coins' ? 'Not enough coins' : ''
    refresh()
  }
  toggle.onclick = () => {
    save.toggleEquip(selected.id)
    note = ''
    refresh()
  }
  supply.onclick = () => {
    const result = save.buyAmmo(selected.id)
    note = result === 'ok' ? `+${selected.ammo.rounds} rounds` : result === 'coins' ? 'Not enough coins' : ''
    refresh()
  }
  const unsubscribe = save.subscribe(refresh)
  show()
  return {
    update({ focused, paused, minimized }) {
      if (focused && !paused && !minimized) refresh()
    },
    destroy() {
      unsubscribe()
      viewer.destroy()
    },
  }
}

export default { title: 'Armory', icon, mount: root => mountArmory(root) }
