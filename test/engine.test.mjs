import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, api, available, createState, clock, etaLabel, etaValue } from '../app/utils/engine.ts'

function run(s, ...steps) {
  for (const step of steps) {
    assert.equal(act(s, ...(Array.isArray(step) ? step : [step])), '', String(step))
  }
  return s
}
const ids = (s) => available(s).map((t) => t.id)
const sent = () => run(createState(), ['select', 'T01'], 'confirm')

test('桌型、親子設施與四人候位優先', () => {
  const s = createState()
  assert.deepEqual(ids(s), ['T01', 'T02'])
  s.chair = true
  assert.deepEqual(ids(s), ['T01'])
  s.stroller = true
  assert.deepEqual(ids(s), ['T03', 'T04'])
  s.waitingFour = 1
  assert.deepEqual(ids(s), [])
  s.party = 4
  assert.deepEqual(ids(s), ['T03', 'T04'])
  s.party = 5
  assert.match(act(s, 'join'), /場務/)
})
test('兩小桌已滿才開放四人桌，搶桌失敗保留購物車', () => {
  const s = createState()
  s.qty = 3
  run(s, ['steal', 'T01'])
  assert.ok(act(s, 'select', 'T01'))
  assert.equal(s.qty, 3)
  assert.deepEqual(ids(s), ['T02'])
  run(s, ['steal', 'T02'])
  assert.deepEqual(ids(s), ['T03', 'T04'])
})
test('不接受越界、非整數、過長備註及無效時間，備註保留為文字', () => {
  for (const [field, value] of Object.entries({
    note: 'a'.repeat(81),
    qty: 1.5,
    shop: 3,
    size: '',
    party: 0,
  })) {
    const s = createState()
    s[field] = value
    assert.ok(act(s, 'join'))
    assert.equal(s.stage, 'cart')
  }
  const s = createState()
  assert.ok(act(s, 'tick', -1))
  assert.equal(s.now, 720)
  s.note = '<b>不要辣</b>'
  run(s, 'join', 'confirm')
  assert.equal(s.note, '<b>不要辣</b>')
  assert.equal(clock(1443), '00:03')
})
test('選桌、候位及送單只接受兩種份量和布林值的設備需求', () => {
  for (const [key, value] of [
    ['size', '小份'],
    ['size', '正常 '],
    ['chair', 'false'],
    ['chair', 0],
    ['stroller', 1],
    ['stroller', null],
  ]) {
    const s = createState()
    const original = s[key]
    s[key] = value
    assert.ok(act(s, 'join'), key)
    assert.ok(act(s, 'select', 'T01'), key)
    assert.equal(s.stage, 'cart')
    s[key] = original
    run(s, ['select', 'T01'])
    s[key] = value
    assert.ok(act(s, 'confirm'), key)
    assert.equal(s.stage, 'offer')
    assert.equal(s.tables[0].status, 'held')
  }
  const valid = run(
    { ...createState(), size: '加大', chair: true, stroller: true },
    'join',
    'confirm',
  )
  assert.equal(valid.table, 'T03')
  assert.equal(valid.stage, 'sent')
})
test('候位只釋出適用桌，同店改量、售完後復供不失順位', () => {
  const s = createState()
  s.party = 4
  run(s, 'full', 'join', ['free', 'T01'])
  assert.equal(s.ahead, 1)
  s.qty = 2
  run(s, 'sold', 'free', 'free')
  assert.equal(s.stage, 'queue')
  assert.equal(s.ahead, 0)
  run(s, 'sold')
  assert.equal(s.stage, 'offer')
  assert.equal(s.qty, 2)
  assert.ok(s.messages.some((m) => m.includes('前面剩一組')))
})
test('取消再候位不能插隊，兩張桌依序留給前一組和自己', () => {
  const s = run(createState(), 'full', 'join', 'cancel', 'join')
  assert.equal(s.ahead, 1)
  run(s, ['free', 'T01'])
  assert.equal(s.ahead, 0)
  assert.equal(s.stage, 'queue')
  assert.equal(s.table, '')
  assert.equal(s.tables[0].status, 'busy')
  run(s, ['free', 'T02'])
  assert.equal(s.stage, 'offer')
  assert.equal(s.table, 'T02')
  assert.equal(s.tables[1].status, 'held')
})
test('取消後尚未重新排隊，前一組也可入座且不會重複配桌', () => {
  const s = run(createState(), 'full', 'join', 'cancel', ['free', 'T01'])
  assert.equal(s.stage, 'cart')
  assert.equal(s.tables[0].status, 'busy')
  assert.ok(act(s, 'select', 'T01'))
  run(s, 'join', ['free', 'T02'])
  assert.equal(s.stage, 'offer')
  assert.equal(s.table, 'T02')
})
test('第一次逾時讓一組再配桌一次，第二次停止候位', () => {
  const s = run(createState(), 'full', 'join', 'free', 'free', ['tick', 3])
  assert.equal(s.misses, 1)
  assert.equal(s.stage, 'queue')
  assert.equal(s.tables.filter((t) => t.status === 'busy').length, 4)
  run(s, 'free')
  assert.equal(s.stage, 'offer')
  run(s, ['tick', 3])
  assert.equal(s.stage, 'paused')
  assert.equal(s.misses, 2)
  assert.equal(s.table, '')
  run(s, 'join')
  assert.equal(s.misses, 0)
})
test('無後組時暫停，可恢復。換餐只多三分鐘', () => {
  const s = run(createState(), 'join', ['tick', 3])
  assert.equal(s.stage, 'paused')
  run(s, 'join', 'sold', 'sold', 'sold')
  assert.equal(s.expires, s.now + 6)
  assert.match(act(s, 'confirm'), /售完/)
  run(s, 'sold', 'confirm')
  assert.ok(act(s, 'confirm'))
})
test('售完延長只留一個有效期限，取消、送單或逾時後都撤回選桌倒數', () => {
  for (const finish of ['cancel', 'confirm', ['tick', 6]]) {
    const s = run(createState(), ['select', 'T01'])
    const live = () => s.messages.filter((m) => !m.includes('已失效'))
    assert.match(live()[0], /12:03/)
    run(s, 'sold')
    assert.match(live()[0], /12:06/)
    assert.ok(s.messages.some((m) => m.includes('已失效') && m.includes('12:03')))
    assert.ok(!live().some((m) => m.includes('12:03')))
    run(s, 'sold', finish)
    assert.ok(s.messages.some((m) => m.includes('已失效') && m.includes('換餐時間延長至 12:06')))
    assert.ok(!live().some((m) => /暫時保留|換餐時間延長/.test(m)))
  }
})
test('未接單第 3、5 分鐘提醒，取消後由場務清桌', () => {
  const s = run(sent(), ['tick', 5])
  assert.match(s.messages[1], /櫃位提醒/)
  assert.match(s.messages[0], /可取消/)
  run(s, 'cancel')
  assert.equal(s.code, 'A18')
  assert.equal(s.tables[0].status, 'check')
  run(s, ['leave', 'T01'], ['clean', 'T01'])
  assert.equal(s.tables[0].status, 'free')
})
test('等接單沒有預估時間，接單才起算，超時須等櫃位更新', () => {
  const s = sent()
  assert.equal(s.eta, 0)
  run(s, ['tick', 26])
  assert.equal(etaLabel(s), '訂單狀態')
  assert.equal(etaValue(s), '等待接單')
  run(s, 'accept', ['tick', 24])
  assert.equal(etaLabel(s), '預計出餐')
  assert.equal(etaValue(s), '12:51')
  run(s, 'tick')
  assert.equal(etaValue(s), '待更新')
  run(s, ['tick', 2], ['delay', 5])
  assert.equal(etaValue(s), '12:58')
  assert.equal(s.end, 0)
  run(s, 'ready')
  assert.equal(etaLabel(s), '用餐至')
  assert.equal(etaValue(s), '13:53')
})
test('未領滿 10 分鐘才可核實，查核與付款失敗都不能代替付款', () => {
  const s = run(sent(), 'accept', 'ready', ['tick', 9])
  assert.ok(act(s, 'verify'))
  assert.ok(act(s, 'leave'))
  run(s, 'tick')
  assert.ok(act(s, 'leave', 'T01'))
  assert.equal(s.tables[0].status, 'mine')
  run(s, 'verify')
  assert.equal(s.pickupVerified, true)
  assert.ok(act(s, 'verify'))
  assert.ok(act(s, 'payFail'))
  assert.ok(act(s, 'leave'))
  assert.equal(s.stage, 'ready')
  assert.equal(s.code, 'A17')
  assert.equal(s.end, s.readyAt + 60)
  run(s, 'pay', 'leave', 'clean')
  assert.equal(s.stage, 'done')
  assert.equal(s.tables[0].status, 'free')
})
test('未付款即使用餐到期也不能從待查桌直接結案或清桌', () => {
  const s = run(sent(), 'accept', 'ready', ['tick', 60])
  assert.equal(s.tables[0].status, 'check')
  assert.ok(act(s, 'leave', 'T01'))
  assert.ok(act(s, 'clean', 'T01'))
  assert.equal(s.stage, 'ready')
  run(s, 'verify', 'pay', 'leave')
  assert.equal(s.stage, 'done')
})
test('核實入座和取餐分開記錄，入座不代表已經付款', () => {
  const s = run(sent(), 'accept', 'ready', ['tick', 9])
  assert.ok(act(s, 'verifySeat'))
  run(s, 'tick', 'verifySeat')
  assert.equal(s.seatVerified, true)
  assert.equal(s.pickupVerified, false)
  assert.ok(act(s, 'verifySeat'))
  assert.ok(act(s, 'leave'))
  run(s, 'verify', 'pay')
  assert.equal(s.stage, 'paid')
})
test('延遲不扣用餐時間，備妥起 60 分鐘。付款失敗可重試，逾時不自動清桌', () => {
  const s = run(sent(), 'accept', ['tick', 26], ['delay', 5])
  assert.match(act(s, 'cancel'), /櫃位/)
  assert.equal(s.eta, s.now + 5)
  assert.equal(s.end, 0)
  run(s, ['tick', 5], 'ready', ['tick', 10])
  assert.match(s.messages[0], /未領取/)
  assert.equal(s.end, s.readyAt + 60)
  assert.ok(act(s, 'payFail'))
  assert.equal(s.stage, 'ready')
  run(s, 'pay', ['tick', 40])
  assert.ok(act(s, 'pay'))
  assert.match(s.messages[0], /剩 10 分鐘/)
  run(s, ['tick', 10])
  assert.equal(s.tables[0].status, 'check')
  run(s, 'stay', ['tick', 4])
  assert.equal(s.tables[0].status, 'mine')
  run(s, 'tick')
  assert.equal(s.tables[0].status, 'check')
  run(s, 'leave')
  assert.equal(s.tables[0].status, 'dirty')
  assert.equal(s.stage, 'done')
  run(s, 'clean')
  assert.equal(s.tables[0].status, 'free')
})
test('占位無合適桌時可先領餐，場務換桌僅補實際損失，原桌另行清潔', () => {
  const s = createState()
  s.party = 4
  run(s, ['select', 'T03'], 'confirm', 'accept', 'ready', ['tick', 7], ['steal', 'T04'], 'report')
  assert.match(act(s, 'move'), /優先候補/)
  run(s, 'pay', ['tick', 70], 'free', 'move')
  assert.equal(s.table, 'T04')
  assert.equal(s.code, 'A17')
  assert.equal(s.end - s.now, 53)
  assert.equal(s.tables[2].status, 'blocked')
  run(s, ['leave', 'T03'], ['clean', 'T03'])
  assert.equal(s.stage, 'paid')
  run(s, 'leave')
  assert.equal(s.stage, 'done')
})
test('剩 10 分鐘提醒之後才換桌，舊期限失效，按補時後的期限查桌', () => {
  const s = run(sent(), 'accept', 'ready', 'pay', ['tick', 52])
  assert.match(s.messages[0], /剩 10 分鐘.*13:00/)
  run(s, 'report', ['tick', 5])
  assert.equal(etaValue(s), '暫停中')
  run(s, ['move', 'T02'])
  assert.equal(s.stage, 'paid')
  assert.equal(s.code, 'A17')
  assert.equal(s.end - s.now, 8)
  assert.equal(etaValue(s), '13:05')
  const current = s.messages.filter((m) => !m.includes('已失效'))
  assert.ok(current.some((m) => m.includes('剩 8 分鐘') && m.includes('13:05')))
  assert.ok(!current.some((m) => m.includes('13:00')))
  assert.ok(act(s, 'pay'))
  run(s, ['tick', 3])
  assert.equal(s.tables[1].status, 'mine')
  run(s, ['tick', 5])
  assert.equal(s.tables[1].status, 'check')
  assert.equal(s.tables[0].status, 'blocked')
})
test('模擬 API 避免重送或重置後舊請求誤送', async () => {
  const s = run(createState(), 'join')
  const results = await Promise.all([api(s, 'confirm'), api(s, 'confirm')])
  assert.equal(results.filter((r) => !r).length, 1)
  const pending = api(s, 'accept')
  Object.assign(s, sent())
  assert.ok(await pending)
  assert.equal(s.stage, 'sent')
})

test('未到場提醒與未領餐分開追蹤，複查後可入座、付款', () => {
  const s = run(sent(), 'accept', 'ready', ['tick', 9])
  assert.ok(act(s, 'absent'))
  run(s, 'tick', 'absent')
  assert.equal(s.seatRecheck, s.now + 5)
  assert.ok(act(s, 'absent'))
  assert.equal(s.pickupVerified, false)
  run(s, ['tick', 5])
  assert.match(s.messages[0], /再次確認入座/)
  assert.equal(s.stage, 'ready')
  assert.equal(s.tables[0].status, 'mine')
  run(s, 'absent', 'verifySeat', 'pay')
  assert.equal(s.seatRecheck, 0)
  assert.equal(s.code, 'A17')
})
test('已付款未入座與換桌待查分開，舊桌複查不會留在新桌', () => {
  const s = run(sent(), 'accept', 'ready', 'pay', ['tick', 11], 'absent', 'report')
  assert.equal(s.seatRecheck, 0)
  assert.ok(act(s, 'absent'))
  run(s, ['tick', 6], 'move')
  assert.equal(s.table, 'T02')
  assert.equal(s.stage, 'paid')
  assert.equal(s.end - s.now, 49)
})
test('用餐期限起只依巡桌排程處理，不能再回報未到或核實入座', () => {
  for (const paid of [false, true]) {
    const s = run(sent(), 'accept', 'ready')
    if (paid) run(s, 'pay')
    run(s, ['tick', 59], 'absent')
    assert.equal(s.seatRecheck, s.end)
    run(s, 'tick', 'stay')
    for (const minute of [0, 1]) {
      assert.equal(s.now, s.end + minute)
      const before = structuredClone(s)
      assert.ok(act(s, 'absent'))
      assert.ok(act(s, 'verifySeat'))
      assert.deepEqual(s, before)
      run(s, 'tick')
    }
    run(s, ['tick', 3])
    assert.equal(s.tables[0].status, 'check')
    assert.equal(s.seatRecheck, 0)
  }
})
test('兩人家庭等設備時，四人家庭保有優先權', () => {
  const s = createState()
  s.chair = s.stroller = true
  run(s, 'fourWaiting', 'join')
  assert.equal(s.stage, 'queue')
  assert.deepEqual(available(s), [])
  run(s, 'fourWaiting')
  assert.equal(s.stage, 'offer')
  assert.equal(s.table, 'T03')
})
test('占位換桌優先於四人候位，仍須有兒童椅並排除已清潔的原桌', () => {
  const s = run(
    { ...createState(), chair: true },
    'fourWaiting',
    ['select', 'T01'],
    'confirm',
    'accept',
    'ready',
    'pay',
    'report',
    ['leave', 'T01'],
    ['clean', 'T01'],
  )
  assert.ok(s.tables.every((t) => t.status === 'free'))
  assert.deepEqual(ids(s), ['T03', 'T04'])
  assert.ok(act(s, 'move', 'T01'))
  assert.ok(act(s, 'move', 'T02'))
  run(s, ['tick', 3], 'move')
  assert.equal(s.table, 'T03')
  assert.equal(s.stage, 'paid')
  assert.equal(s.end - s.now, 60)
  assert.equal(s.waitingFour, 1)
  assert.deepEqual(ids(s), ['T01'])
})
test('占位時先換合適雙人桌，無桌且已付款則保留取餐號並等候', () => {
  const s = run(
    createState(),
    'fourWaiting',
    ['select', 'T01'],
    'confirm',
    'accept',
    'ready',
    'report',
  )
  assert.deepEqual(ids(s), ['T02'])
  run(s, ['steal', 'T02'], ['steal', 'T03'], ['steal', 'T04'])
  assert.match(act(s, 'move'), /可先領餐/)
  run(s, 'pay')
  const before = structuredClone(s)
  const error = act(s, 'move')
  assert.match(error, /優先候補/)
  assert.match(error, /取餐號 A17/)
  assert.doesNotMatch(error, /可先領餐/)
  assert.deepEqual(s, before)
  run(s, ['free', 'T03'], ['free', 'T02'], 'move')
  assert.equal(s.table, 'T02')
  assert.equal(s.code, 'A17')
})
