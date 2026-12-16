// 手機尺寸觸控模擬：Playwright 裝置描述（Chromium 引擎，模擬觸控、DPR、行動版 UA）。
// 不是實機：iOS Safari 的 WebKit、虛擬鍵盤、安全區與實際效能仍需真機驗收。
// 用法：npm run test:mobile
const { chromium, devices } = require('playwright')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')

async function run(name, device) {
  const browser = await chromium.launch()
  const context = await browser.newContext(device)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // 離線單檔不應對外發出任何請求（只允許本機檔案、data: 與 blob:）
  const outside = []
  page.on('request', (r) => {
    if (!/^(file|data|blob):/.test(r.url())) outside.push(r.url())
  })
  await page.goto(pathToFileURL(resolve('LaiChia.html')).href)
  const idle = () => page.locator('header .reset:enabled').waitFor()
  const tap = async (label) => {
    const l = page.getByRole('button', { name: label }).first()
    await l.scrollIntoViewIfNeeded()
    await l.tap()
    await idle()
  }
  const ticket = () => page.locator('.guest .ticket').innerText()
  const noOverflow = async (step) =>
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' overflow ' + step)

  await page.locator('header .reset:enabled').waitFor({ timeout: 8000 })
  await tap(/重來/)
  await page.locator('.cards button').filter({ hasText: '阿福牛肉麵' }).tap()
  await idle()
  await noOverflow('menu')
  // 主要按鈕固定在底部，必須落在可視範圍內
  const sticky = await page.locator('.primary.sticky:visible').first().boundingBox()
  assert.ok(sticky && sticky.y + sticky.height <= page.viewportSize().height + 1, name + ' sticky button visible')
  await tap(/以測試手機驗證並選位/)
  await tap(/^T01/)
  await tap(/確認送單/)
  assert.match(await ticket(), /A17[\s\S]*T01/)
  await tap(/^櫃位與場務$/)
  await tap(/^接單$/)
  await tap(/^餐點備妥$/)
  await tap(/^付款失敗$/)
  assert.match(await page.locator('button.error').innerText(), /付款失敗/)
  await tap(/^核對付款並領取$/)
  assert.equal(await page.getByRole('button', { name: /^核對付款並領取$/ }).count(), 0)
  await tap(/^顧客$/)
  assert.match(await ticket(), /A17[\s\S]*T01[\s\S]*13:00/)
  await tap(/桌位被占用，請場務協助/)
  await tap(/^櫃位與場務$/)
  await tap(/^\+5 分$/)
  await tap(/^核實換桌並補時$/)
  await tap(/^顧客$/)
  const t = await ticket()
  assert.match(t, /A17[\s\S]*T02[\s\S]*13:05/, t)
  await noOverflow('moved')
  await page.screenshot({ path: 'shots/mobile-' + name + '.png' })
  assert.deepEqual(errors, [])
  assert.deepEqual(outside, [], name + ' external requests')
  const stored = await page.evaluate(() => localStorage.length + sessionStorage.length)
  assert.equal(stored, 0, name + ' web storage')
  await browser.close()
  console.log('PASS', name, device.viewport.width + '×' + device.viewport.height, 'touch', !!device.hasTouch, 'A17 T01→T02 13:00→13:05', 'external requests 0', 'web storage 0')
}

;(async () => {
  require('node:fs').mkdirSync('shots', { recursive: true })
  await run('iphone13', devices['iPhone 13'])
  await run('pixel7', devices['Pixel 7'])
})().catch((e) => { console.error(e); process.exit(1) })
