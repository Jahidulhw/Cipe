import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { coins, door, guns, monsters, portal, world } from '../src/config.js'
import { createLink, crossedIn, local, opening, roomEnd } from '../src/world/link.js'
import { constrain, doorSolid, furnishings, setDoorway } from '../src/player.js'
import { createLayout } from '../src/world/layout.js'
import { createHorde } from '../src/world/monsters.js'
import { createRandom } from '../src/world/random.js'
import { createPurse, createSave } from '../src/world/save.js'
import { createGunState } from '../src/world/guns.js'
import { rayMonsters } from '../src/world/combat.js'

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

test('every world has coins lying about, away from the door', () => {
  for (const seed of [1, 2, 3, 4]) {
    const layout = createLayout(seed)
    assert.ok(layout.loot.length >= coins.piles - 2)
    for (const pile of layout.loot) {
      assert.ok(Math.hypot(pile.x - layout.door.x, pile.z - layout.door.z) >= coins.lootDistance)
      assert.ok(pile.value >= coins.pile[0] && pile.value <= coins.pile[1])
    }
  }
  assert.ok(coins.kill.runner > 0 && coins.kill.brute > coins.kill.runner)
})

function memory() {
  const store = new Map()
  return { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
}

test('four made-up guns at the asked prices', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(guns).map(([id, gun]) => [id, gun.price])),
    { pistol: 100, shotgun: 300, smg: 500, rifle: 900 })
  for (const gun of Object.values(guns)) {
    for (const key of ['damage', 'rate', 'magazine', 'reload']) assert.ok(gun[key] > 0)
    assert.ok(gun.ammo.price > 0 && gun.ammo.rounds > 0)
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

test('buying, equipping and ammo cost coins, and bought guns are kept for good', () => {
  const storage = memory()
  const save = createSave(storage)
  assert.equal(save.buy('pistol'), 'coins')
  save.deposit(450)
  assert.equal(save.buy('shotgun'), 'ok')
  assert.equal(save.buy('shotgun'), 'owned')
  assert.equal(save.coins, 150)
  assert.equal(save.ammo('shotgun'), guns.shotgun.start)
  assert.equal(save.buy('pistol'), 'ok')
  assert.deepEqual(save.loadout, ['pistol', 'shotgun'], 'hotbar in shop order')
  save.toggleEquip('shotgun')
  assert.deepEqual(save.loadout, ['pistol'])
  assert.equal(save.buyAmmo('pistol'), 'ok')
  assert.equal(save.coins, 50 - guns.pistol.ammo.price)
  assert.equal(save.ammo('pistol'), guns.pistol.start + guns.pistol.ammo.rounds)
  assert.equal(save.buyAmmo('rifle'), 'owned')
  // A reload of the page keeps it all.
  const again = createSave(storage)
  assert.ok(again.owns('pistol') && again.owns('shotgun') && !again.isEquipped('shotgun'))
  assert.equal(again.coins, save.coins)
})

test('a gun fires at its rate, empties its magazine and reloads from the rounds owned', () => {
  const save = createSave(memory())
  save.deposit(100)
  save.buy('pistol')
  const gun = createGunState('pistol', save, createRandom(4))
  const spec = guns.pistol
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
  assert.equal(save.ammo('pistol'), spec.start - spec.magazine)
})

test('a shotgun throws its pellets inside its spread; aiming tightens it', () => {
  const save = createSave(memory())
  save.deposit(300)
  save.buy('shotgun')
  const gun = createGunState('shotgun', save, createRandom(8))
  const shot = gun.fire(false)
  assert.equal(shot.pellets.length, guns.shotgun.pellets)
  const cone = guns.shotgun.spread * Math.PI / 180
  assert.ok(shot.pellets.every(p => Math.hypot(p.yaw, p.pitch) <= cone + 1e-9))
  gun.update(10)
  const aimed = gun.fire(true)
  const tight = guns.shotgun.aimSpread * Math.PI / 180
  assert.ok(aimed.pellets.every(p => Math.hypot(p.yaw, p.pitch) <= tight + 1e-9))
})

test('an empty gun only clicks, and the keyboard needs no ammo', () => {
  const save = createSave(memory())
  save.deposit(100)
  save.buy('pistol')
  save.useAmmo('pistol', 1000)
  const gun = createGunState('pistol', save)
  assert.deepEqual(gun.fire(), { empty: true })
  assert.equal(gun.reload(), false)
  assert.ok(!('keyboard' in guns))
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

test("the shop is an app on Cipe's PC with every gun's numbers and the three buttons", () => {
  const source = readFileSync(new URL('../src/apps/shop.app.js', import.meta.url), 'utf8')
  assert.match(source, /export default \{ title: 'Gun Shop', icon, mount/)
  for (const part of ['shop-buy', 'shop-equip', 'shop-refill', 'shop-balance', 'shop-price', 'shop-damage', 'shop-rate', 'shop-ammo', 'gunPicture']) {
    assert.ok(source.includes(part), part)
  }
  assert.ok(world.door.width === door.width && world.door.height === door.height, "the world's door is the doorway's size")
})
