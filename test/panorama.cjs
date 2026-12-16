const fs = require('fs'),
  dom = require('domino'),
  { createCanvas, Image } = require('@napi-rs/canvas')
const assert = require('node:assert/strict'),
  crypto = require('node:crypto')
const html = fs.readFileSync('LaiChia.html', 'utf8'),
  sleep = (n) => new Promise((r) => setTimeout(r, n))
async function check(W, H, shop) {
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
    Image,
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
  // The three room images decode independently. Paint the destination frame
  // after its own landmark appears, even if the lobby was already visible.
  const waitForRoom = async (selector, label) => {
    const until = Date.now() + 6000
    while (!d.querySelector(selector)?.textContent.includes(label)) {
      assert.ok(d.querySelector('.panorama'), '環景轉為備援清單：' + label)
      assert.ok(Date.now() < until, '六秒內未出現地標：' + label)
      await sleep(10)
    }
  }
  await waitForRoom('.step', '座位區')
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

  await advance(2)
  const base = hash()
  assert.ok(d.querySelector('.step')?.textContent.includes('座位區'), '入口地標')
  await press('.screen')
  assert.ok(d.querySelector('.walk.expanded'))
  await evt('pointerdown', W / 2, H / 2)
  await evt('pointermove', W * 0.13, H * 0.48)
  await evt('pointerup', W * 0.13, H * 0.48)
  assert.notEqual(hash(), base, '拖曳')
  await press('.actions button')
  assert.equal(hash(), base, '復位')
  await evt('pointerdown', W * 0.4, H * 0.4)
  const gesture = (type, x) => {
    const event = new w.Event(type)
    Object.assign(event, { pointerId: 2, button: 0, clientX: x, clientY: H * 0.4 })
    el.dispatchEvent(event)
  }
  gesture('pointerdown', W * 0.6)
  gesture('pointermove', W * 0.61)
  gesture('pointermove', W * 0.71)
  gesture('pointerup', W * 0.71)
  await evt('pointerup', W * 0.4, H * 0.4)
  assert.notEqual(hash(), base, '雙指縮放')
  await press('.actions button')
  await press('.magnify button')
  assert.notEqual(hash(), base, '放大')
  await press('.actions button')
  if (shop === 0) {
    front = undefined
    await press('.switch')
    await advance(3)
    assert.ok(d.querySelector('.mini'), '切到自由走動')
    assert.ok(d.querySelector('.tools button').textContent.includes('第三人稱'), '預設第一人稱')
    assert.notEqual(hash(), base)
    front = undefined
    await press('.switch')
    await waitForRoom('.step', '座位區')
    await advance(2)
    assert.equal(hash(), base, '切回入口')
    assert.ok(d.querySelector('.walk.expanded'), '保持全視窗')
  }
  await press('.step')
  await waitForRoom('.step', '點餐櫃位')
  await advance()
  assert.ok(d.querySelector('.step')?.textContent.includes('點餐櫃位'), '座位區地標')
  assert.notEqual(hash(), base)
  await press('.step')
  await waitForRoom('.menu', '小熊咖哩屋')
  await advance()
  assert.ok(d.querySelector('.menu')?.textContent.includes('小熊咖哩屋'), '中間櫃位')
  await press('.locations .prev')
  await advance(12)
  assert.ok(d.querySelector('.menu')?.textContent.includes('阿福牛肉麵'), '左櫃位')
  await press('.locations .prev')
  await advance(12)
  assert.ok(d.querySelector('.menu')?.textContent.includes('海味小食堂'), '右櫃位')
  await press('.locations .next')
  await advance(12)
  for (let i = 0; i < shop; i++) {
    await press('.locations .next')
    await advance(12)
  }
  await press('.menu')
  await sleep(50)
  assert.ok(!d.querySelector('.walk.expanded'))
  assert.ok(
    d.querySelector('.meal')?.textContent.includes(['牛肉麵', '咖哩飯', '鮭魚'][shop]),
    '進入對應菜單',
  )
  console.log(
    'PASS panorama, drag, zoom, reset, route, fullscreen fallback, counters and menu',
    W,
    H,
    shop,
  )
}
;(async () => {
  assert.equal((html.match(/data:image\/jpeg;base64,/g) || []).length, 3)
  await check(680, 375, 0)
  await check(335, 330, 1)
  await check(390, 844, 2)
})().catch((e) => {
  console.error(e.stack.slice(-650))
  process.exitCode = 1
})
