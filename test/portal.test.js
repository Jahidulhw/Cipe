import test from 'node:test'
import { PerspectiveCamera } from 'three'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { combat, coins, door, monsters, player, portal, retiredGuns, world } from '../src/config.js'
import { catalog } from '../src/firearms/catalog.js'
import { createLink, crossedIn, local, opening, roomEnd } from '../src/world/link.js'
import { constrain, createPlayer, doorSolid, furnishings, setDoorway } from '../src/player.js'
import { createLayout } from '../src/world/layout.js'
import { createHorde } from '../src/world/monsters.js'
import { createRandom } from '../src/world/random.js'
import { carryLimit, createPurse, createSave } from '../src/world/save.js'
import { createGunState, gunIds, gunSpec } from '../src/world/guns.js'
import { rayMonsters } from '../src/world/combat.js'
import { collectCoins } from '../src/world/coins.js'
import { worlds } from '../src/worlds/index.js'

const close = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-9, `${message ?? ''} ${a} should be ${b}`)

for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
  test(`the doorway maps onto the world's door facing ${yaw.toFixed(2)}`, () => {
    const end = { x: 12, z: -7, yaw }
    const link = createLink(end)
    // The middle of the doorway is the middle of the world's door.
    const middle = link.toWorld({ x: roomEnd.x, y: 1, z: roomEnd.z })
    close(middle.x, 12); close(middle.z, -7); close(middle.y, 1)
    // A point in the room ends up behind the world's door; out in the
    // doorway beyond the wall is in front of it.
    assert.ok(local(end, link.toWorld({ x: 0, z: door.z })).ahead < 0)
    assert.ok(local(end, link.toWorld({ x: portal.plane - 0.5, z: door.z })).ahead > 0)
    // Across the opening maps to across the opening, and back again.
    for (const p of [{ x: -1, z: 0.3 }, { x: -2.5, z: 0.9 }, { x: 1.4, z: -1.1 }]) {
      const there = link.toWorld({ ...p, y: 0 })
      const back = link.toRoom(there)
      close(back.x, p.x); close(back.z, p.z)
      close(Math.abs(local(end, there).across), Math.abs(local(roomEnd, p).across))
    }
    // The Three.js matrix agrees with the point mapping.
    const m = link.matrix()
    const p = { x: -1.7, z: 0.4 }
    const q = link.toWorld({ ...p, y: 0 })
    close(m[0] * p.x + m[8] * p.z + m[12], q.x)
    close(m[2] * p.x + m[10] * p.z + m[14], q.z)
    // Looking into the doorway from the room looks out of the world's door.
    const lookIn = roomEnd.yaw + Math.PI
    const lookOut = lookIn + link.theta
    close(Math.cos(lookOut - (yaw)), 1, 'facing out of the front')
  })
}

test('stepping through only counts inside the opening and from the front', () => {
  const at = (ahead, across) => ({ x: roomEnd.x + ahead, z: roomEnd.z + across })
  assert.ok(crossedIn(roomEnd, at(0.1, 0), at(-0.1, 0)))
  assert.ok(crossedIn(roomEnd, at(0.1, opening.width / 2 - 0.01), at(-0.1, opening.width / 2 - 0.01)))
  assert.ok(!crossedIn(roomEnd, at(0.1, opening.width / 2 + 0.05), at(-0.1, opening.width / 2 + 0.05)))
  assert.ok(!crossedIn(roomEnd, at(-0.1, 0), at(0.1, 0)), 'not from behind')
  assert.ok(!crossedIn(roomEnd, at(0.3, 0), at(0.1, 0)))
})

function openDoorBox() {
  const a = door.open
  const pin = { x: -2.1 + door.hingeDepth, z: door.z + door.width / 2 }
  const back = -door.hingeDepth, front = -2.1 + 0.33 - pin.x
  const along = { x: Math.sin(a), z: -Math.cos(a) }, normal = { x: Math.cos(a), z: Math.sin(a) }
  const middle = (back + front) / 2
  return { x: pin.x + along.x * door.width / 2 + normal.x * middle, z: pin.z + along.z * door.width / 2 + normal.z * middle,
    w: front - back, d: door.width, angle: a }
}

function walkTo(target, solids, steps = 4000) {
  const p = { x: 0, z: 0.3 }
  for (let i = 0; i < steps; i++) {
    const dx = target.x - p.x, dz = target.z - p.z, l = Math.hypot(dx, dz)
    if (l < 0.01) break
    p.x += dx / l * 0.01
    p.z += dz / l * 0.01
    constrain(p, solids)
  }
  return p
}

test('walking through the open door in either direction never forces a crouch', t => {
  const closed = { ...doorSolid }
  t.after(() => {
    setDoorway(false)
    Object.assign(doorSolid, closed)
    delete globalThis.document
    delete globalThis.window
  })
  Object.assign(doorSolid, openDoorBox())
  setDoorway(true)
  const enter = Object.assign(new EventTarget(), { querySelector: () => ({}) })
  globalThis.document = Object.assign(new EventTarget(), {
    querySelector: () => enter, body: { classList: { toggle() {} } },
  })
  globalThis.window = new EventTarget()
  const camera = new PerspectiveCamera()
  const controls = createPlayer(camera, new EventTarget())
  enter.dispatchEvent(new Event('click'))
  const press = code => document.dispatchEvent(Object.assign(new Event('keydown'), { code }))
  press('KeyW')
  for (const outbound of [true, false]) {
    for (const z of [door.z, door.z - door.width / 2 + portal.squeeze, door.z + portal.squeeze]) {
      camera.position.set(outbound ? -1 : portal.plane, player.eyeHeight, z)
      camera.rotation.y = (outbound ? 1 : -1) * Math.PI / 2
      if (!outbound) {
        press('Space')
        press('KeyC')
        controls.resumeRoom(0, 0)
      }
      const crossed = () => outbound ? camera.position.x < portal.plane : camera.position.x > -1
      for (let i = 0; i < 100 && !crossed(); i++) {
        controls.update(1 / 60)
        close(camera.position.y, player.eyeHeight)
      }
      assert.ok(crossed())
    }
  }
  press('KeyC')
  controls.update(1 / 60)
  assert.ok(camera.position.y < player.eyeHeight, 'manual crouch still works')
})

test('with the door open he walks past it and out through the doorway', () => {
  const closed = { ...doorSolid }
  Object.assign(doorSolid, openDoorBox())
  try {
    setDoorway(true)
    const p = walkTo({ x: portal.plane - 0.3, z: door.z }, furnishings)
    assert.ok(p.x < portal.plane, `stopped at ${p.x}`)
    assert.ok(Math.abs(p.z - door.z) < door.width / 2, 'inside the opening')
  } finally {
    setDoorway(false)
    Object.assign(doorSolid, closed)
  }
})

test('with the door shut the wall is solid', () => {
  setDoorway(false)
  const p = walkTo({ x: portal.plane - 0.3, z: door.z }, furnishings)
  assert.ok(p.x > -2.1 + 0.2)
})

test('monsters never reach the doorway home', () => {
  const layout = createLayout(11)
  const horde = createHorde({ layout, rng: createRandom(2) })
  const { door: end } = layout
  const f = { x: -Math.sin(end.yaw), z: -Math.cos(end.yaw) }
  // The player stands in the doorway; monsters come at him from the front.
  const target = { x: end.x + f.x * 0.2, z: end.z + f.z * 0.2 }
  for (let i = 0; i < 6; i++) {
    const m = horde.spawn(target, () => false, i % 2 ? 'brute' : 'runner')
    m.x = end.x + f.x * (4 + i) + (i - 3) * 0.5
    m.z = end.z + f.z * (4 + i)
  }
  for (let i = 0; i < 60 * 20; i++) horde.update(1 / 60, { player: target })
  for (const m of horde.list) {
    const ahead = (m.x - end.x) * f.x + (m.z - end.z) * f.z
    const across = (m.x - end.x) * -f.z + (m.z - end.z) * f.x
    if (Math.abs(across) < door.width / 2) {
      assert.ok(Math.abs(ahead) >= portal.keepOut - 1e-6, `a ${m.type} got to ${ahead.toFixed(2)} m from the doorway`)
    }
  }
})

test('each map starts with a trail of coins and has a full spread of reachable pickups', () => {
  for (const map of worlds) for (const seed of [1, 2, 3, 4]) {
    const layout = createLayout(seed, 0, map)
    assert.equal(layout.loot.length, coins.piles)
    const trail = layout.loot.slice(0, coins.trail)
    let ahead = 0
    for (const coin of trail) {
      const point = local(layout.door, coin)
      assert.ok(point.ahead > ahead)
      assert.ok(Math.abs(point.across - (map.loot.trailOffset?.(point.ahead) ?? 0)) <= layout.cell)
      ahead = point.ahead
    }
    for (const [i, pile] of layout.loot.entries()) {
      assert.ok(Number.isFinite(layout.reach[layout.grid.index(pile.x, pile.z)]))
      assert.ok(layout.loot.slice(0, i).every(p => Math.hypot(p.x - pile.x, p.z - pile.z) >= coins.spacing))
      assert.ok(Math.hypot(pile.x - layout.door.x, pile.z - layout.door.z) >= coins.lootDistance)
      assert.ok(pile.value >= coins.pile[0] && pile.value <= coins.pile[1])
    }
  }
  for (const type of Object.keys(monsters.types)) assert.ok(coins.kill[type] > 0)
  assert.ok(coins.kill.brute > coins.kill.runner)
})

test('coins follow the ground, collect together once, and leave distant loot alone', () => {
  const player = { x: 0, z: 0 }
  const close = { x: coins.magnet / 2, z: 0, value: 7 }
  const far = { x: 0, z: coins.magnet + 1, value: 10 }
  const loot = [close, far, { ...player, value: 6 }, { ...player, value: 11 }]
  const tick = () => collectCoins(loot, player, 1 / 60, x => x / 2)
  assert.equal(tick(), 17)
  assert.ok(close.x < coins.magnet / 2)
  assert.equal(close.y, close.x / 2)
  let total = 0
  for (let i = 0; i < 60; i++) total += tick()
  assert.equal(total, 7)
  assert.deepEqual(loot, [far])
  assert.equal(far.z, coins.magnet + 1)
})

function memory() {
  const store = new Map()
  return { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
}

test('every armory gun has a price, damage and ammo, and the pistol is the cheapest', () => {
  assert.deepEqual(gunIds, catalog.map(spec => spec.id), 'the shop sells all eight armory guns')
  const prices = gunIds.map(id => gunSpec(id).price)
  assert.equal(Math.min(...prices), gunSpec('vale').price, 'the pistol costs least')
  assert.ok(gunSpec('vale').price <= 100, 'one trip pays for the pistol')
  for (const id of gunIds) {
    const gun = gunSpec(id)
    for (const key of ['price', 'damage', 'rate', 'magazine', 'reload', 'range', 'start']) assert.ok(gun[key] > 0, `${id} ${key}`)
    assert.ok(gun.ammo.price > 0 && gun.ammo.rounds > 0)
    // Every gun outreaches a punch and kills a runner in a few hits.
    assert.ok(gun.range > combat.punch.range)
    assert.ok(Math.ceil(monsters.types.runner.health / (gun.damage * gun.pellets)) <= 3, `${id} kills a runner in 3 shots`)
  }
})

test('coins carried are banked at home and lost on death', () => {
  const save = createSave(memory())
  const purse = createPurse(save)
  purse.add(30)
  purse.add(12)
  assert.equal(purse.bank(), 42)
  assert.equal(save.coins, 42)
  purse.add(50)
  assert.equal(purse.lose(), 50)
  assert.equal(save.coins, 42)
  assert.equal(purse.carried, 0)
})

test('every gun requires the full banked price and charges exactly once', () => {
  for (const id of gunIds) {
    const save = createSave(memory())
    const purse = createPurse(save)
    save.deposit(gunSpec(id).price - 1)
    purse.add(1)
    assert.equal(save.buy(id), 'coins')
    assert.equal(save.toggleEquip(id), false)
    assert.equal(save.ammo(id), 0)
    purse.bank()
    assert.equal(save.buy(id), 'ok')
    assert.equal(save.coins, 0)
    assert.deepEqual(save.loadout, [id])
    assert.equal(save.buy(id), 'owned')
    assert.equal(save.ammo(id), gunSpec(id).start)
  }
})

test('buying guns and ammo costs coins, and bought guns are kept for good', () => {
  const storage = memory()
  const save = createSave(storage)
  const vale = gunSpec('vale'), moraine = gunSpec('moraine')
  assert.equal(save.buy('vale'), 'coins')
  save.deposit(vale.price + moraine.price + 50)
  assert.equal(save.buy('moraine'), 'ok')
  assert.equal(save.buy('moraine'), 'owned')
  assert.equal(save.ammo('moraine'), moraine.start)
  assert.equal(save.buy('vale'), 'ok')
  assert.deepEqual(save.loadout, ['vale', 'moraine'], 'hotbar in shop order')
  save.toggleEquip('moraine')
  assert.deepEqual(save.loadout, ['vale'])
  assert.equal(save.buyAmmo('vale'), 'ok')
  assert.equal(save.coins, 50 - vale.ammo.price)
  assert.equal(save.ammo('vale'), vale.start + vale.ammo.rounds)
  assert.equal(save.buyAmmo('summit'), 'owned')
  // A reload of the page keeps it all.
  const again = createSave(storage)
  assert.ok(again.owns('vale') && again.owns('moraine') && !again.isEquipped('moraine'))
  assert.equal(again.coins, save.coins)
})

test('the hotbar holds four guns, and old Gun Shop guns are refunded once', () => {
  const storage = memory()
  storage.setItem(coins.storageKey, JSON.stringify({ coins: 10, owned: ['pistol', 'smg'], equipped: ['pistol'], ammo: { pistol: 5 } }))
  const save = createSave(storage)
  assert.equal(save.coins, 10 + retiredGuns.pistol + retiredGuns.smg)
  assert.deepEqual(save.loadout, [])
  assert.equal(createSave(storage).coins, save.coins, 'refunded only once')
  save.deposit(5000)
  for (const id of gunIds) save.buy(id)
  assert.equal(save.loadout.length, carryLimit)
  const spare = gunIds.find(id => !save.isEquipped(id))
  assert.equal(save.toggleEquip(spare), false, 'no room on the hotbar')
  save.toggleEquip(save.loadout[0])
  assert.equal(save.toggleEquip(spare), true)
})

test('a gun fires at its rate, empties its magazine and reloads from the rounds owned', () => {
  const save = createSave(memory())
  save.deposit(1000)
  save.buy('vale')
  const gun = createGunState('vale', save, createRandom(4))
  const spec = gunSpec('vale')
  assert.equal(gun.loaded, spec.magazine)
  let shots = 0
  for (let t = 0; t < 1; t += 1 / 60) {
    if (gun.fire()?.pellets) shots++
    gun.update(1 / 60)
  }
  assert.ok(Math.abs(shots - spec.rate) <= 1, `${shots} shots in a second`)
  while (gun.loaded > 0) { gun.fire(); gun.update(1) }
  assert.ok(gun.reloading, 'an empty magazine starts a reload')
  assert.equal(gun.fire(), null, 'no shots while reloading')
  gun.update(spec.reload + 0.01)
  assert.equal(gun.loaded, spec.magazine)
  assert.equal(save.ammo('vale'), spec.start - spec.magazine)
})

test('putting away the burst rifle cancels the remaining shots', () => {
  const save = createSave(memory())
  save.deposit(gunSpec('osprey').price)
  save.buy('osprey')
  const gun = createGunState('osprey', save)
  gun.fire()
  assert.ok(gun.bursting)
  gun.cancelBurst()
  gun.update(1)
  assert.equal(gun.bursting, false)
  assert.equal(gun.loaded, gun.spec.magazine - 1)
})

test('the burst rifle fires three rounds a pull, and tube guns load a round at a time', () => {
  const save = createSave(memory())
  save.deposit(5000)
  save.buy('osprey')
  save.buy('mesa')
  const burst = createGunState('osprey', save, createRandom(2))
  assert.ok(burst.fire().pellets)
  let shots = 1
  for (let i = 0; i < 60 && burst.bursting; i++) {
    burst.update(1 / 60)
    if (burst.fire()?.pellets) shots++
  }
  assert.equal(shots, 3)
  assert.equal(burst.fire(), null, 'a pause after the burst')
  const lever = createGunState('mesa', save)
  lever.fire()
  lever.update(5)
  lever.fire()
  assert.ok(lever.reload())
  lever.update(gunSpec('mesa').reload * 2 - 0.01)
  assert.ok(lever.reloading, 'two rounds take two loads')
  lever.update(0.02)
  assert.equal(lever.loaded, gunSpec('mesa').magazine)
})

test('a shotgun throws its pellets inside its spread; aiming tightens it', () => {
  const save = createSave(memory())
  save.deposit(1000)
  save.buy('moraine')
  const spec = gunSpec('moraine')
  const gun = createGunState('moraine', save, createRandom(8))
  const shot = gun.fire(false)
  assert.equal(shot.pellets.length, spec.pellets)
  const cone = spec.spread * Math.PI / 180
  assert.ok(shot.pellets.every(p => Math.hypot(p.yaw, p.pitch) <= cone + 1e-9))
  gun.update(10)
  const aimed = gun.fire(true)
  const tight = spec.aimSpread * Math.PI / 180
  assert.ok(aimed.pellets.every(p => Math.hypot(p.yaw, p.pitch) <= tight + 1e-9))
})

test('an empty gun only clicks, and fists need no ammo', () => {
  const save = createSave(memory())
  save.deposit(100)
  save.buy('vale')
  save.useAmmo('vale', 1000)
  const gun = createGunState('vale', save)
  assert.deepEqual(gun.fire(), { empty: true })
  assert.equal(gun.reload(), false)
  assert.equal(gunSpec('fist'), null)
})

test('shots hit the first monster on the line', () => {
  const near = { x: 0, z: -5, spec: monsters.types.runner }
  const far = { x: 0, z: -12, spec: monsters.types.brute }
  const hit = rayMonsters([far, near], { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, 60)
  assert.equal(hit.monster, near)
  close(hit.distance, 5 - monsters.types.runner.radius)
  assert.equal(rayMonsters([near], { x: 3, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, 60), null)
  assert.equal(rayMonsters([near], { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, 3), null, 'out of range')
})

test("the Armory on Cipe's PC is the gun shop, and the old Gun Shop is gone", () => {
  const source = readFileSync(new URL('../src/apps/armory.app.js', import.meta.url), 'utf8')
  assert.match(source, /export default \{ title: 'Armory', icon, mount/)
  for (const part of ['save.buy', 'save.toggleEquip', 'save.buyAmmo', 'armory-balance', "'Price'", "'Damage'", "'Fire rate'", "'Ammo'", 'viewer.select']) {
    assert.ok(source.includes(part), part)
  }
  assert.ok(!existsSync(new URL('../src/apps/shop.app.js', import.meta.url)))
  assert.ok(world.door.width === door.width && world.door.height === door.height, "the world's door is the doorway's size")
})
