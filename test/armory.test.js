import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createShortcuts, installEffect } from '../src/apps/shortcuts.js'
import { coins } from '../src/config.js'
import { createSave, starterFunds } from '../src/world/save.js'
import { gunIds, gunSpec } from '../src/world/guns.js'
import { tryDoor } from '../src/world/link.js'
import { rewardKill } from '../src/world/combat.js'

function archive(old) {
  let data = JSON.stringify(old)
  return () => createSave({
    getItem: () => data,
    setItem: (_, value) => { data = value },
  })
}

function attempt(save, ready = true) {
  const log = []
  const sounds = { rattle: () => log.push('rattle'), door: () => log.push('open') }
  const doorway = { toggle: () => log.push('toggle') }
  const hud = { say: text => log.push(text) }
  const shake = tryDoor(save, ready, doorway, sounds, hud)
  assert.equal(shake > 0, log[0] === 'rattle')
  return log
}
const locked = ['rattle', 'I need a gun first.']
const open = ['toggle', 'open']

test('a new game opens Eco unarmed, then installs and funds the Armory once at home', () => {
  const load = archive()
  let save = load()
  assert.equal(save.updateArmory(90000), false)
  assert.deepEqual(attempt(save), open)
  assert.equal(save.armory, false)
  assert.deepEqual(save.loadout, [])
  save.deposit(100)
  assert.equal(save.buy('vale'), 'locked')
  save.tell('told')
  assert.ok(save.carries)
  assert.equal(save.buy('vale'), 'locked', 'Pip is gone but Cipe is still in Eco')
  assert.deepEqual(attempt(save), locked)
  assert.equal(save.updateArmory(100000), false)
  save = load()
  assert.equal(save.updateArmory(109999), false)
  assert.equal(save.armory, false)
  assert.equal(save.coins, 100)
  assert.equal(save.updateArmory(110000), true)
  assert.equal(save.coins, 100 + starterFunds)
  assert.deepEqual(attempt(save), locked)
  save = load()
  assert.equal(save.armory, true)
  assert.equal(save.updateArmory(200000), false)
  assert.equal(save.coins, 100 + starterFunds)
})

test('the grant covers a Summit and Vale with full packs, but not the whole shop', () => {
  const save = createSave()
  save.tell('skipped')
  save.updateArmory(0)
  save.updateArmory(10000)
  assert.ok(save.coins < gunIds.reduce((sum, id) => sum + gunSpec(id).price, 0))
  for (const id of ['summit', 'vale']) {
    assert.equal(save.buy(id), 'ok')
    assert.equal(save.buyAmmo(id), 'ok')
    assert.equal(save.ammo(id), gunSpec(id).start + gunSpec(id).ammo.rounds)
  }
  assert.equal(save.coins, 0)
  assert.deepEqual(attempt(save), open)
  save.toggleEquip('vale')
  save.useAmmo('summit', 10000)
  assert.deepEqual(attempt(save), locked, 'ammo and equipment must be on the same gun')
  save.useAmmo('vale', 10000)
  assert.equal(save.ammoPrice('summit'), 0)
  assert.equal(save.buyAmmo('summit'), 'ok')
  assert.equal(save.buyAmmo('summit'), 'coins', 'only when stranded')
  assert.deepEqual(attempt(save), open)
})

test('older saves keep their inventory but cannot use it before leaving Eco', () => {
  const old = { coins: 12, owned: ['vale'], equipped: ['vale'], ammo: { vale: 7 } }
  const save = archive(old)()
  assert.deepEqual(attempt(save), open)
  assert.equal(save.updateArmory(50000), false)
  assert.equal(save.owns('vale'), false)
  assert.equal(save.toggleEquip('vale'), false)
  assert.equal(save.ammo('vale'), 0)
  assert.deepEqual(save.loadout, [])
  save.tell('told')
  assert.deepEqual(save.loadout, [])
  save.updateArmory(60000)
  save.updateArmory(70000)
  assert.deepEqual(save.loadout, ['vale'])
  assert.equal(save.ammo('vale'), 7)
  assert.equal(save.coins, 12 + starterFunds)
})

test('an old post-Eco save installs once, rejects unowned or empty guns and respects unequip', () => {
  for (const story of ['told', 'skipped']) {
    const load = archive({ story, coins: 15, owned: ['vale'], equipped: ['vale', 'summit'], ammo: { summit: 8 } })
    let save = load()
    assert.equal(save.updateArmory(1), true)
    assert.deepEqual(attempt(save), locked)
    assert.equal(save.buyAmmo('vale'), 'ok')
    assert.deepEqual(attempt(save), open)
    save.toggleEquip('vale')
    save = load()
    assert.equal(save.updateArmory(90000), false)
    assert.equal(save.coins, 15 + starterFunds - gunSpec('vale').ammo.price)
    assert.deepEqual(attempt(save), locked)
    save.toggleEquip('vale')
    assert.deepEqual(attempt(save), open)
    assert.deepEqual(attempt(save, false), ['rattle', 'The handle rattles. Not yet…'])
    save.returnFromTruck()
    save.toggleEquip('vale')
    assert.deepEqual(attempt(save), open, 'no extra lock on the ending')
  }
})

test('a broke truck save can always buy a gun even if already marked installed', () => {
  const load = archive({ story: 'told', armory: true, coins: 0 })
  const save = load()
  assert.equal(save.buy('vale'), 'ok')
  assert.deepEqual(attempt(load()), open)
  assert.equal(load().coins, 0)
})

test('kills immediately persist on fresh and legacy saves without a trip home', () => {
  for (const old of [undefined, { coins: 12, story: 'told' }]) {
    const load = archive(old)
    const save = load()
    for (const type of ['runner', 'boss', 'rabbit']) {
      const before = save.coins
      assert.equal(rewardKill(save, type), coins.kill[type])
      assert.equal(load().coins, before + coins.kill[type])
    }
  }
})

test('controls have no throw command and combat has no can or coin collection hooks', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  assert.doesNotMatch(read('index.html'), /\bThrow\b/)
  assert.doesNotMatch(read('src/world/game.js'), /throwCan|stepCan|sounds\.throw|collectCoins|createPurse/)
  assert.doesNotMatch(read('src/world/scene.js'), /createCoinField/)
})

test('only installed shortcuts take space, the new icon fades in once and the screen brightens', () => {
  const armory = { title: 'Armory' }, video = { title: 'YouTube' }
  const catalog = [armory, video]
  for (const old of [undefined, { story: 'skipped' }]) {
    const load = archive(old), save = load()
    const { apps, watch } = createShortcuts(catalog, save)
    const buttons = [], reveals = []
    watch((app, i) => buttons.push([app, i]), app => reveals.push(app))
    assert.deepEqual(apps, [video])
    assert.deepEqual(buttons, [[video, 0]])
    if (!old) save.tell('told')
    save.updateArmory(0)
    save.updateArmory(10000)
    save.deposit(10)
    assert.deepEqual(apps, [video, armory])
    assert.deepEqual(buttons, [[video, 0], [armory, 1]])
    assert.deepEqual(reveals, [armory])
    const again = createShortcuts(catalog, load())
    again.watch(() => {}, () => assert.fail('repeated installation on reload'))
    assert.deepEqual(again.apps, apps)
  }
  assert.equal(installEffect(0).opacity, 0)
  assert.ok(installEffect(0).flash > 0)
  assert.equal(installEffect(0.6).opacity, 0.5)
  assert.deepEqual(installEffect(1.2), { opacity: 1, flash: 0, notice: true })
  assert.equal(installEffect(5).notice, false)
})
