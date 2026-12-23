import { catalog } from '../firearms/catalog.js'
import { inspection } from './inspection.js'
import './armory.css'

const icon =
  'data:image/svg+xml,' +
  encodeURIComponent(`<svg width="80" height="80" xmlns="http://www.w3.org/2000/svg">
  <rect width="76" height="76" x="2" y="2" rx="17" fill="#202326"/>
  <g stroke="#ffab52" stroke-width="5" fill="none"><circle cx="40" cy="40" r="22"/>
  <path d="M40 8v20m0 24v20M8 40h20m24 0h20"/></g><circle cx="40" cy="40" r="5" fill="#fff"/></svg>`)

function mount(root, tools, { armory }) {
  root.classList.add('armory')
  root.innerHTML = `
    <aside><div class="locker-cap">Firearms <b></b></div><nav aria-label="Firearms"></nav></aside>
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
        <button class="return">Store</button>
        <button class="supply">Resupply</button>
        <button class="equip"></button>
      </div>
    </div>`
  const find = (selector) => root.querySelector(selector)
  const viewer = inspection(find('canvas'), armory)
  const equip = find('.equip'),
    store = find('.return'),
    supply = find('.supply')
  const status = find('[role=status]')
  let selected = armory.current()?.spec ?? catalog[0]
  find('.locker-cap b').textContent = String(catalog.length).padStart(2, '0')
  const rows = catalog.map((spec) => {
    const row = document.createElement('button')
    row.innerHTML = '<img alt=""><span></span><i></i>'
    row.children[0].src = viewer.select(spec, true)
    row.children[1].textContent = spec.name
    row.onclick = () => {
      selected = spec
      show()
    }
    find('nav').append(row)
    return row
  })
  function refresh() {
    const { id, mode, reload, capacity, interval, singleLoad } = selected
    const slots = armory.slots()
    const action = armory.actions.get(id)
    const slot = slots.indexOf(id)
    const stored = armory.state(id) === 'stored'
    const held = armory.current() === action
    rows.forEach((row, i) => {
      const spec = catalog[i]
      row.setAttribute('aria-pressed', spec === selected)
      const number = slots.indexOf(spec.id) + 1
      row.lastChild.textContent = number || ''
    })
    const stats = [
      ['Action', mode],
      ['Capacity', capacity + ' rounds'],
      ['Cadence', Math.round(60 / interval) + ' rpm'],
      ['Reload', reload + (singleLoad ? ' s / round' : ' s')],
    ]
    find('.readout').innerHTML = stats
      .map(([label, value]) => '<div><small>' + label + '</small><strong>' + value + '</strong></div>')
      .join('')
    store.hidden = stored
    supply.disabled = action.spare === capacity * 3 && action.loaded === capacity
    equip.disabled = held || (slot < 0 && !slots.includes(null))
    equip.textContent = held ? 'Equipped' : slot >= 0 ? 'Select slot ' + (slot + 1) : 'Equip  ↗'
    const where = slot >= 0 ? 'Slot ' + (slot + 1) : stored ? 'Locker' : 'In room'
    status.textContent =
      slot < 0 && equip.disabled
        ? 'Hotbar full · Store a gun first'
        : where + '   /   ' + action.loaded + ' loaded · ' + action.spare + ' reserve'
  }
  function show() {
    find('.stamp small').textContent = String(catalog.indexOf(selected) + 1).padStart(2, '0') + '  /  ' + selected.type
    find('h2').textContent = selected.name
    find('.caption span').textContent = selected.finish
    viewer.select(selected)
    refresh()
  }
  find('.restore').onclick = viewer.reset
  equip.onclick = () => {
    armory.equip(selected)
    refresh()
  }
  store.onclick = () => {
    armory.store(selected.id)
    refresh()
  }
  supply.onclick = () => {
    armory.actions.get(selected.id).reset()
    refresh()
  }
  show()
  return {
    update({ focused, paused, minimized }) {
      if (focused && !paused && !minimized) refresh()
    },
    destroy: viewer.destroy,
  }
}
export default { title: 'Armory', icon, mount }
