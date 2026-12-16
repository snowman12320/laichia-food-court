export const stores = [
  {
    x: -4.35,
    name: '阿福牛肉麵',
    en: 'A-FU NOODLES',
    tint: '#f6744f',
    dark: '#be4130',
    light: '#ffdbc0',
  },
  {
    x: 0,
    name: '小熊咖哩屋',
    en: 'KUMA CURRY',
    tint: '#ffbf37',
    dark: '#a5551f',
    light: '#fff1b8',
  },
  {
    x: 4.35,
    name: '海味小食堂',
    en: 'UMI KITCHEN',
    tint: '#48b9b7',
    dark: '#19787e',
    light: '#d2f6e8',
  },
]
type Ctx = CanvasRenderingContext2D
function oval(c: Ctx, x: number, y: number, w: number, h: number, color: string, angle = 0) {
  c.beginPath()
  c.ellipse(x, y, w, h, angle, 0, 2 * Math.PI)
  c.fillStyle = color
  c.fill()
}
function rounded(c: Ctx, x: number, y: number, w: number, h: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function lettering(c: Ctx, text: string, x: number, y: number, size: number, color: string) {
  c.font = '900 ' + size + 'px "PingFang TC","Microsoft JhengHei",system-ui,sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(text, x, y)
}
// Each counter has its own hand-drawn material. These are generated once, not on every camera move.
function texture(w: number, h: number, draw: (c: Ctx) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  return canvas
}
function shopMaterials(i: number) {
  const s = stores[i]!
  const ivory = '#fff8e2',
    ink = '#543229'
  const sign = texture(900, 192, (c) => {
    c.fillStyle = s.dark
    c.fillRect(0, 0, 900, 192)
    rounded(c, 8, 6, 884, 175, 27, s.tint)
    rounded(c, 19, 15, 862, 156, 20, ivory)
    for (const x of [48, 852]) for (const y of [43, 143]) oval(c, x, y, 6, 6, s.dark)
    lettering(c, s.name.split('').join(' '), 505, 81, 80, s.dark)
    lettering(c, s.en.split('').join(' '), 505, 142, 24, s.dark)
    c.translate(133, 93)
    if (i === 0) {
      c.fillStyle = ink
      c.beginPath()
      c.moveTo(-67, -6)
      c.lineTo(67, -6)
      c.quadraticCurveTo(55, 54, 0, 54)
      c.quadraticCurveTo(-55, 54, -67, -6)
      c.fill()
      rounded(c, -30, 46, 60, 12, 4, ink)
      oval(c, 0, -7, 68, 20, s.dark)
      oval(c, 0, -9, 56, 12, '#ffbb47')
      rounded(c, -43, -20, 32, 16, 7, '#995439')
      for (const x of [-25, 0, 25]) {
        c.beginPath()
        c.moveTo(x, -32)
        c.bezierCurveTo(x + 14, -44, x - 12, -49, x, -61)
        c.strokeStyle = s.tint
        c.lineWidth = 7
        c.lineCap = 'round'
        c.stroke()
      }
      for (const x of [-14, 0, 14]) oval(c, x, 28, 4, 4, ivory)
    } else if (i === 1) {
      for (const x of [-43, 43]) {
        oval(c, x, -35, 24, 24, ink)
        oval(c, x, -35, 14, 14, s.tint)
      }
      oval(c, 0, 4, 63, 56, ink)
      oval(c, 0, 21, 31, 26, ivory)
      for (const x of [-24, 24]) oval(c, x, -6, 5, 6, ivory)
      oval(c, 0, 12, 11, 8, ink)
      c.lineWidth = 4
      c.strokeStyle = ink
      c.beginPath()
      c.arc(0, 21, 11, 0, Math.PI)
      c.stroke()
    } else {
      c.fillStyle = s.dark
      c.beginPath()
      c.moveTo(27, 0)
      c.lineTo(73, -37)
      c.lineTo(73, 37)
      c.fill()
      oval(c, -9, 0, 58, 41, s.dark)
      oval(c, -36, -8, 8, 8, ivory)
      oval(c, -35, -8, 4, 4, ink)
      for (const x of [-5, 12, 29]) oval(c, x, 2, 4, 17, s.tint, 0.25)
      for (const x of [-64, -38]) oval(c, x, -46, 7, 7, s.tint)
    }
  })
  const kitchen = texture(760, 420, (c) => {
    c.fillStyle = '#734833'
    c.fillRect(0, 0, 760, 420)
    for (let x = 0; x < 760; x += 38)
      for (let y = 0; y < 420; y += 32) {
        c.fillStyle = (x / 38 + y / 32) % 3 === 0 ? '#b16842' : '#bd7245'
        c.fillRect(x, y, 36, 30)
      }
    for (let j = 0; j < 4; j++) {
      const x = 56 + j * 165
      rounded(c, x, 40, 150, 133, 6, '#5a382c')
      rounded(c, x + 5, 45, 140, 122, 4, '#fff1c7')
      oval(c, x + 75, 99, 48, 31, '#eab979')
      oval(c, x + 75, 96, 48, 31, '#fffdfa')
      oval(c, x + 75, 96, 38, 23, j % 2 === 0 ? s.tint : '#ecaa3a')
      oval(c, x + 63, 94, 14, 11, ivory)
      oval(c, x + 63, 94, 8, 7, '#fc9834')
      oval(c, x + 93, 90, 6, 11, '#58995b', j * 0.41)
      rounded(c, x + 39, 137, 73, 8, 3, '#995639')
    }
    for (const x of [0, 470]) {
      rounded(c, x, 253, 305, 18, 3, '#77462e')
      for (let j = 0; j < 6; j++) {
        rounded(c, x + 28 + j * 40, 204, 29, 49, 6, [s.light, '#f9bf58', '#bd3327'][j % 3]!)
        rounded(c, x + 32 + j * 40, 193, 20, 13, 4, ink)
      }
    }
    const g = c.createLinearGradient(0, 0, 0, 420)
    g.addColorStop(0, '#45201844')
    g.addColorStop(0.6, '#ffcf8400')
    g.addColorStop(1, '#52262188')
    c.fillStyle = g
    c.fillRect(0, 0, 760, 420)
  })
  return { sign, kitchen }
}
import { tables, pots } from './nav'
export type Patch = [number, number, number, number]
export function atlas() {
  let seed = 4892
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  return texture(2048, 2048, (c) => {
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 2048, 2048)
    c.save()
    c.scale(32, 32)
    c.translate(16, 16)
    c.fillStyle = '#c4af91'
    c.fillRect(-16, -16, 32, 32)
    for (let i = -16; i < 16; i++)
      for (let j = -16; j < 16; j++) {
        c.fillStyle = ['#ded7c8', '#e4ded3', '#e2ddcf', '#e4dacd'][Math.floor(rand() * 4)]!
        c.fillRect(i, j, 0.978, 0.978)
      }
    rounded(c, -9.32, -9.1, 18.64, 18.2, 1, '#b47f50')
    rounded(c, -9.19, -8.97, 18.38, 17.94, 0.9, '#f4c58d')
    c.save()
    c.clip()
    for (let i = 0; i < 60; i++)
      for (let j = -5; j <= 5; j++) {
        c.fillStyle = ['#bc9166', '#cdab82', '#d6b58f', '#cba379'][Math.floor(rand() * 4)]!
        c.fillRect(j * 2.15 + (i % 2) * 1.075, -9.1 + i * 0.31, 2.13, 0.29)
      }
    c.restore()
    for (let k = 0; k < 4; k++) {
      c.rotate(Math.PI / 2)
      c.fillStyle = '#d1b694'
      c.fillRect(-16, -13.94, 32, 0.075)
      c.fillStyle = '#faf6de'
      c.fillRect(-16, -13.83, 32, 0.095)
      const fade = c.createLinearGradient(0, -16, 0, -13.35)
      fade.addColorStop(0, '#6a402485')
      fade.addColorStop(1, '#6a402400')
      c.fillStyle = fade
      c.fillRect(-16, -16, 32, 2.65)
    }
    c.save()
    for (let k = 0; k < 4; k++) {
      c.rotate(Math.PI / 2)
      for (let j = -14; j < 16; j += 3) {
        const g = c.createRadialGradient(j, -11.55, 0.1, j, -11.55, 1.8)
        g.addColorStop(0, '#ffffdd91')
        g.addColorStop(1, '#fff6df00')
        c.fillStyle = g
        c.fillRect(j - 1.8, -13.35, 3.6, 3.6)
      }
    }
    for (let k = 0; k < 24000; k++) {
      c.fillStyle = k % 2 ? '#7b695524' : '#ffffee36'
      c.fillRect(rand() * 32 - 16, rand() * 32 - 16, rand() * 0.083, rand() * 0.073)
    }
    c.restore()
    function shadow(x: number, z: number, w: number, h: number, dark: string) {
      c.save()
      c.translate(x, z)
      c.scale(w, h)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, dark)
      g.addColorStop(1, '#59270300')
      c.fillStyle = g
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    for (const { x, z } of tables) {
      shadow(x + 0.1, z + 0.12, 1.66, 2.04, '#6e361078')
      shadow(x, z, 0.65, 0.55, '#592513ae')
      for (const d of [-1, 1]) shadow(x, z + d * 0.88, 0.99, 0.45, '#5a321685')
    }
    for (const p of pots) shadow(p.x, p.z, 1.18, 1.1, '#59300bab')
    c.restore()
    stores.forEach((s, i) => {
      const { sign, kitchen } = shopMaterials(i)
      c.drawImage(sign, 1030, i * 208)
      c.drawImage(kitchen, 1040, 636 + i * 432)
    })
    // Dense, layered planted panels. Alternate the leaf direction and tone by patch.
    c.save()
    c.beginPath()
    c.rect(0, 1040, 1020, 570)
    c.clip()
    c.fillStyle = '#152e24'
    c.fillRect(0, 1040, 1020, 570)
    const leaves = [
      '#0e3429',
      '#184434',
      '#375938',
      '#496e39',
      '#51773d',
      '#7f9945',
      '#9eaf60',
      '#b4bc6b',
    ]
    for (let i = 0; i < 510; i++) {
      const x = rand() * 1040,
        y = rand() * 620 + 1020
      const band =
        1.7 * Math.sin(0.015 * x + Math.cos(y * 0.02)) + 0.86 * Math.cos(0.034 * y - 0.009 * x)
      for (let j = 0; j < 22; j++) {
        const angle = rand() * Math.PI * 2,
          len = 12 + rand() * 28
        const u = x + Math.sin(angle) * rand() * 46,
          v = y + Math.cos(angle) * rand() * 46
        c.save()
        c.translate(u, v)
        c.rotate(angle)
        const tone = Math.max(0, Math.min(7, Math.floor(1 + band + rand() * 4.6)))
        c.beginPath()
        c.moveTo(0, 0)
        c.quadraticCurveTo(-len * 0.41, -len * 0.55, 0, -len)
        c.quadraticCurveTo(len * 0.49, -len * 0.45, 0, 0)
        c.fillStyle = leaves[tone]!
        c.fill()
        c.fillStyle = '#f5ffd92e'
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(0, -len)
        c.lineTo(2, -len * 0.47)
        c.fill()
        c.restore()
      }
    }
    const wash = c.createLinearGradient(0, 1040, 0, 1610)
    wash.addColorStop(0, '#18231688')
    wash.addColorStop(0.25, '#fffab322')
    wash.addColorStop(1, '#01180d77')
    c.fillStyle = wash
    c.fillRect(0, 1040, 1020, 570)
    c.restore()
    for (let i = 0; i < 4; i++) {
      rounded(c, i * 250, 1656, 240, 120, 14, '#0f665b')
      lettering(c, 'T0' + (i + 1), i * 250 + 120, 1716, 80, '#fff4d2')
    }
    rounded(c, 0, 1800, 1000, 216, 20, '#105347')
    lettering(c, '晴 光 食 堂    /    B 1', 500, 1878, 78, '#fff8d5')
    lettering(c, 'S U N L I T    •    F O O D   H A L L', 500, 1960, 36, '#ffcb7d')
  })
}
