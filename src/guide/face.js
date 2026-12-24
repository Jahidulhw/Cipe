import { CanvasTexture, Color, SRGBColorSpace } from 'three'
import { paint } from '../forms.js'
import { rings, sample } from './sculpt.js'

// Local coordinates run from the left to the right cheek. Paint only when
// the expression or blink changes. Both eyes share the same light direction.
function paintFace(ctx, face, blink) {
  const shy = face === 'Shy', sad = face === 'Hurt', afraid = face === 'Scared'
  const laughing = face === 'Giggle', still = face === 'Peaceful', sleepy = face === 'Sleepy'
  const happy = face === 'Happy', wide = face === 'Wonder'
  const ink = '#3c222f'
  function oval(x, y, w, h, color, tilt = 0) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, tilt, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
  }
  function path(d, fill, stroke, width) {
    const p = new Path2D(d)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(p)
    }
    if (stroke) {
      ctx.lineWidth = width
      ctx.strokeStyle = stroke
      ctx.stroke(p)
    }
    return p
  }
  function wash(x, y, w, h, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, w)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    oval(x, y, w, h, g)
  }
  function gradient(y, height, colors) {
    const g = ctx.createLinearGradient(0, y, 0, y + height)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.fillStyle = gradient(-106, 220, ['#f5c2ab','#ffe0cc','#ffe8d6','#ffe5cd'])
  ctx.fillRect(-140, -140, 280, 280)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side, 1)
    ctx.translate(52, 26)
    ctx.save()
    ctx.scale(1, 0.56)
    wash(14, 54, 43, 43, shy ? '#fa697acb' : '#ff7e8187')
    ctx.restore()
    for (let j = 0; j < 4; j++) {
      const x = 3 + j*5, y = 31 + Math.sin(j)*1.8
      path(`M${x} ${y} l-2 4`, null, '#d66e6f8a', 1.15)
    }
    oval(23, 28, 2.1, 1.15, '#fff6e1c7')

    const worried = sad || afraid || shy
    ctx.save()
    ctx.translate(0, afraid ? -5 : sleepy ? 6 : 0)
    path(worried ? 'M-20 -46 Q1 -33 22 -36 Q1 -30 -20 -43Z' :
      'M-21 -40 Q3 -55 23 -39 Q2 -49 -21 -37Z', '#875747')
    ctx.restore()
    const closed = laughing || still || blink > 0.8
    if (closed) {
      path(laughing ? 'M-23 5 Q-2 -24 24 0 L30 -2 Q24 6 18 3 Q-3 -12 -23 10Z' :
        'M-23 5 Q0 18 25 1 L31 1 Q26 8 21 7 Q0 22 -23 8Z', ink, ink, 1.2)
    } else {
      ctx.save()
      const open = (1 - blink) * (sleepy ? 0.44 : sad ? 0.76 : afraid ? 1.08 : happy ? 0.92 : 1)
      ctx.translate(0, (1 - open)*10)
      ctx.scale(1, open)
      const upper = sleepy || sad ? 'M-25 2 Q-23 -24 -8 -22 Q18 -18 25 0' :
        'M-25 1 C-24 -37 22 -38 25 0'
      const outline = upper + (happy ? ' Q25 18 18 20 Q0 14 -18 20 Q-25 14 -25 1Z' :
        ' Q25 26 0 26 Q-25 26 -25 1Z')
      path(upper, null, '#cc7b7880', 7)
      const eye = path(outline, gradient(-27, 45, ['#bd96a0','#f4dee0','#fffaf4']))
      ctx.save()
      ctx.clip(eye)
      ctx.scale(1, 1 / open)
      const gaze = shy ? -6 * side : afraid ? 3 * side : 0
      ctx.translate(gaze - 2, (shy ? 4 : sad ? 6 : -1) - (1 - open)*10)
      if (afraid) ctx.scale(0.82, 0.87)
      oval(0, 1, 20.6, 26, gradient(-20, 46, ['#22172f','#273750','#397d79']))
      oval(0, 1, 19, 24.7, gradient(-19, 44, ['#201a32','#20364c','#236976','#46c7aa','#c1f697']))
      for (let j = -7; j <= 7; j++) {
        const angle = j*0.19
        oval(15.6*Math.sin(angle), 20*Math.cos(angle), 0.56, 2.5 + Math.cos(j*7.4), '#cbffcc50', -angle)
      }
      oval(0, -2.2, 9.3, 14.5, gradient(-12, 28, ['#181528','#193349','#227e79']))
      path('M-16 10 Q-10 19 0 16 Q9 18 16 9 Q11 24 0 24 Q-11 24 -16 10', '#b5ffcd5f')
      oval(0, -12, 17, 7, '#a599f32a')
      oval(-6*side, -15, 6.2, 5.25, '#fffdf9', 0.38*side)
      oval(-12*side, -7, 1.7, 1.6, '#fffdffed')
      oval(11*side, 11, 2.7, 3.5, '#dbfffae3', 0.48*side)
      oval(6*side, 16, 1.12, 1.36, '#ffffff')
      ctx.restore()
      path(upper + (sleepy || sad ? ' Q28 11 22 17 Q26 5 22 0 Q15 -14 -8 -16 Q-22 -19 -25 2Z' :
        ' Q27 10 22 17 C28 -27 -17 -34 -25 1Z'), ink, ink, 1.6)
      path('M17 -16 Q22 -10 31 -15 Q29 -9 22 -7 L30 -8 Q28 -3 24 -1Z', ink)
      if (!sleepy && !sad) path('M-20 -23 Q-3 -39 12 -29', null, '#a7685d', 1.1)
      path('M18 20 Q22 18 24 14', null, '#865154', 1.1)
      ctx.restore()
      if (sad || afraid) {
        oval(14, 20, 9, 3.4, '#98e1f8a0', -0.28)
        oval(15, 19, 4.3, 1.45, '#ffffff', -0.2)
        if (sad && side > 0) {
          path('M20 22 C20 32 29 37 23 41 C13 45 17 32 20 22', '#ace1f3b0', '#81b2cb80', 0.6)
          oval(19, 37, 1.5, 2.3, '#ffffff')
        }
      }
    }
    ctx.restore()
  }
  oval(0, 52, 2.6, 1.6, '#c7796366')
  oval(-1.3, 49, 1.9, 1.05, '#fff9e9')
  ctx.save()
  ctx.translate(0, 77)
  if (wide || laughing || afraid || sleepy) {
    if (sleepy) ctx.scale(0.47, 0.55)
    const mouth = path(laughing ? 'M-19 -9 Q0 -5 19 -9 Q16 14 0 14 Q-15 14 -19 -9Z' :
      afraid ? 'M-12 5 Q-14 -9 0 -9 Q14 -9 12 5 Q10 9 0 6 Q-10 9 -12 5Z' :
      'M-16 0 C-16 -24 15 -22 16 -1 C17 23 -15 23 -16 0Z',
      gradient(-14, 30, ['#702e40','#d96c65','#f98774']), '#7e3841', 1.65)
    ctx.clip(mouth)
    oval(1, 13, 15.5, 10.7, '#ff9585')
    oval(-6, 7, 5, 1.4, '#ffbfaa')
    if (laughing) oval(0, -9, 18, 6, '#fff6e9')
  } else {
    path(sad ? 'M-9 2 Q0 -5 9 2' : shy ? 'M-9 0 Q-6 6 0 2 Q6 6 9 0' :
      happy ? 'M-15 -2 Q0 12 15 -2' : 'M-8 0 Q0 6 8 0', null, '#87454b', 2.15)
  }
  ctx.restore()
}

export function createFace(head) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  ctx.translate(512, 512)
  ctx.scale(1024 / 280, 1024 / 280)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const skin = paint('#ffffff', { map, roughness: 0.96, vertexColors: true })
  // Broad cheeks, a tiny nose and a rounded jaw. A planar UV keeps the
  // eyes in proportion as the lower face tapers into the chin.
  const jaw = [
    [-125, 0, 0, 55], [-119, 40, 38, 47], [-104, 75, 68, 34],
    [-83, 104, 89, 21], [-52, 121, 105, 10], [-5, 126, 113, 3],
    [45, 120, 106, 0], [90, 90, 81, 0], [122, 0, 0, 0],
  ]
  rings(head, skin, 64, 112, (t, a) => {
    const [y, w, d, z] = sample(jaw, t)
    const x = w * Math.sin(a), front = Math.cos(a)
    const nose = front > 0 ? 3.1*Math.exp(-((y+50)**2/70 + x*x/54)) : 0
    const shade = Math.min(1, Math.max(0, (y - 10) / 60 + Math.abs(x) / 300))
    return [x, y, z + d*front + nose, new Color('#ffffff').lerp(new Color('#ffd1bd'), shade)]
  })
  let last
  return (face, blink) => {
    const key = face + blink
    if (key === last) return
    paintFace(ctx, face, blink)
    map.needsUpdate = true
    last = key
  }
}
