import test from 'node:test'
import assert from 'node:assert/strict'
import {
  lap,
  tables,
  clear,
  canWalk,
  spawn,
  route,
  shops,
  pick,
  camera,
  slide,
  lane,
} from '../app/court/nav.ts'

test('24 tables, four reserved and no path through table centres', () => {
  assert.equal(tables.length, 24)
  assert.deepEqual(
    tables.filter((t) => t.reserved).map((t) => t.reserved),
    [1, 2, 3, 4],
  )
  for (const t of tables) assert.ok(!canWalk(t.x, t.z))
  const p = { x: 0, z: 0 }
  for (let i = 0; i < 20; i++) slide(p, 0.15, 0.15)
  assert.ok(canWalk(p.x, p.z))
  assert.ok(!canWalk(14, 0))
})
test('A lap reaches all four corners, completes a square and returns to the original location', () => {
  for (const start of [
    spawn(),
    { x: 0, z: 0 },
    { x: 0, z: lane },
    { x: -lane, z: lane },
    { x: 13, z: -11 },
  ]) {
    let prev = start
    const corners = new Set()
    for (const next of lap(start)) {
      assert.ok(clear(prev, next))
      if (Math.abs(next.x) === lane && Math.abs(next.z) === lane)
        corners.add([next.x, next.z].join(','))
      prev = next
    }
    assert.equal(corners.size, 4)
    assert.equal(prev.x, start.x)
    assert.equal(prev.z, start.z)
  }
})
test('Route to the opposite corner goes through open aisles', () => {
  const start = { x: -10, z: -10 },
    end = { x: 10, z: 10 }
  let prev = start
  const points = route(start, end)
  assert.ok(points.length > 1)
  for (const next of points) {
    assert.ok(clear(prev, next))
    prev = next
  }
  assert.deepEqual(prev, end)
})
test('All three counter ray hits select the correct restaurant in both perspectives', () => {
  for (const ratio of [0.55, 1.78])
    for (const view of [0, 1])
      shops.forEach((s, i) => {
        const pos = { ...spawn(), x: s.x * 0.73, z: s.z * 0.73, yaw: Math.atan2(s.x, -s.z) }
        const hit = pick(camera(pos, ratio, view), 0.5, 0.5, ratio)
        assert.equal(hit.shop, i)
      })
})
