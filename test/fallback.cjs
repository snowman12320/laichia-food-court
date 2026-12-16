const fs = require('node:fs')
const assert = require('node:assert/strict')
const dom = require('domino')
const { createCanvas } = require('@napi-rs/canvas')
const html = fs.readFileSync('LaiChia.html', 'utf8')
async function testFallback(mode) {
  const win = dom.createWindow(html)
  const d = win.document
  const original = d.createElement.bind(d)
  Object.defineProperty(d, 'createElement', {
    value: (tag, ...args) => {
      const el = original(tag, ...args)
      if (tag === 'canvas')
        Object.defineProperty(el, 'getContext', {
          value: (kind) => (kind === 'webgl' ? null : createCanvas(3, 3).getContext('2d')),
        })
      return el
    },
  })
  const env = {
    window: win,
    document: d,
    console,
    Image: class {
      set src(value) {
        if (mode === 'failed') queueMicrotask(() => this.onerror?.())
      }
    },
    setTimeout: (cb, ms, ...args) => setTimeout(cb, ms === 6000 ? 5 : ms, ...args),
    clearTimeout,
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame(fn) {
      queueMicrotask(fn)
      return 1
    },
    cancelAnimationFrame() {},
  }
  for (const k of ['HTMLElement', 'SVGElement', 'Node', 'Element', 'Event']) env[k] = win[k]
  new Function(
    ...Object.keys(env),
    'process',
    'require',
    'module',
    d.querySelector('script').textContent,
  )(...Object.values(env), undefined, undefined, undefined)
  await new Promise((resolve) => setTimeout(resolve, 45))
  assert.ok(d.querySelector('.simple'), mode)
  const button = Array.from(d.querySelectorAll('.simple button')).find((b) =>
    b.textContent.includes('海味小食堂'),
  )
  assert.ok(button)
  button.click()
  await Promise.resolve()
  assert.match(d.querySelector('.meal').textContent, /烤鮭魚定食/)
  console.log('PASS', mode, '→ restaurant list → salmon')
}
testFallback('failed')
  .then(() => testFallback('timeout'))
  .catch((e) => {
    console.error(e.stack.slice(-500))
    process.exitCode = 1
  })
