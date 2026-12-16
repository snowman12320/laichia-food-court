export const pi = Math.PI,
  half = pi / 2,
  lane = 11.45,
  limit = 13.85
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const delta = (v: number) => Math.atan2(Math.sin(v), Math.cos(v))
export type Point = { x: number; z: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const shops = [
  { x: 0, z: -15 },
  { x: 15, z: 0 },
  { x: -15, z: 0 },
]
export const tables = Array.from({ length: 24 }, (_, i) => ({
  x: ((i % 6) - 2.5) * 3,
  z: (Math.floor(i / 6) - 1.5) * 4.35,
  reserved: i >= 1 && i <= 4 ? i : 0,
}))
export const pots = [-1, 1].flatMap((k) => [-1, 1].map((j) => ({ x: k * 8.65, z: j * 8.38 })))
export function canWalk(x: number, z: number) {
  if (Math.max(Math.abs(x), Math.abs(z)) > limit) return false
  if (Math.abs(x) > 9.55 || Math.abs(z) > 9.55) return true
  for (const t of tables)
    if (
      Math.abs(x - t.x) < (t.reserved && t.reserved <= 2 ? 0.9 : 1.04) &&
      Math.abs(z - t.z) < 1.57
    )
      return false
  return !pots.some((p) => Math.hypot(p.x - x, p.z - z) < 0.85)
}
export function slide(p: Point, dx: number, dz: number) {
  if (canWalk(p.x + dx, p.z)) p.x += dx
  if (canWalk(p.x, p.z + dz)) p.z += dz
}
export function clear(a: Point, b: Point) {
  const n = Math.ceil(distance(a, b) * 10)
  for (let j = 1; j <= n; j++)
    if (!canWalk(a.x + ((b.x - a.x) * j) / n, a.z + ((b.z - a.z) * j) / n)) return false
  return true
}
// Visibility graph through the clear aisles, including the four corners of the outer loop.
const nodes = [-lane, -6, -3, 0, 3, 6, lane].flatMap((x) =>
  [-lane, -4.35, 0, 4.35, lane].map((z) => ({ x, z })),
)
export function route(a: Point, b: Point) {
  if (!canWalk(b.x, b.z)) return []
  if (clear(a, b)) return [b]
  const pts = [a, ...nodes, b],
    last = pts.length - 1,
    d = pts.map(() => Infinity),
    prev = pts.map(() => -1),
    done = new Set<number>()
  d[0] = 0
  while (true) {
    let i = -1
    for (let j = 0; j < pts.length; j++)
      if (!done.has(j) && d[j]! < (i < 0 ? Infinity : d[i]!)) i = j
    if (i < 0) return []
    if (i === last) break
    done.add(i)
    for (let j = 1; j < pts.length; j++)
      if (!done.has(j)) {
        const cost = d[i]! + distance(pts[i]!, pts[j]!)
        if (cost < d[j]! && clear(pts[i]!, pts[j]!)) {
          d[j] = cost
          prev[j] = i
        }
      }
  }
  const path: Point[] = []
  for (let i = last; i > 0; i = prev[i]!) path.unshift(pts[i]!)
  return path
}
export function lap(p: Point) {
  const gates = [
    { x: -lane, z: -lane },
    { x: 0, z: -lane },
    { x: lane, z: -lane },
    { x: lane, z: 0 },
    { x: lane, z: lane },
    { x: 0, z: lane },
    { x: -lane, z: lane },
    { x: -lane, z: 0 },
  ]
  let start = 0
  for (let i = 1; i < 8; i++) if (distance(p, gates[i]!) < distance(p, gates[start]!)) start = i
  const first = gates[start]!
  const before = gates[(start + 7) % 8]!,
    after = gates[(start + 1) % 8]!
  const span = distance(before, first)
  const direct = clear(p, first) && Math.abs(distance(p, first) + distance(p, before) - span) < 0.01
  const opposite =
    clear(p, first) && Math.abs(distance(p, first) + distance(p, after) - span) < 0.01
  const origin = { x: p.x, z: p.z }
  if (direct || opposite) {
    const index = direct ? start : start + 1
    return [...Array.from({ length: 8 }, (_, i) => gates[(index + i) % 8]!), origin]
  }
  const entry = route(p, first)
  return [
    ...entry,
    ...Array.from({ length: 8 }, (_, i) => gates[(start + i + 1) % 8]!),
    ...entry.slice(0, -1).reverse(),
    origin,
  ]
}
export const spawn = () => ({ x: -5.65, z: -11.45, yaw: 1.51, angle: 1.51, tilt: 0.194, step: 0 })
export type Walker = ReturnType<typeof spawn>
export function camera(p: Walker, aspect: number, view: number) {
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  let back = view === 1 ? 0 : 3.55
  if (view === 2) return { x: 0, y: 42, z: 0, yaw: 0, pitch: half, f: 2.38 * Math.min(aspect, 1) }
  // Pull the camera in before architecture or a tall counter can hide the character.
  while (back > 0 && Math.max(Math.abs(p.x - sin * back), Math.abs(p.z + cos * back)) > 14.25)
    back -= 0.09
  back = Math.max(0, back)
  for (let d = 0.3; d <= back; d += 0.16)
    if (pots.some((t) => Math.hypot(p.x - sin * d - t.x, p.z + cos * d - t.z) < 1.03)) {
      back = Math.max(0, d - 0.16)
      break
    }
  return {
    x: p.x - sin * back,
    y: 1.58 + back * 0.235,
    z: p.z + cos * back,
    yaw: p.yaw,
    pitch: p.tilt - (view === 1 ? 0.135 : 0),
    f: Math.min(1.495, 1.17 * Math.max(0.83, aspect)),
  }
}
export type Camera = ReturnType<typeof camera>
export function ray(c: Camera, u: number, v: number, aspect: number) {
  const x = ((u * 2 - 1) * aspect) / c.f,
    y = (1 - 2 * v) / c.f
  const forward = Math.cos(c.pitch) + y * Math.sin(c.pitch)
  return {
    x: forward * Math.sin(c.yaw) + x * Math.cos(c.yaw),
    z: -forward * Math.cos(c.yaw) + x * Math.sin(c.yaw),
    y: y * Math.cos(c.pitch) - Math.sin(c.pitch),
  }
}
export function pick(c: Camera, u: number, v: number, aspect: number) {
  const r = ray(c, u, v, aspect)
  let depth = r.y < -0.0001 ? -c.y / r.y : Infinity,
    shop = -1
  for (let i = 0; i < 3; i++) {
    const d = i === 0 ? (-15 - c.z) / r.z : ((i === 1 ? 15 : -15) - c.x) / r.x
    if (
      d > 0 &&
      d < depth &&
      Math.abs(i === 0 ? c.x + d * r.x : c.z + d * r.z) < 5.1 &&
      c.y + d * r.y < 5.0
    ) {
      shop = i
      depth = d
    }
  }
  if (!Number.isFinite(depth)) return
  return {
    shop,
    x: clamp(c.x + depth * r.x, -limit, limit),
    z: clamp(c.z + depth * r.z, -limit, limit),
  }
}
