import { catalog } from './catalog.js'
import { createFirearmModel } from './models.js'
import { inspection } from '../apps/inspection.js'

// Side views of every armory gun, drawn once with the Armory's own studio
// and kept as images for the hotbar.
let pictures = null

export function thumbnail(id) {
  if (!pictures) {
    pictures = new Map()
    if (typeof document === 'undefined') return ''
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:fixed;left:-9999px;top:0;width:204px;height:80px;visibility:hidden'
    document.body.append(canvas)
    const viewer = inspection(canvas, { model: createFirearmModel })
    for (const spec of catalog) pictures.set(spec.id, viewer.select(spec, true))
    viewer.destroy()
    canvas.remove()
  }
  return pictures.get(id) ?? ''
}
