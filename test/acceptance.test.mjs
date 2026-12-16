import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, api, clock, createState } from '../app/utils/engine.ts'

function run(s, ...steps) {
  for (const step of steps) {
    const args = Array.isArray(step) ? step : [step]
    assert.equal(act(s, ...args), '', String(step))
  }
  return s
}
const live = (s, pattern) => s.messages.filter((m) => !m.startsWith('【已失效】') && pattern.test(m))
const sent = () => run(createState(), ['select', 'T01'], 'confirm')
const ready = () => run(sent(), 'accept', 'ready')

test('候位時售完，再換到同館有餐的店，保留家長需求與前一組的順位', () => {
  const s = run({ ...createState(), stroller: true }, 'full', 'join', 'sold')
  s.shop = 1
  run(s, 'join', ['free', 'T02'])
  assert.equal(s.stage, 'queue')
  assert.equal(s.tables[1].status, 'busy')
  run(s, ['free', 'T03'], 'confirm')
  assert.deepEqual([s.code, s.shop, s.table, s.stroller], ['A17', 1, 'T03', true])
})

test('配桌後售完又換店，新店也售完，不能重複延長或送出缺貨餐點', () => {
  const s = run(createState(), ['select', 'T01'], 'sold')
  s.shop = 1
  run(s, 'sold')
  assert.equal(clock(s.expires), '12:06')
  assert.match(act(s, 'confirm'), /售完/)
  assert.equal(s.stage, 'offer')
  s.shop = 2
  run(s, 'confirm')
  assert.deepEqual([s.code, s.table, s.shop], ['A17', 'T01', 2])
})

test('取消候位改為四人，前一組仍依原本的兒童椅需求入座', () => {
  const s = run({ ...createState(), chair: true }, 'full', 'join', 'cancel')
  s.party = 4
  s.chair = false
  run(s, 'join', ['free', 'T02'])
  assert.equal(s.ahead, 1)
  run(s, ['free', 'T01'])
  assert.equal(s.ahead, 0)
  assert.equal(s.tables[0].status, 'busy')
  assert.equal(s.tables[1].status, 'free')
  run(s, ['free', 'T04'])
  assert.equal(s.table, 'T04')
})

test('同桌再次配給顧客時，過期的確認請求不能替新一輪送單', async () => {
  const s = run(createState(), ['select', 'T01'])
  const old = api(s, 'confirm')
  run(s, ['tick', 3], 'join')
  assert.equal(s.table, 'T01')
  assert.match(await old, /重新確認/)
  assert.equal(s.stage, 'offer')
  assert.equal(s.sentAt, 0)
  run(s, 'confirm')
})

test('兩次同時按延後五分鐘只生效一次，接著再按一次仍可延後', async () => {
  const s = run(sent(), 'accept')
  const results = await Promise.all([api(s, 'delay'), api(s, 'delay')])
  assert.equal(results.filter((v) => v === '').length, 1)
  assert.equal(clock(s.eta), '12:30')
  run(s, 'delay')
  assert.equal(clock(s.eta), '12:35')
})

test('櫃位接單或顧客取消後，舊的催單與取消提示退出有效訊息', () => {
  for (const choice of ['accept', 'cancel']) {
    const s = run(sent(), ['tick', 5])
    assert.equal(live(s, /櫃位提醒|尚未接單/).length, 2)
    run(s, choice)
    assert.deepEqual(live(s, /櫃位提醒|尚未接單/), [])
    assert.equal(s.messages.filter((m) => m.includes('已失效') && /櫃位提醒|尚未接單/.test(m)).length, 2)
  }
})

test('付款失敗重試成功後撤回重試與未領餐提示，不能撤回未入座查核', () => {
  const s = run(ready(), ['tick', 10], 'verify')
  assert.match(act(s, 'payFail'), /重試/)
  assert.equal(live(s, /請重試/).length, 1)
  run(s, 'pay')
  assert.deepEqual(live(s, /可取餐|請重試|仍待付款|未領取滿/), [])
  assert.equal(live(s, /尚未確認入座/).length, 1)
  assert.equal(s.stage, 'paid')
  assert.ok(act(s, 'pay'))

  const overdue = run(ready(), ['tick', 60], 'pay')
  assert.deepEqual(live(overdue, /尚未付款|未領取滿/), [])
  assert.equal(live(overdue, /請場務查桌/).length, 1)
})

test('未到場改為已入座後，舊複查時刻失效，未取餐查核仍然有效', () => {
  const s = run(ready(), ['tick', 10], 'absent', 'verifySeat')
  assert.deepEqual(live(s, /尚未確認入座|12:15 再查桌/), [])
  assert.equal(live(s, /未領取滿/).length, 1)
  assert.equal(s.seatRecheck, 0)
  run(s, ['tick', 5])
  assert.deepEqual(live(s, /再次確認入座/), [])
})

test('場務換桌期間不應再引導家長回到被占的舊桌', () => {
  const s = run(ready(), 'pay', ['tick', 10], 'absent', 'report')
  assert.deepEqual(live(s, /請到 T01 入座|T01 尚未確認入座/), [])
  run(s, ['tick', 5], 'move')
  assert.deepEqual([s.code, s.table, clock(s.end)], ['A17', 'T02', '13:05'])
})

test('用餐到期後原倒數失效，應以場務新複查時間為準', () => {
  const s = run(ready(), 'pay', ['tick', 50])
  assert.equal(live(s, /剩 10 分鐘/).length, 1)
  run(s, ['tick', 10], 'stay')
  assert.deepEqual(live(s, /剩 10 分鐘|保留至 13:00/), [])
  assert.equal(live(s, /13:05 再查桌/).length, 1)
  run(s, ['tick', 5])
  assert.equal(s.tables[0].status, 'check')
  assert.deepEqual(live(s, /13:05 再查桌/), [])
})
