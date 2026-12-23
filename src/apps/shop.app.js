import { guns } from '../config.js'
import { gunIds, save as defaultSave } from '../world/save.js'
import { gunPicture } from '../world/weapons.js'
import './shop.css'

const icon = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
  <rect x="4" y="10" width="72" height="60" rx="14" fill="#2b2240"/>
  <rect x="16" y="30" width="40" height="11" rx="3" fill="#c58bff"/>
  <rect x="54" y="33" width="14" height="4" fill="#e2d9ff"/>
  <path d="M22 41h11l-3 17h-10z" fill="#c58bff"/>
  <circle cx="62" cy="56" r="8" fill="#ffcc33"/></svg>`)

// The gun shop: each made-up gun with its picture and numbers, and Buy,
// Equip and Ammo buttons, paid from the coins banked by coming home.
export function mountShop(root, save = defaultSave) {
  root.innerHTML = `
    <div class="shop">
      <div class="shop-top"><h1>Door Gear</h1><span class="shop-balance"></span></div>
      <p class="shop-note">Bring coins home from the worlds beyond the door. Equipped guns go on the hotbar after the keyboard.</p>
      <div class="shop-list"></div>
      <p class="shop-status" role="status"></p>
    </div>`
  const list = root.querySelector('.shop-list')
  const balance = root.querySelector('.shop-balance')
  const status = root.querySelector('.shop-status')
  const cards = new Map()

  for (const id of gunIds) {
    const gun = guns[id]
    const card = document.createElement('article')
    card.className = 'shop-card'
    card.dataset.gun = id
    card.innerHTML = `
      <div class="shop-picture">${gunPicture(id)}</div>
      <div class="shop-body">
        <h2></h2>
        <dl>
          <dt>Price</dt><dd class="shop-price"></dd>
          <dt>Damage</dt><dd class="shop-damage"></dd>
          <dt>Fire rate</dt><dd class="shop-rate"></dd>
          <dt>Ammo</dt><dd class="shop-ammo"></dd>
        </dl>
        <div class="shop-buttons">
          <button class="shop-buy"></button>
          <button class="shop-equip"></button>
          <button class="shop-refill"></button>
        </div>
      </div>`
    card.querySelector('h2').textContent = gun.name
    card.querySelector('.shop-price').textContent = `● ${gun.price}`
    card.querySelector('.shop-damage').textContent = gun.pellets > 1 ? `${gun.damage} × ${gun.pellets}` : String(gun.damage)
    card.querySelector('.shop-rate').textContent = `${gun.rate} / s${gun.auto ? ', automatic' : ''}`
    const say = text => { status.textContent = text }
    card.querySelector('.shop-buy').onclick = () => {
      const result = save.buy(id)
      say(result === 'ok' ? `Bought the ${gun.name}. It's on the hotbar.` : result === 'coins' ? `Not enough coins for the ${gun.name}.` : '')
    }
    card.querySelector('.shop-equip').onclick = () => {
      save.toggleEquip(id)
      say(save.isEquipped(id) ? `${gun.name} equipped.` : `${gun.name} taken off the hotbar.`)
    }
    card.querySelector('.shop-refill').onclick = () => {
      const result = save.buyAmmo(id)
      say(result === 'ok' ? `+${gun.ammo.rounds} rounds for the ${gun.name}.` : result === 'coins' ? 'Not enough coins for ammo.' : '')
    }
    list.append(card)
    cards.set(id, card)
  }

  function refresh() {
    balance.textContent = `● ${save.coins} coins`
    for (const [id, card] of cards) {
      const gun = guns[id], owned = save.owns(id)
      card.classList.toggle('owned', owned)
      card.querySelector('.shop-ammo').textContent =
        `${gun.magazine} per magazine · ${owned ? save.ammo(id) : 0} owned`
      const buy = card.querySelector('.shop-buy')
      buy.textContent = owned ? 'Owned' : `Buy ● ${gun.price}`
      buy.disabled = owned || save.coins < gun.price
      const equip = card.querySelector('.shop-equip')
      equip.textContent = save.isEquipped(id) ? 'Unequip' : 'Equip'
      equip.disabled = !owned
      const refill = card.querySelector('.shop-refill')
      refill.textContent = `Ammo +${gun.ammo.rounds} ● ${gun.ammo.price}`
      refill.disabled = !owned || save.coins < gun.ammo.price
    }
  }
  refresh()
  const stop = save.subscribe(refresh)
  return { update() {}, destroy: stop }
}

export default { title: 'Gun Shop', icon, mount: root => mountShop(root) }
