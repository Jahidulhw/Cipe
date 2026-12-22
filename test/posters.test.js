import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene, Vector3 } from 'three'
import { posters, posterWall, room } from '../src/config.js'
import { hangPoster } from '../src/models/posters.js'
import { createRoom } from '../src/room.js'

test('posters face into the room at their world coordinates on the +Z wall', () => {
  const scene = new Scene()
  createRoom(scene)
  const wall = scene.getObjectByName(posterWall.name)
  for (const print of posters) hangPoster(wall, null, print)
  scene.updateMatrixWorld(true)

  const boxes = {}
  for (const { design, x, y, w, h } of posters) {
    const paper = wall.getObjectByName(design).getObjectByName('poster')
    const bounds = new Box3().setFromObject(paper)
    const center = bounds.getCenter(new Vector3())
    const size = bounds.getSize(new Vector3())
    assert.ok(center.distanceTo(new Vector3(x, y, room.depth / 2 - 0.01)) < 1e-6, design)
    assert.ok(size.distanceTo(new Vector3(w, h, 0)) < 1e-6, design)
    assert.ok(paper.getWorldDirection(new Vector3()).z < -0.999, design)
    assert.ok(bounds.max.y < room.height - room.creamBand, design)
    boxes[design] = bounds
  }

  // Facing +Z, the viewer's left is positive X.
  assert.ok(boxes.sunset.min.x > boxes.duo.max.x)
  assert.ok(boxes.duo.min.x > boxes.rider.max.x)
})
