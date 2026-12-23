import { Quaternion, Vector3 } from 'three'
import { catalog } from './catalog.js'
import { createAction } from './action.js'
import { createFirearmModel } from './models.js'

// The PC and hotbar share a catalog. Keep the display models pristine while
// the carried copy can move its slide, cylinder, magazine, etc. independently.
export function createLocker(items, pose) {
  const actions = new Map(catalog.map((spec) => [spec.id, createAction(spec)]))
  const templates = new Map()
  function model(spec) {
    if (!templates.has(spec.id)) templates.set(spec.id, createFirearmModel(spec))
    return templates.get(spec.id).clone()
  }
  function equip(spec) {
    const { id, name } = spec
    if (!items.item(id)) {
      if (!items.slots().includes(null)) return false
      const item = items.add({
        id,
        name,
        object: model(spec),
        rigid: true,
        rest: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2),
        hold: { turn: [-Math.PI / 2, -0.25, 0.1], pose },
      })
      item.action = actions.get(id)
    }
    return items.equip(id)
  }
  return {
    actions,
    model,
    equip,
    store: items.store,
    slots: items.slots,
    current: () => actions.get(items.holding),
    state: (id) => items.item(id)?.state ?? 'stored',
  }
}
