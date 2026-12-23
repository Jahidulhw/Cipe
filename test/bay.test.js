import test from 'node:test'
import assert from 'node:assert/strict'
import { bay, player, world } from '../src/config.js'
import { createLayout } from '../src/world/layout.js'
import { coast, edge, elevation, groundRay, limit, path, speedAt } from '../src/worlds/aero-bay/terrain.js'
import { rayBoxes, segmentClear } from '../src/world/space.js'
import { rayMonsters, stepCan } from '../src/world/combat.js'

test('the portal is level on both sides and looks down a clear lane to the bay', () => {
  const { door, boxes } = createLayout(100)
  assert.deepEqual(door, bay.entrance)
  for (const dz of [-1, 0, 1]) assert.equal(elevation(door.x, door.z + dz), 0)
  assert.ok(path(door.x, door.z) < 0)
  assert.ok(segmentClear(boxes, door.x, door.z-1, 0, coast(0), player.radius))
  const target = coast(0) - 25
  for (let z = door.z; z > coast(0); z--) {
    const line = player.eyeHeight + (bay.sea - player.eyeHeight)*(door.z-z)/(door.z-target)
    assert.ok(elevation(0,z) < line)
  }
})

test('Tide Hall has a level floor, two open ends and solid panes at the correct altitude', () => {
  const { x, y, z, w, d } = bay.hall
  const { boxes, grid, reach } = createLayout(5)
  for (let i = -w/2; i <= w/2; i++) {
    for (let j = -d/2; j <= d/2; j++) assert.equal(elevation(x+i,z+j), y)
  }
  assert.ok(segmentClear(boxes,x,z+d/2+1,x,z-d/2-1,player.radius))
  assert.ok(!segmentClear(boxes,x,z,x+w,z,player.radius))
  assert.ok(Number.isFinite(reach[grid.index(x,z)]))
  assert.ok(Math.abs(rayBoxes(boxes,{x,y:y+1,z},{x:1,y:0,z:0}) - w/2) < .2)
})

test('shallow water slows movement and neither players nor spawn cells can reach deep water', () => {
  const { grid, reach } = createLayout(9)
  for (const x of [-81,-45,-15,0,25,68,82]) {
    const z = coast(x)
    assert.equal(speedAt(x,z+1), 1)
    assert.equal(speedAt(x,z-1), bay.wadingSpeed)
    assert.equal(elevation(x,z), bay.sea)
    const p = {x,z:z-bay.shallows-.1}
    limit(p,player.radius)
    assert.ok(edge(p.x,p.z) >= player.radius-1e-6)
    assert.ok(elevation(p.x,p.z) < bay.sea)
  }
  for (let i=0; i<reach.length; i++) {
    if (!Number.isFinite(reach[i])) continue
    const {x,z} = grid.centre(i)
    assert.ok(edge(x,z)>0)
  }
  for (const p of [{x:0,z:100},{x:100,z:0},{x:-100,z:64}]) {
    limit(p,player.radius)
    assert.ok(edge(p.x,p.z)>=player.radius-1e-6)
    assert.ok(Math.max(Math.abs(p.x),p.z)<world.size/2)
  }
})

test('the figure and coins stay reachable on dry land', () => {
  for (const seed of [12,42,117,365]) {
    const { loot, figure, grid, reach } = createLayout(seed)
    for (const {x,z} of [...loot,figure]) {
      assert.ok(elevation(x,z)>bay.sea)
      assert.ok(Number.isFinite(reach[grid.index(x,z)]))
    }
  }
})

test('rays and cans follow terrain below the old test floor', () => {
  const {x,y,z} = bay.hall
  const eye = {x,y:y+1,z}
  const m = {x,y,z:z-2,spec:{height:1.2,radius:.35}}
  assert.equal(rayMonsters([m],eye,{x:0,y:0,z:-1},5).monster,m)
  assert.equal(rayMonsters([m],{...eye,y:1},{x:0,y:0,z:-1},5),null)
  assert.ok(Math.abs(groundRay(eye,{x:0,y:-1,z:0},4)-1)<.01)
  const can = {...eye,vx:0,vy:0,vz:-12,age:0}
  let hit
  for (let i=0;i<25 && !hit;i++) hit = stepCan(can,1/60,[m],[],elevation)
  assert.equal(hit.monster,m)
})
