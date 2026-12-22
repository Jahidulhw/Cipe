import { noise, printed } from './kit.js'

// An original sheet of die-cut stickers. Positions use the glass dimensions
// so the art stays on its surface as the reflected room moves behind it.
export function mirrorPrint() {
  return printed(2048, 2048, (ctx, w, h) => {
    const rand = noise(2497)
    const ink = '#252036', gold = '#ffc64f', cream = '#fff1cb'
    const red = '#dd382e', teal = '#27887d'
    function disk(x, y, r, color) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    function path(shape, color, width = 0) {
      const curve = new Path2D(shape)
      if (width) {
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.stroke(curve)
      } else {
        ctx.fillStyle = color
        ctx.fill(curve)
      }
    }
    function star(x, y, r, color) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(r, r)
      path('M0 -1 L.22 -.23 1 0 .22 .23 0 1 -.22 .23 -1 0 -.22 -.23Z', color)
      ctx.restore()
    }
    ctx.lineJoin = ctx.lineCap = 'round'
    // A few faint wipe traces and flecks concentrate at the edges.
    for (let i = 0; i < 3500; i++) {
      const x = rand() * w, y = rand() * h
      const edge = Math.min(x, y, w - x, h - y)
      disk(x, y, 0.25 + 1.5 * rand() ** 4, edge < 150 ? '#efe7d832' : '#ffffff14')
    }
    for (let i = 0; i < 47; i++) {
      ctx.strokeStyle = '#ece9e707'
      ctx.lineWidth = 1 + rand() * 3
      ctx.beginPath()
      ctx.arc(390, 783, 382 + rand() * 54, 2.65 + rand() * 0.3, 3.63 + 0.28 * rand())
      ctx.stroke()
    }
    // Overlapping thumb smears, with broken ridges catching a little light.
    for (const [x, y, angle] of [[148, 1350, -0.42], [185, 1305, -0.28], [1720, 833, 0.52], [1831, 1332, 0.21]]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.scale(0.71, 1)
      const haze = ctx.createRadialGradient(0, 0, 4, 0, 0, 54)
      haze.addColorStop(0, '#fff3dc0b')
      haze.addColorStop(1, '#fff3dc00')
      disk(0, 0, 54, haze)
      ctx.strokeStyle = '#fffbeb12'
      ctx.lineWidth = 1.4
      for (let i = 5; i < 44; i += 3.1) {
        ctx.beginPath()
        ctx.arc(0, i * 0.2, i, 1.9 + rand(), 6.5 + rand())
        ctx.stroke()
      }
      ctx.restore()
    }
    function sticker(x, y, scale, angle, draw) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.scale(scale, scale)
      draw()
      ctx.restore()
    }

    sticker(1901, 556, 1.24, 0.09, () => {
      const pose = 'M-53 -12 Q-74 -29 -60 -45 Q-43 -78 -17 -55 L-1 -52 -5 -41 -1 -35 -8 -25 11 -21 20 -33 33 -34 25 -15 9 -7 1 2 24 16 62 38 72 39 78 49 65 50 23 31 -14 18 -51 25 -41 33 -52 39 Q-92 19 -49 7 L-29 0 -26 -14 -44 -9Z'
      path(pose, cream, 9)
      path(pose, ink)
      path('M-59 -9 Q-76 -38 -49 -56 Q-30 -70 -2 -51 L-22 -43 -3 -43 Q-22 -30 -49 -32 L-40 -25 Q-56 -27 -59 -9Z', gold)
      path('M-57 -32 Q-50 -56 -20 -54 L-39 -44 -21 -46Z', cream)
      path('M-24 -33 L-5 -37 -12 -21 -21 -22Z', '#ffc696')
      path('M-40 -15 L-22 -23 -9 -20 -25 -11Z', red)
      path('M-22 0 Q-8 8 24 25 L57 42', gold, 3)
      path('M-18 13 Q-71 9 -55 27', '#907644', 3)
      star(18, -28, 12, gold)
      star(17, -28, 6, '#fff')
      disk(-11, -31, 2, ink)
    })

    sticker(1910, 1002, 1.09, -0.22, () => {
      // A little winged beetle with a green crest.
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.scale(s, 1)
        const wing = 'M3 -4 Q79 -33 55 14 L24 41 2 22Z'
        path(wing, cream, 11)
        path(wing, '#78332c')
        path('M8 -4 Q67 -25 49 12 L22 38 12 22Z', red)
        disk(34, 8, 6, ink)
        disk(25, 22, 4, ink)
        path('M8 -15 Q31 -69 59 -44', cream, 12)
        path('M8 -15 Q31 -69 59 -44', ink, 5)
        ctx.restore()
      }
      disk(0, -16, 29, cream)
      disk(0, -16, 25, teal)
      path('M-16 -26 L-11 -66 0 -48 16 -66 15 -26Z', cream, 6)
      path('M-16 -26 L-11 -66 0 -48 16 -66 15 -26Z', '#719739')
      disk(0, 7, 20, ink)
      path('M-14 1 L0 6 14 1 7 13 -7 13Z', gold)
      star(0, -18, 12, cream)
    })

    sticker(1928, 1209, 0.87, 0.15, () => {
      disk(0, 0, 44, cream)
      disk(0, 0, 38, '#b75021')
      path('M-2 30 Q-45 15 -14 -17 L-12 1 3 -34 Q43 6 16 25Z', red)
      path('M0 27 Q-21 21 3 -9 Q20 23 0 27Z', gold)
    })

    sticker(1916, 1457, 1.08, 0.09, () => {
      const robe = 'M-18 -40 L-39 -55 -43 -43 -30 -19 -11 -9 Q-9 36 -47 48 Q-15 63 0 53 Q17 61 49 46 Q16 33 11 -8 L34 -19 44 -47 32 -55 13 -40Z'
      path(robe, cream, 9)
      path(robe, '#8d5820')
      path('M-4 -11 Q-8 42 -32 47 L3 50 0 30 13 49 34 46 Q9 28 8 -11Z', gold)
      disk(0, -29, 22, teal)
      path('M-20 -40 L-15 -62 -1 -48 13 -62 19 -41Z', gold)
      star(0, -27, 11, cream)
    })

    sticker(1924, 1655, 0.95, 0.23, () => {
      disk(0, 0, 56, cream)
      disk(0, 0, 49, ink)
      path('M0 -48 A48 48 0 0 0 0 48 C36 39 31 8 0 0 C-32 -12 -23 -43 0 -48Z', red)
      star(0, -24, 14, '#cde5f5')
      star(0, 24, 14, gold)
    })
  })
}
