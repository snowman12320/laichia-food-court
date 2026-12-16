const fs = require('fs'),
  dom = require('domino'),
  { createCanvas } = require('@napi-rs/canvas')
const assert = require('node:assert/strict'),
  crypto = require('node:crypto')
const html = fs.readFileSync('LaiChia.html', 'utf8'),
  sleep = (n) => new Promise((r) => setTimeout(r, n))
async function check(W, H) {
  const w = dom.createWindow(html),
    d = w.document
  let frames = [],
    front,
    now = 0
  const original = d.createElement.bind(d)
  Object.defineProperty(d, 'createElement', {
    value: function (tag, ...args) {
      if (tag !== 'canvas') return original(tag, ...args)
      if (front) return createCanvas(2, 2)
      const c = original(tag)
      front = createCanvas(W, H)
      for (const [name, value] of Object.entries({
        clientWidth: W,
        clientHeight: H,
        focus: () => {},
        setPointerCapture() {},
        getContext: (t) => (t === 'webgl' ? null : front.getContext('2d')),
        getBoundingClientRect: () => ({ left: 0, top: 0 }),
      }))
        Object.defineProperty(c, name, { value })
      return c
    },
  })
  let env = {
    window: w,
    document: d,
    setTimeout,
    clearTimeout,
    console,
    cancelAnimationFrame() {},
    requestAnimationFrame(f) {
      return frames.push(f)
    },
    ResizeObserver: class {
      constructor(f) {
        this.f = f
      }
      observe() {
        this.f()
      }
      disconnect() {}
    },
  }
  for (let k of ['HTMLElement', 'SVGElement', 'Node', 'Element', 'Event']) env[k] = w[k]
  new Function(
    ...Object.keys(env),
    'process',
    'require',
    'module',
    d.querySelector('script').textContent,
  )(...Object.values(env), undefined, undefined, undefined)
  await sleep(10)
  const el = d.querySelector('canvas')
  assert.ok(el, 'scene mounted')
  const advance = async (n = 1) => {
    for (let i = 0; i < n; i++) {
      now += 50
      frames.splice(0).forEach((f) => f(now))
      await Promise.resolve()
    }
  }
  const press = async (sel) => {
    assert.ok(d.querySelector(sel), sel)
    d.querySelector(sel).click()
    await Promise.resolve()
    await advance()
  }
  const evt = async (n, x, y, key = '') => {
    let e = new w.Event(n)
    Object.assign(e, { clientX: x, clientY: y, pointerId: 1, button: 0, key })
    ;(key ? w : el).dispatchEvent(e)
    await advance()
  }
  const hash = () => crypto.createHash('sha256').update(front.data()).digest('hex')
  const pos = () =>
    d
      .querySelector('.mini g:last-child')
      .getAttribute('transform')
      .split(')')[0]
      .slice(10)
      .split(' ')
      .map((n) => (Number(n) - 50) / 2.77)
  const base = hash()
  await press('.screen')
  assert.ok(d.querySelector('.walk.expanded'))
  await evt('keydown', 0, 0, 'w')
  await advance(6)
  await evt('keyup', 0, 0, 'w')
  assert.notEqual(hash(), base)
  await press('.actions button')
  assert.equal(hash(), base)
  await press('.tools button')
  assert.notEqual(hash(), base)
  await press('.tools button')
  await press('.mini')
  assert.ok(d.querySelector('.back'))
  await press('.back')
  assert.equal(hash(), base)
  await evt('pointerdown', W / 2, H / 2)
  await evt('pointermove', W * 0.25, H * 0.5)
  await evt('pointerup', W * 0.25, H * 0.5)
  assert.notEqual(hash(), base)
  await press('.actions button')
  await evt('pointerdown', W * 0.48, H * 0.68)
  await evt('pointerup', W * 0.48, H * 0.68)
  await advance(25)
  assert.notEqual(hash(), base)
  await press('.actions button')
  const pad = d.querySelector('.pad')
  Object.defineProperty(pad, 'getBoundingClientRect', {
    value: () => ({ left: 0, top: 0, width: 80, height: 80 }),
  })
  Object.defineProperty(pad, 'setPointerCapture', { value: () => {} })
  const joystick = (type) => {
    const e = new w.Event(type)
    Object.assign(e, { clientX: 40, clientY: 6, pointerId: 2 })
    pad.dispatchEvent(e)
  }
  joystick('pointerdown')
  await advance(6)
  joystick('pointerup')
  await advance(3)
  assert.notEqual(hash(), base)
  await press('.actions button')
  let initial = pos()
  console.log('start', W, initial)
  await press('.auto')
  let steps = 0,
    corners = new Set(),
    shops = new Set()
  while (frames.length && steps++ < 660) {
    await advance()
    let [x, z] = pos()
    if (Math.abs(x) > 11 && Math.abs(z) > 11) corners.add(Math.sign(x) + ',' + Math.sign(z))
    if (d.querySelector('.order')) shops.add(d.querySelector('.order').textContent)
  }
  console.log(W, 'finish', steps, pos(), corners.size, shops.size)
  assert.equal(corners.size, 4)
  assert.equal(shops.size, 3)
  assert.deepEqual(pos(), initial)
  await evt('keydown', 0, 0, 'Escape')
  assert.ok(!d.querySelector('.walk.expanded'))
  await press('.screen')
  await press('.actions button')
  await evt('pointerdown', W * 0.245, H * 0.41)
  await evt('pointerup', W * 0.245, H * 0.41)
  await sleep(30)
  assert.ok(!d.querySelector('.walk.expanded'))
  assert.ok(d.querySelector('.meal')?.textContent.includes('牛肉麵'))
  console.log('PASS lap, movement, map, view, fullscreen fallback, order', W)
}
;(async () => {
  await check(680, 375)
  await check(360, 330)
})().catch((e) => {
  console.error(e.stack.slice(-650))
  process.exitCode = 1
})
