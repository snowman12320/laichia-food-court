const fs = require('node:fs'),
  assert = require('node:assert/strict')
const html = fs.readFileSync('LaiChia.html', 'utf8')
const w = require('domino').createWindow(html)
for (const k of [
  'window',
  'document',
  'Element',
  'Node',
  'HTMLElement',
  'SVGElement',
  'Event',
  'MutationObserver',
])
  global[k] = w[k]
global.cancelAnimationFrame = () => {}
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const body = () => document.querySelector('#app').textContent
const has = (t) => assert.ok(body().includes(t), t + ' missing: ' + body())
const ticket = () => document.querySelector('.ticket').textContent
const ticketFields = () =>
  Array.from(document.querySelectorAll('.ticket strong'), (el) => el.textContent.trim())
const tableStatus = (id) =>
  Array.from(document.querySelectorAll('.tables span'))
    .find((el) => el.textContent.trim().startsWith(id))
    .querySelector('small')
    .textContent.trim()
function requestStatus() {
  const status = document.querySelector('.request-status[role="status"]')
  assert.ok(status, '應提供可由讀屏軟體讀取的送單狀態')
  return status.textContent.trim()
}
const activeMessages = () =>
  Array.from(document.querySelectorAll('.messages p'))
    .map((p) => p.textContent)
    .filter((m) => !m.includes('已失效'))
const button = (t) => {
  const enabled = Array.from(document.querySelectorAll('button')).filter((e) => !e.disabled)
  return (
    enabled.find((e) => e.textContent.trim() === t) ??
    enabled.find((e) => e.textContent.includes(t))
  )
}
function fill(selector, text) {
  const input = document.querySelector(selector)
  input.value = text
  input.dispatchEvent(new w.Event('input'))
}
async function click(t, whilePending) {
  const b = button(t)
  assert.ok(b, 'missing button ' + t + body())
  b.click()
  await Promise.resolve()
  if (whilePending) whilePending()
  // The reset button stays disabled until Vue applies the simulated API result.
  for (let n = 0; document.querySelector('.reset').disabled; n++) {
    assert.ok(n < 200, 'action did not finish: ' + t)
    await pause(10)
  }
}
async function directOrder(whileSending) {
  await click('重來')
  await click('阿福牛肉麵')
  assert.equal(document.querySelector('.people .on').textContent.trim(), '2')
  const equipment = document.querySelectorAll('.guest input[type="checkbox"]')
  assert.deepEqual(
    Array.from(equipment, (input) => input.checked),
    [false, false],
  )
  await click('以測試手機')
  await click('T01')
  await click('確認送單', whileSending)
  assert.match(ticket(), /A17.*T01/)
}
async function readyOrder(whileSending) {
  await directOrder(whileSending)
  assert.ok(!document.querySelector('main[inert]'))
  assert.equal(requestStatus(), '')
  await click('接單')
  await click('餐點備妥')
  const readyAt = document.querySelector('.control strong').textContent.trim()
  const fields = ticketFields()
  assert.equal(readyAt, '12:00')
  assert.deepEqual(fields, ['A17', 'T01', '13:00'])
  assert.match(activeMessages()[0], /12:00.*A17 可取餐.*T01.*13:00/)
  return { readyAt, fields }
}
async function normalCheckout() {
  let sending
  const { readyAt, fields } = await readyOrder(() => {
    assert.ok(document.querySelector('main[inert]'), '送單中應暫停主畫面操作')
    sending = requestStatus()
    assert.match(sending, /處理中/)
  })
  await click('核對付款並領取')
  assert.match(document.querySelector('.guest h1').textContent, /已付款取餐/)
  assert.deepEqual(ticketFields(), fields)
  assert.equal(tableStatus('T01'), '你的桌')
  assert.ok(!button('T01 清潔完成'))
  await click('T01 確認離席')
  const afterLeaving = tableStatus('T01')
  assert.equal(afterLeaving, '待清潔')
  assert.match(document.querySelector('.guest h1').textContent, /謝謝光臨/)
  await click('T01 清潔完成')
  const afterCleaning = tableStatus('T01')
  assert.equal(afterCleaning, '空桌')
  assert.match(activeMessages()[0], /T01 清潔完成，重新開放/)
  const [code, table, end] = fields
  console.log(
    `PASS 正常操作｜${sending} ${code} ${table}，${readyAt} 備妥，保留至 ${end}，離席後${afterLeaving}，清潔後${afterCleaning}`,
  )
}
async function retryAndMove() {
  const { fields } = await readyOrder()
  await click('付款失敗')
  const error = document.querySelector('[role="alert"]')
  assert.ok(error, '付款失敗需顯示重試提示')
  const alert = error.textContent.replace('×', '').trim()
  assert.match(alert, /付款失敗.*重試/)
  assert.deepEqual(ticketFields(), fields)
  assert.equal(tableStatus('T01'), '你的桌')
  assert.ok(!button('T01 確認離席'))
  await click('核對付款並領取')
  assert.ok(!document.querySelector('[role="alert"]'))
  assert.match(document.querySelector('.guest h1').textContent, /已付款取餐/)
  assert.deepEqual(ticketFields(), fields)
  await click('桌位被占用')
  assert.match(ticket(), /暫停中/)
  await click('+5 分')
  await click('核實換桌')
  const moved = ticketFields()
  assert.deepEqual(moved, [fields[0], 'T02', '13:05'])
  assert.match(activeMessages()[0], /T02.*補回 5 分鐘.*13:05/)
  assert.equal(tableStatus('T01'), '占位')
  assert.equal(tableStatus('T02'), '你的桌')
  assert.match(document.querySelector('.guest h1').textContent, /已付款取餐/)
  const actions = Array.from(document.querySelectorAll('aside button'))
  assert.ok(!actions.some((el) => el.textContent.includes('付款')))
  console.log(
    `PASS 錯誤操作｜${alert}，重試成功，${fields.join(' ')} → ${moved.join(' ')}，無付款按鈕`,
  )
}
async function main() {
  const script = document.querySelector('script').textContent
  assert.doesNotMatch(script, /\bprocess\.env\b/)
  new Function('process', 'require', 'module', 'exports', script)(
    undefined,
    undefined,
    undefined,
    undefined,
  )
  await pause(25)
  has('不用分頭顧位')
  await normalCheckout()
  await retryAndMove()
  await click('重來')
  await click('阿福牛肉麵')
  const note = '<b id="unsafe">測試</b>'
  fill('input[maxlength="80"]', note)
  await click('以測試手機')
  await click('模擬滿座')
  await click('加入候位')
  has('前面 1 組')
  await click('取消候位')
  await click('返回桌位')
  await click('加入候位')
  has('前面 1 組')
  await click('釋出一桌')
  has('前面 0 組')
  assert.ok(!button('確認送單'))
  await click('釋出一桌')
  has('輪到你了')
  await click('確認送單')
  has('A17')
  has(note)
  assert.ok(!document.querySelector('#unsafe'))
  await click('接單')
  await click('延後')
  await click('餐點備妥')
  await click('付款失敗')
  await click('核對付款')
  await click('桌位被占用')
  await click('+5 分')
  await click('釋出一桌')
  await click('核實換桌')
  has('補回 5 分鐘')
  await click('+50 分')
  has('剩 10 分鐘')
  await click('+10 分')
  has('待查桌')
  await click('仍在用餐')
  await click('+5 分')
  await click('T02 確認離席')
  has('謝謝光臨')
  await click('T02 清潔完成')
  has('重新開放')
  console.log('PASS cancel and rejoin queue + safe note + payment retry + move + stay + clean')
  await click('重來')
  await click('小熊咖哩屋')
  await click('以測試手機')
  await click('T01')
  await click('確認送單')
  await click('取消訂單')
  has('選好餐點')
  await click('換一家店')
  await click('海味小食堂')
  has('烤鮭魚定食')
  console.log('PASS direct seat + cancel + 3 stores')
  await click('重來')
  await click('阿福牛肉麵')
  await click('以測試手機')
  await click('T01')
  await click('模擬售完')
  has('12:06')
  await click('修改餐點')
  await click('清燉牛肉麵')
  await click('返回桌位')
  has('清燉牛肉麵')
  await click('+3 分')
  has('輪到你了')
  await click('+3 分')
  has('恢復優先候位')
  await click('恢復優先候位')
  await click('確認送單')
  has('清燉牛肉麵')
  has('等待接單')
  console.log('PASS sold out + same shop alternative + pause + resume')

  await directOrder()
  await click('+50 分')
  assert.match(ticket(), /等待接單/)
  assert.doesNotMatch(ticket(), /\d\d:\d\d/)
  await click('查訂單')
  assert.ok(document.querySelector('.lookup[open]'))
  fill('.lookup input', '000000')
  await click('驗證並查看訂單')
  assert.match(document.querySelector('.lookup[open] [role="alert"]').textContent, /驗證碼不符/)
  fill('.lookup input', '123456')
  await click('驗證並查看訂單')
  assert.ok(!document.querySelector('.lookup[open]'))
  assert.match(ticket(), /A17.*T01.*等待接單/)
  await click('接單')
  assert.match(ticket(), /預計出餐.*13:15/)
  await click('+50 分')
  assert.match(ticket(), /待更新/)
  assert.doesNotMatch(ticket(), /13:15/)
  assert.ok(!activeMessages().some((m) => m.includes('預計 13:15')))
  await click('延後')
  assert.match(ticket(), /13:45/)
  console.log('PASS order lookup + late acceptance + overdue ETA + revised ETA')

  await click('餐點備妥')
  await click('+5 分')
  await click('+3 分')
  await click('+1 分')
  assert.ok(!button('核實未領餐') && !button('核實已入座') && !button('確認離席'))
  await click('+1 分')
  has('未領取')
  assert.ok(!button('確認離席'))
  await click('核實未領餐')
  has('未領餐已查核')
  await click('T01 核實已入座')
  has('T01 已核實入座')
  assert.ok(!button('核實未領餐') && !button('確認離席'))
  assert.match(ticket(), /A17.*T01.*14:40/)
  await click('+50 分')
  has('待查桌')
  assert.ok(!button('確認離席') && !button('清潔完成'))
  await click('核對付款')
  await click('T01 確認離席')
  has('謝謝光臨')
  console.log('PASS unclaimed meal + staff verification + overdue unpaid table + payment')

  await directOrder()
  await click('接單')
  await click('餐點備妥')
  await click('核對付款')
  await click('+50 分')
  assert.ok(activeMessages().some((m) => /剩 10 分鐘.*13:00/.test(m)))
  await click('桌位被占用')
  assert.match(ticket(), /暫停中/)
  await click('+5 分')
  await click('核實換桌')
  assert.match(ticket(), /A17.*T02.*13:05/)
  assert.match(document.querySelector('.guest h1').textContent, /已付款取餐/)
  assert.ok(activeMessages().some((m) => /13:05/.test(m) && /剩 10 分鐘/.test(m)))
  assert.ok(!activeMessages().some((m) => m.includes('13:00')))
  await click('+5 分')
  assert.ok(!button('仍在用餐'))
  await click('+5 分')
  assert.ok(button('仍在用餐'))
  console.log('PASS compensated deadline supersedes the original warning without a second payment')

  await click('重來')
  await click('阿福牛肉麵')
  const chair = document.querySelector('.guest input[type="checkbox"]')
  chair.checked = true
  chair.dispatchEvent(new w.Event('change'))
  await click('模擬四人候位')
  await click('以測試手機')
  await click('T01')
  await click('確認送單')
  await click('接單')
  await click('餐點備妥')
  await click('核對付款')
  await click('桌位被占用')
  await click('T01 確認離席')
  await click('T01 清潔完成')
  await click('+5 分')
  await click('核實換桌')
  assert.deepEqual(ticketFields(), ['A17', 'T03', '13:05'])
  await click('+50 分')
  await click('+10 分')
  await click('仍在用餐')
  await click('+1 分')
  assert.ok(!button('確認尚未到場') && !button('核實已入座'))
  assert.ok(activeMessages().some((m) => m.includes('13:10 再查桌')))
  console.log('PASS 兒童椅與四人候位衝突｜A17 移至 T03，13:05 到期，13:10 複查')
}
main().catch((e) => {
  console.error(e.stack.slice(0, 1100))
  process.exitCode = 1
})
