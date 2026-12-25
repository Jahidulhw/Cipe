import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import assert from 'node:assert/strict'
import { bay, player, world } from '../src/config.js'
import { createLayout } from '../src/world/layout.js'
import { coast, edge, elevation, groundRay, limit, path, speedAt } from '../src/worlds/aero-bay/terrain.js'
import { rayBoxes, segmentClear } from '../src/world/space.js'
import { rayMonsters } from '../src/world/combat.js'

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

test('rays follow terrain below the old test floor', () => {
  const {x,y,z} = bay.hall
  const eye = {x,y:y+1,z}
  const m = {x,y,z:z-2,spec:{height:1.2,radius:.35}}
  assert.equal(rayMonsters([m],eye,{x:0,y:0,z:-1},5).monster,m)
  assert.equal(rayMonsters([m],{...eye,y:1},{x:0,y:0,z:-1},5),null)
  assert.ok(Math.abs(groundRay(eye,{x:0,y:-1,z:0},4)-1)<.01)
})

test('all four Eco trees have closed trunks, branches and crowns and a storm pivot for every leaf', async () => {
  const data = await readFile(new URL('../public/bay/trees.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '')
  const heights = new Set()
  for (let i = 0; i < 4; i++) {
    const part = name => scene.getObjectByName(name + i).geometry
    const crown = part('Crown')
    heights.add(crown.boundingBox.max.y)
    assert.ok(part('Trunk').boundingBox.max.y > crown.boundingBox.min.y)
    for (const geometry of [crown, part('Leaves')]) {
      const { _pivot, position } = geometry.attributes
      assert.equal(_pivot.count, position.count)
      assert.ok(_pivot.array.every(Number.isFinite))
    }
  }
  assert.equal(heights.size, 4)
  for (const { name, geometry } of scene.children) {
    if (!/^(Trunk|Tip|Crown)/.test(name)) continue
    // UV seams split vertices on the bark. Match by position so that each
    // physical edge, including the underside, must border two triangles.
    const { position } = geometry.attributes
    const points = Array.from({ length: position.count }, (_, i) =>
      [position.getX(i), position.getY(i), position.getZ(i)].join(','))
    const edges = new Map(), indices = geometry.index.array
    for (let t = 0; t < indices.length; t += 3) {
      for (let j = 0; j < 3; j++) {
        const a = points[indices[t+j]], b = points[indices[t+(j+1)%3]]
        const key = a < b ? a + '/' + b : b + '/' + a
        edges.set(key, (edges.get(key) ?? 0) + 1)
      }
    }
    assert.ok(edges.size && [...edges.values()].every(n => n === 2), name)
  }
})
