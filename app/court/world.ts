import { stores, type Patch } from './art'
import { half, pi, tables, pots, type Walker } from './nav'
type V = [number, number, number]
const colors = new Map<string, V>()
function rgb(color: string): V {
  let t = colors.get(color)
  if (!t) {
    const h = parseInt(color.slice(1), 16)
    t = [h >> 16, (h >> 8) & 255, h & 255]
    colors.set(color, t)
  }
  return t
}
const white = '#ffffff',
  cream = '#fff4da',
  wood = '#c27744',
  tan = '#f3be7d',
  dark = '#4c3732',
  steel = '#344949',
  gold = '#ffb236',
  mint = '#138679',
  red = '#ed6540'
export class Mesh {
  data: number[] = []
  private x = 0
  private y = 0
  private z = 0
  private cos = 1
  private sin = 0
  pose(x = 0, y = 0, z = 0, a = 0) {
    this.x = x
    this.y = y
    this.z = z
    this.cos = Math.cos(a)
    this.sin = Math.sin(a)
  }
  point(p: V, col: V, b: number, u = -2048, v = -2048) {
    const [x, y, z] = p
    this.data.push(
      this.x + x * this.cos + z * this.sin,
      this.y + y,
      this.z - x * this.sin + z * this.cos,
      (col[0] * b) / 255,
      (col[1] * b) / 255,
      (col[2] * b) / 255,
      u / 2048,
      v / 2048,
    )
  }
  quad(a: V, b: V, c: V, d: V, color: string, light = 1, uv?: Patch) {
    const col = rgb(color),
      [u, v, w, h] = uv || [-2048, -2048, 0, 0]
    this.point(a, col, light, u, v)
    this.point(b, col, light, u + w, v)
    this.point(c, col, light, u + w, v + h)
    this.point(a, col, light, u, v)
    this.point(c, col, light, u + w, v + h)
    this.point(d, col, light, u, v + h)
  }
  poster(x: number, y: number, z: number, w: number, h: number, patch: Patch) {
    this.quad(
      [x - w / 2, y + h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x - w / 2, y - h / 2, z],
      white,
      1,
      patch,
    )
  }
  box(x: number, y: number, z: number, w: number, h: number, l: number, color: string) {
    const a = x - w / 2,
      b = x + w / 2,
      c = y - h / 2,
      d = y + h / 2,
      e = z - l / 2,
      f = z + l / 2
    this.quad([a, d, e], [b, d, e], [b, d, f], [a, d, f], color, 1.045)
    this.quad([a, c, f], [b, c, f], [b, c, e], [a, c, e], color, 0.66)
    this.quad([a, d, f], [b, d, f], [b, c, f], [a, c, f], color, 0.95)
    this.quad([b, d, e], [a, d, e], [a, c, e], [b, c, e], color, 0.83)
    this.quad([a, d, e], [a, d, f], [a, c, f], [a, c, e], color, 0.76)
    this.quad([b, d, f], [b, d, e], [b, c, e], [b, c, f], color, 0.875)
  }
  drum(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: string,
    top = r,
    n = 10,
    depth = 1,
  ) {
    let a: V = [x + r, y - h / 2, z],
      b: V = [x + top, y + h / 2, z]
    const col = rgb(color)
    for (let j = 1; j <= n; j++) {
      const u = (j * 2 * pi) / n,
        s = Math.sin(u),
        c = Math.cos(u)
      const A: V = [x + r * c, y - h / 2, z + r * s * depth],
        B: V = [x + top * c, y + h / 2, z + top * s * depth]
      this.quad(b, B, A, a, color, 0.84 + 0.14 * Math.sin(u + 0.4))
      this.point(b, col, 1.07)
      this.point(B, col, 1.07)
      this.point([x, y + h / 2, z], col, 1.07)
      a = A
      b = B
    }
  }
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, color: string, n = 8) {
    const col = rgb(color),
      rings = 4
    for (let k = 0; k < rings; k++) {
      const v = -half + (pi * k) / rings,
        V = v + pi / rings
      const p = (t: number, u: number): V => [
        x + rx * Math.cos(t) * Math.cos(u),
        y + ry * Math.sin(t),
        z + rz * Math.cos(t) * Math.sin(u),
      ]
      for (let j = 0; j < n; j++) {
        const u = (2 * pi * j) / n,
          U = u + (2 * pi) / n
        const h = 0.86 + 0.18 * Math.sin(v + pi / 8) + 0.095 * Math.sin(u + 0.7)
        const a = p(v, u),
          b = p(v, U),
          c = p(V, U),
          d = p(V, u)
        if (k > 0) {
          this.point(a, col, h)
          this.point(b, col, h)
          this.point(c, col, h)
        }
        if (k < rings - 1) {
          this.point(a, col, h)
          this.point(c, col, h)
          this.point(d, col, h)
        }
      }
    }
  }

  // Tapered segment in the local walking plane, with a constant radius around each joint.
  segment(
    x: number,
    y: number,
    z: number,
    Y: number,
    Z: number,
    r: number,
    R: number,
    color: string,
  ) {
    const len = Math.hypot(Y - y, Z - z),
      cy = (Y - y) / len,
      cz = (Z - z) / len
    const point = (angle: number, end: boolean): V => {
      const rad = end ? R : r,
        d = rad * Math.sin(angle)
      return [x + rad * Math.cos(angle), (end ? Y : y) - cz * d, (end ? Z : z) + cy * d]
    }
    for (let i = 0; i < 10; i++) {
      const a = (i * pi) / 5,
        b = a + pi / 5
      this.quad(
        point(a, false),
        point(b, false),
        point(b, true),
        point(a, true),
        color,
        0.91 + 0.12 * Math.sin(a + 0.64),
      )
    }
  }
}

function planter(m: Mesh, x: number, z: number, w: number, y: number) {
  m.box(x, y, z, w, 0.28, 0.51, '#273731')
  m.box(x, y + 0.14, z, w + 0.022, 0.04, 0.528, '#bc925b')
  for (let j = 0; j < Math.floor(w * 7.8); j++) {
    const k = x - w * 0.48 + j * 0.125
    const r = 0.14 + 0.052 * Math.sin(k * 5 + j)
    const c = ['#496437', '#7f9951', '#366044', '#8aa649', '#375b37'][j % 5]!
    m.ball(k, y + 0.19 + r * 0.57, z + Math.sin(j * 2) * 0.146, r, r * 1.65, r * 1.23, c, 5)
    if (j % 3 === 1) m.ball(k, y + 0.073, z + 0.263, r * 0.54, r * 1.56, r * 0.54, c, 5)
  }
}
function column(m: Mesh, x: number, z: number) {
  m.box(x, 2.15, z, 0.68, 4.3, 0.7, '#674932')
  for (let j = -2; j <= 2; j++) {
    for (let side of [-1, 1]) {
      m.box(x + j * 0.142, 2.16, z + side * 0.355, 0.112, 4.23, 0.034, '#b88c5e')
      m.box(x + side * 0.353, 2.16, z + j * 0.142, 0.033, 4.23, 0.112, '#be966e')
    }
  }
  m.box(x, 0.13, z, 0.793, 0.26, 0.796, '#423830')
  m.box(x, 3.82, z, 0.795, 0.08, 0.795, '#fff5ce')
}
function lamp(m: Mesh, x: number, z: number, y: number, r: number) {
  m.box(x, (4.46 + y) / 2, z, 0.017, 4.46 - y, 0.017, '#292829')
  m.drum(x, y + 0.16, z, r * 0.25, 0.193, '#b58040', r * 0.25, 10)
  m.ball(x, y, z, r, r, r, '#fff3cb', 12)
}
function stall(m: Mesh, i: number) {
  const s = stores[i]!
  m.pose(0, 0, 0, [0, -half, half][i])
  m.box(0, 2.12, -15.85, 10.64, 4.24, 0.34, '#322a24')
  m.poster(0, 1.75, -15.66, 9.25, 2.72, [1042, 638 + i * 432, 756, 416])
  m.box(0, 3.45, -15.28, 10.5, 1.29, 1.03, '#292722')
  m.poster(0, 3.425, -14.749, 5.22, 1.12, [1031, i * 208 + 1, 898, 190])
  m.box(0, 2.8, -14.66, 10.55, 0.068, 0.36, '#fff4c6')
  for (const side of [-1, 1]) {
    column(m, side * 5.17, -15)
    for (let j = 0; j < 12; j++)
      m.box(side * (2.77 + j * 0.194), 3.46, -14.73, 0.109, 1.17, 0.122, '#a57c4d')
  }
  m.box(0, 0.51, -14.82, 9.56, 1.02, 0.79, wood)
  m.box(0, 0.13, -14.8, 9.7, 0.26, 0.87, s.dark)
  for (let j = -22; j <= 22; j++) m.box(j * 0.212, 0.59, -14.42, 0.158, 0.74, 0.09, tan)
  m.box(0, 1.04, -14.83, 9.76, 0.14, 1.05, cream)
  for (const x of [-3, 0, 3]) {
    lamp(m, x + 0.8, -15.13, 2.52, 0.126)
    m.drum(x, 1.32, -15.34, 0.29, 0.64, cream, 0.24)
    m.box(x, 1.341, -15.09, 0.272, 0.335, 0.048, s.tint)
    for (const d of [-1, 1]) m.ball(x + 0.234 * d, 1.272, -15.075, 0.093, 0.107, 0.13, '#ffc898')
    m.ball(x, 1.84, -15.34, 0.27, 0.29, 0.26, '#ffc08b')
    for (const side of [-1, 1]) m.ball(x + side * 0.102, 1.86, -15.09, 0.024, 0.035, 0.02, dark, 5)
    m.drum(x, 2.1, -15.34, 0.29, 0.205, cream, 0.32)
    m.drum(x, 2.02, -15.34, 0.295, 0.06, s.tint)
    for (let k = 0; k < 3; k++) {
      m.drum(x + 0.53 + k * 0.28, 1.2, -14.65, 0.089, 0.19, cream, 0.145)
      m.drum(x + 0.53 + k * 0.28, 1.305, -14.65, 0.12, 0.035, [gold, red, mint][k]!)
    }
  }
  m.box(-1.32, 1.32, -14.66, 0.8, 0.48, 0.13, steel)
  m.box(-1.32, 1.32, -14.58, 0.71, 0.37, 0.04, '#84ded5')
}
function table(m: Mesh, i: number) {
  const t = tables[i]!,
    small = !!t.reserved && t.reserved <= 2
  m.pose(t.x, 0, t.z)
  const color = ['#87664a', '#99724d', '#b4875c', '#a67e54'][i % 4]!
  m.drum(0, 0.055, 0, 0.38, 0.11, steel, 0.33, 8)
  m.box(0, 0.44, 0, 0.16, 0.87, 0.16, steel)
  m.box(0, 0.85, 0, small ? 1.06 : 1.62, 0.13, 1.07, wood)
  m.box(0, 0.935, 0, small ? 1.09 : 1.66, 0.07, 1.1, '#f4ecd7')
  for (const side of [-1, 1]) {
    for (const x of small ? [0] : [-0.4, 0.4]) {
      const z = side * 0.89
      for (const j of [-1, 1]) m.box(x + j * 0.227, 0.231, z, 0.058, 0.46, 0.36, wood)
      m.box(x, 0.495, z, 0.57, 0.114, 0.55, color)
      m.box(x, 0.78, z + 0.24 * side, 0.56, 0.55, 0.088, color)
      m.box(x, 1.068, z + 0.24 * side, 0.58, 0.07, 0.105, tan)
    }
  }
  if (t.reserved) {
    m.box(0, 1.22, 0, 0.052, 0.53, 0.052, steel)
    m.box(0, 1.55, 0, 0.76, 0.395, 0.07, mint)
    for (const dir of [0, pi]) {
      m.pose(t.x, 0, t.z, dir)
      m.poster(0, 1.55, 0.04, 0.76, 0.385, [(t.reserved - 1) * 250 + 1, 1657, 238, 118])
    }
    m.pose(t.x, 0, t.z)
  } else {
    m.drum(0, 1.05, 0, 0.077, 0.16, cream, 0.118, 6)
    m.ball(0, 1.225, 0, 0.14, 0.16, 0.13, '#67944c', 5)
  }
  if (i === 13 || i === 16 || i === 20) {
    const side = i % 2 ? 1 : -1,
      x = -0.4,
      z = 0.875 * side
    m.box(x, 0.87, z, 0.47, 0.65, 0.32, ['#e28461', '#408b89', '#f5bc41', '#63799e'][i % 4]!)
    m.ball(x, 1.42, z, 0.26, 0.284, 0.25, '#ffbe90', 7)
    m.ball(x, 1.56, z + side * 0.052, 0.296, 0.248, 0.28, i % 5 === 0 ? '#955a3a' : '#463337', 7)
    for (const d of [-1, 1]) {
      m.box(x + d * 0.24, 1.021, z - side * 0.214, 0.128, 0.132, 0.45, '#f5ad7a')
      m.box(x + d * 0.096, 1.43, z - side * 0.235, 0.034, 0.048, 0.028, dark)
    }
    m.drum(x, 1.036, 0.32 * side, 0.12, 0.14, cream, 0.205, 8)
    m.drum(x, 1.12, 0.32 * side, 0.177, 0.043, red, 0.17, 8)
  }
}
export function buildWorld() {
  const m = new Mesh()
  m.quad([-16, 0, -16], [16, 0, -16], [16, 0, 16], [-16, 0, 16], white, 1, [1, 1, 1022, 1022])
  for (let i = 0; i < 4; i++) {
    m.pose(0, 0, 0, i * half)
    m.box(0, 2.3, -16.24, 32.4, 4.6, 0.44, '#b28759')
    for (const side of [-1, 1]) {
      const x = side * 10.68
      m.box(x, 1.98, -15.85, 9.15, 3.48, 0.21, '#362f20')
      m.poster(x, 2.02, -15.71, 8.92, 3.26, [3, 1043, 1010, 560])
      for (let j = -2; j <= 2; j++)
        m.box(x + j * 1.79, 2.035, -15.68, 0.052, 3.34, 0.062, '#302920')
      m.box(x, 3.77, -15.58, 9.45, 0.089, 0.51, '#ffedbd')
      for (let j = 0; j <= 1; j++) column(m, x + (j - 0.5) * 9.35, -15.5)
      // Standing ledges on the perimeter.
      m.box(x, 1.08, -15.12, 8.32, 0.085, 0.76, '#fef6e6')
      m.box(x, 0.975, -15.34, 8.28, 0.13, 0.27, '#916840')
      for (let j = -3; j <= 3; j++) {
        m.box(x + j * 1.22, 0.54, -15.2, 0.06, 1, 0.38, steel)
        m.drum(x + j * 1.22, 0.37, -14.423, 0.057, 0.74, steel)
        m.drum(x + j * 1.22, 0.04, -14.423, 0.235, 0.079, steel)
        m.drum(x + j * 1.22, 0.767, -14.423, 0.235, 0.095, '#c29161', 0.23, 12)
      }
    }
    for (let j = -15; j <= 15; j += 3) {
      m.box(j, 4.23, -11.6, 0.093, 0.26, 8.8, '#2a2724')
      m.box(j, 4.04, -11.19, 0.061, 0.11, 4.66, '#fff7d6')
    }
    m.box(0, 4.13, -13.54, 32, 0.2, 0.124, '#392f28')
    m.box(0, 4.04, -13.54, 32, 0.05, 0.146, '#ffe5ab')
  }
  m.pose(0, 0, 0, pi)
  m.box(0, 2.03, -15.7, 11.9, 4.06, 0.51, '#132f29')
  m.poster(0, 3.28, -15.4, 6.22, 1.36, [2, 1801, 995, 212])
  for (const side of [-1, 1]) {
    column(m, side * 4.84, -15.1)
    m.box(side * 2.33, 1.27, -15.32, 4.38, 2.54, 0.12, '#886241')
    for (let j = 0; j < 22; j++)
      m.box(side * (0.23 + j * 0.2), 1.27, -15.18, 0.105, 2.49, 0.18, '#c09971')
    planter(m, side * 2.53, 0.0 - 14.78, 3.32, 0.41)
  }
  for (let i = 0; i < 3; i++) stall(m, i)
  m.pose()
  m.box(0, 4.65, 0, 33, 0.32, 33, '#393530')
  for (let j = -18; j <= 18; j++) {
    m.box(j * 0.485, 4.25, 0, 0.32, 0.28, 17.4, '#926744')
    m.box(j * 0.485, 4.103, 0, 0.32, 0.021, 17.4, '#deb687')
    if (j % 5 === 0) m.box(j * 0.485, 4.073, 0, 0.062, 0.056, 17.24, '#fff1c4')
  }
  for (let j = -2; j <= 2; j++) m.box(0, 4.01, j * 4.31, 18, 0.18, 0.118, '#222625')
  for (const x of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]) {
    for (const z of [-6.525, -2.175, 2.175, 6.525]) {
      lamp(m, x, z, 2.54, 0.207)
    }
  }
  for (const x of [-6.03, 0, 6.03])
    for (const z of [-4.35, 4.35]) {
      planter(m, x, z, 4.63, 2.56)
      for (const d of [-1, 1]) m.box(x + 2.12 * d, 3.3, z, 0.061, 1.6, 0.06, '#212725')
    }
  for (const p of pots) column(m, p.x, p.z)
  tables.forEach((_, i) => table(m, i))
  return new Float32Array(m.data)
}
// Articulated walker. The arms counter-swing against the legs, feet lift during recovery.
export function actor(p: Walker) {
  const m = new Mesh()
  const s = Math.sin(p.step),
    skin = '#ffc196',
    hair = '#452d2b',
    coat = '#ff884f',
    denim = '#274568'
  m.pose(p.x, 0, p.z, -p.angle)
  m.drum(0.04, 0.009, 0.035, 0.388, 0.009, '#c2a683', 0.388, 16, 0.69)
  m.drum(0, 0.016, 0, 0.31, 0.01, '#aa8b70', 0.31, 16, 0.56)
  m.pose(p.x, 0.025 * Math.abs(s), p.z, -p.angle)
  m.drum(0, 0.94, 0, 0.32, 0.59, coat, 0.23, 10, 0.67)
  m.drum(0, 0.68, 0, 0.32, 0.07, cream, 0.32, 10, 0.67)
  m.drum(0, 1.245, 0, 0.14, 0.17, skin)
  m.ball(0, 1.49, 0, 0.278, 0.308, 0.263, skin, 12)
  m.ball(0, 1.59, 0.056, 0.305, 0.286, 0.285, hair, 12)
  m.ball(0, 1.56, 0.32, 0.133, 0.135, 0.117, gold, 9)
  m.ball(0, 1.445, 0.41, 0.15, 0.225, 0.16, hair, 9)
  m.drum(0, 1.74, 0, 0.336, 0.17, '#f55436', 0.23, 14)
  m.ball(0, 1.68, -0.232, 0.302, 0.043, 0.262, '#ff7145')
  m.box(0, 1.73, 0.325, 0.22, 0.064, 0.045, cream)
  for (const d of [-1, 1]) {
    m.ball(0.109 * d, 1.477, -0.24, 0.029, 0.038, 0.022, dark)
    m.ball(0.272 * d, 1.44, 0, 0.048, 0.064, 0.056, skin)
    const swing = d * s
    const recovery = p.step === 0 ? 0 : Math.max(0, -d * Math.cos(p.step))
    const footZ = swing * 0.288,
      ankle = 0.18 + recovery * 0.134
    const kneeY = (ankle + 0.695) * 0.5 + 0.016,
      kneeZ = footZ * 0.5 - 0.038 - recovery * 0.133
    m.segment(0.14 * d, 0.695, 0, kneeY, kneeZ, 0.139, 0.115, denim)
    m.ball(0.14 * d, kneeY, kneeZ, 0.115, 0.113, 0.115, denim)
    m.segment(0.14 * d, kneeY, kneeZ, ankle, footZ, 0.114, 0.096, denim)
    m.ball(0.14 * d, ankle - 0.037, footZ - 0.05, 0.127, 0.113, 0.203, white)
    m.box(0.14 * d, ankle - 0.12, footZ - 0.052, 0.227, 0.069, 0.343, red)
    m.box(0.14 * d, ankle - 0.042, footZ + 0.133, 0.096, 0.055, 0.03, red)
    const shoulder = d * 0.311,
      elbow = 0.925 + 0.038 * swing * swing,
      hand = 0.718 + 0.072 * swing * swing
    m.ball(shoulder, 1.138, 0, 0.13, 0.125, 0.13, coat)
    m.segment(shoulder, 1.138, 0, elbow, 0.035 - swing * 0.12, 0.129, 0.108, coat)
    m.ball(shoulder, elbow, 0.035 - swing * 0.12, 0.108, 0.107, 0.108, coat)
    m.segment(
      shoulder,
      elbow,
      0.035 - swing * 0.12,
      hand,
      -0.07 - swing * 0.275,
      0.109,
      0.091,
      coat,
    )
    m.ball(shoulder, hand - 0.06, -0.07 - swing * 0.275, 0.095, 0.105, 0.098, skin)
    m.box(0.185 * d, 1.11, 0.152, 0.054, 0.28, 0.075, mint)
  }
  m.box(0, 0.989, 0.219, 0.438, 0.478, 0.228, '#08635a')
  m.box(0, 0.918, 0.359, 0.361, 0.196, 0.085, '#139586')
  m.box(0, 1.093, 0.34, 0.123, 0.085, 0.03, cream)
  m.ball(0, 1.099, 0.369, 0.027, 0.029, 0.007, red)
  m.ball(0, 1.099, 0.377, 0.011, 0.011, 0.006, cream)
  m.box(0, 1.067, 0.366, 0.079, 0.019, 0.016, mint)
  return new Float32Array(m.data)
}
