// One family's order in an in-memory food court. Other diners are synthetic.
// Minutes since midnight are authoritative in this demo. No real payments,
// SMS, identity checks, server-side access control or LINE calls are made.
export type Stage =
  'cart' | 'queue' | 'offer' | 'paused' | 'sent' | 'cooking' | 'ready' | 'paid' | 'done'
export type Table = {
  id: string
  seats: number
  chair: boolean
  stroller: boolean
  status: 'free' | 'busy' | 'held' | 'mine' | 'blocked' | 'check' | 'dirty'
}
type Needs = { party: number; chair: boolean; stroller: boolean }
type Reminder = 'timed' | 'seat' | 'pickup' | 'retry' | 'ready'

export function clock(minutes: number) {
  return [Math.floor(minutes / 60) % 24, minutes % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

export function createState() {
  const tables: Table[] = [
    { id: 'T01', seats: 2, chair: true, stroller: false, status: 'free' },
    { id: 'T02', seats: 2, chair: false, stroller: true, status: 'free' },
    { id: 'T03', seats: 4, chair: true, stroller: true, status: 'free' },
    { id: 'T04', seats: 4, chair: true, stroller: true, status: 'free' },
  ]
  return {
    tables,
    now: 720,
    party: 2,
    chair: false,
    stroller: false,
    shop: 0,
    qty: 1,
    size: '正常',
    note: '',
    stage: 'cart' as Stage,
    table: '',
    ahead: 0,
    aheadNeeds: null as Needs | null,
    expires: 0,
    sentAt: 0,
    readyAt: 0,
    pickupVerified: false,
    seatVerified: false,
    seatRecheck: 0,
    end: 0,
    eta: 0,
    issue: false,
    code: 'A17',
    messages: [] as string[],
    reminders: [] as (Reminder | undefined)[],
    sold: [false, false, false],
    misses: 0,
    issueAt: 0,
    nextCheck: 0,
    stockGrace: false,
    warned: false,
    behind: 0,
    waitingFour: 0,
    orderNo: 17,
    epoch: {},
  }
}
export type State = ReturnType<typeof createState>

export function etaLabel(s: State) {
  if (s.stage === 'cooking') return '預計出餐'
  if (s.issue) return '用餐計時'
  if (s.stage === 'ready' || s.stage === 'paid') return '用餐至'
  return '訂單狀態'
}
export function etaValue(s: State) {
  if (s.stage === 'sent') return '等待接單'
  if (s.stage === 'cooking') return s.eta > s.now ? clock(s.eta) : '待更新'
  if (s.issue) return '暫停中'
  if (s.stage === 'ready' || s.stage === 'paid') return clock(s.end)
  return s.stage === 'done' ? '已完成' : '尚未送單'
}

const notify = (s: State, text: string, kind?: Reminder) => {
  s.messages.unshift(clock(s.now) + '　' + text)
  s.reminders.unshift(kind)
  if (s.messages.length > 50) s.messages.length = s.reminders.length = 50
}
// A meal can be collected before anyone is seated and vice versa. Retire
// only reminders for the resolved task, without relying on translated text.
function supersede(s: State, kind: Reminder = 'timed') {
  s.reminders.forEach((current, i) => {
    // The ready notice contains both a pickup invitation and a seat deadline.
    if (current !== kind && !(current === 'ready' && kind === 'timed')) return
    s.messages[i] = '【已失效】' + s.messages[i]
    s.reminders[i] = undefined
  })
}
const fits = (s: Needs, t: Table) =>
  t.seats >= s.party && (!s.chair || t.chair) && (!s.stroller || t.stroller)
const bySize = (a: Table, b: Table) => a.seats - b.seats || a.id.localeCompare(b.id)
const eligible = (s: State, status: Table['status'], needs: Needs = s) =>
  s.tables.filter((t) => t.status === status && fits(needs, t)).sort(bySize)
export function available(s: State, needs: Needs = s) {
  const free = eligible(s, 'free', needs).filter((t) => !s.issue || t.id !== s.table)
  // A displaced family has priority over the regular four-person queue.
  const reserveLarge = s.waitingFour && !s.issue
  if (needs.party <= 2 && (reserveLarge || free.some((t) => t.seats === 2)))
    return free.filter((t) => t.seats === 2)
  return free
}
function validate(s: State) {
  if (!Number.isInteger(s.party) || s.party < 1 || s.party > 4)
    return '預約桌限 1 至 4 人，其他需求請洽場務'
  if (!Number.isInteger(s.shop) || s.shop < 0 || s.shop > 2) return '請選擇餐廳'
  if (!Number.isInteger(s.qty) || s.qty < 1 || s.qty > 10) return '數量須為 1 至 10 的整數'
  if (typeof s.note !== 'string' || s.note.length > 80) return '備註最多 80 字'
  if (s.size !== '正常' && s.size !== '加大') return '請確認餐點份量'
  if (typeof s.chair !== 'boolean' || typeof s.stroller !== 'boolean')
    return '請確認兒童椅及推車位需求'
  if (s.sold[s.shop]) return '這個餐點已售完，請更換餐點'
  return ''
}
function offer(s: State, t: Table) {
  t.status = 'held'
  s.stage = 'offer'
  s.table = t.id
  s.expires = s.now + 3
  s.stockGrace = false
  notify(s, t.id + ' 暫時保留，請在 ' + clock(s.expires) + ' 前確認送單', 'timed')
}
function waitAhead(s: State) {
  s.ahead = 1
  s.aheadNeeds = { party: Math.min(s.party, 4), chair: s.chair, stroller: s.stroller }
}
function allocate(s: State) {
  // The simulated family keeps its own requirements even if the guest
  // cancels, edits the cart or is not currently waiting.
  if (s.aheadNeeds) {
    const first = available(s, s.aheadNeeds)[0]
    if (first) {
      first.status = 'busy'
      s.ahead = 0
      s.aheadNeeds = null
      notify(s, s.stage === 'queue' ? '前一組已入座，下一張合適的桌子輪到你' : '前一組已入座')
    }
  }
  if (s.stage !== 'queue' || s.ahead > 0) return
  const t = available(s)[0]
  if (t && !s.sold[s.shop]) offer(s, t)
}
function expire(s: State) {
  supersede(s)
  const t = s.tables.find((t) => t.id === s.table)
  if (t?.status === 'held') t.status = 'free'
  s.table = ''
  s.expires = 0
  s.misses++
  if (s.misses === 1 && s.behind > 0) {
    s.behind--
    s.stage = 'queue'
    waitAhead(s)
    notify(s, '確認逾時，讓一組先選，保留一次優先權')
    allocate(s)
  } else {
    s.stage = 'paused'
    s.behind = 0
    notify(
      s,
      s.misses === 1 ? '暫停候位，保留購物車及一次優先權' : '第二次逾時，已取消候位，購物車仍在',
    )
  }
}
function checkTable(s: State) {
  supersede(s)
  supersede(s, 'seat')
  const t = s.tables.find((t) => t.id === s.table)
  if (t?.status === 'mine') t.status = 'check'
  s.nextCheck = s.seatRecheck = 0
  notify(
    s,
    s.table +
      (s.stage === 'ready'
        ? ' 請場務查桌，尚未付款取餐，請保留訂單'
        : ' 請場務查桌，確認離席後再清潔'),
    'seat',
  )
}
function warnIfDue(s: State) {
  const remaining = s.end - s.now
  if (s.warned || remaining > 10 || remaining <= 0) return
  s.warned = true
  notify(s, '剩 ' + remaining + ' 分鐘，座位保留至 ' + clock(s.end), 'timed')
}
function advance(s: State) {
  s.now++
  if (s.stage === 'offer' && s.now >= s.expires) expire(s)
  if (s.stage === 'sent') {
    if (s.now === s.sentAt + 3) notify(s, '櫃位提醒：請確認 ' + s.code, 'timed')
    if (s.now === s.sentAt + 5) notify(s, '尚未接單，可取消或繼續等待', 'timed')
  }
  if (s.stage === 'cooking' && s.now === s.eta) {
    supersede(s)
    notify(s, '已達預估出餐時間，請櫃位更新進度', 'timed')
  }
  if (s.stage !== 'ready' && s.stage !== 'paid') return
  if (s.now === s.readyAt + 10) {
    if (!s.issue && !s.seatVerified) notify(s, s.table + ' 尚未確認入座，請場務查核', 'seat')
    if (s.stage === 'ready') notify(s, '餐點未領取滿 10 分鐘，請場務查核', 'pickup')
  }
  if (s.issue) return
  if (s.seatRecheck && s.now >= s.seatRecheck) {
    s.seatRecheck = 0
    supersede(s, 'seat')
    if (s.now < s.end) notify(s, s.table + ' 請場務再次確認入座，保留原訂單', 'seat')
  }
  warnIfDue(s)
  if (s.now === s.end || (s.nextCheck && s.now >= s.nextCheck)) checkTable(s)
}

// Return a user-visible error on rejection, or the empty string on success.
export function act(s: State, action: string, arg?: string | number): string {
  const error = applyAction(s, action, arg)
  // A later offer can have the same table, order number and visible stage.
  // Rotate the snapshot token on every accepted action, even a time advance.
  if (!error) s.epoch = {}
  return error
}

function applyAction(s: State, action: string, arg?: string | number): string {
  const owned = s.tables.find((t) => t.id === s.table)
  const target = s.tables.find((t) => t.id === arg)
  const open = ['cart', 'queue', 'paused'].includes(s.stage)
  const invalid = '狀態已更新，請重新確認'
  switch (action) {
    case 'tick': {
      const n = arg ?? 1
      if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 1440)
        return '請指定 1 至 1440 分鐘'
      for (let i = 0; i < n; i++) advance(s)
      return ''
    }
    case 'fourWaiting':
      if (!open || s.party > 2 || s.table) return invalid
      s.waitingFour = s.waitingFour ? 0 : 1
      notify(s, s.waitingFour ? '四人家庭候位中，保留四人桌' : '四人家庭已取消候位')
      allocate(s)
      return ''
    case 'full':
      if (!open) return invalid
      for (const t of s.tables) if (t.status === 'free') t.status = 'busy'
      if (!s.ahead) waitAhead(s)
      s.behind = 1
      notify(s, '模擬客滿，前面還有一組')
      return ''
    case 'free': {
      const t =
        arg === undefined
          ? (eligible(s, 'busy', s.aheadNeeds ?? s)[0] ?? s.tables.find((t) => t.status === 'busy'))
          : target
      if (!t || t.status !== 'busy') return '沒有可釋出的模擬桌位'
      t.status = 'free'
      notify(s, t.id + ' 已清潔完成')
      allocate(s)
      return ''
    }
    case 'steal':
      if (!target || target.status !== 'free') return '這張桌已無法選擇'
      target.status = 'busy'
      notify(s, target.id + ' 剛被其他顧客選走，購物車仍在')
      return ''
    case 'select':
    case 'join': {
      if (!open) return invalid
      const error = validate(s)
      if (error) return error
      if (action === 'select' && (!target || !available(s).includes(target) || s.ahead > 0)) {
        return '這張桌目前無法選擇，請改選其他桌或加入候位'
      }
      if (s.misses >= 2) s.misses = 0
      if (action === 'select' && target) offer(s, target)
      else {
        s.stage = 'queue'
        allocate(s)
        if (s.stage === 'queue')
          notify(s, s.ahead === 1 ? '前面剩一組，請留意候位通知' : '已加入候位，等待合適的桌位')
      }
      return ''
    }
    case 'sold': {
      const shop = Number(arg ?? s.shop)
      if (!Number.isInteger(shop) || shop < 0 || shop > 2) return invalid
      s.sold[shop] = !s.sold[shop]
      if (shop === s.shop && s.sold[shop] && s.stage === 'offer' && !s.stockGrace) {
        s.expires += 3
        s.stockGrace = true
        supersede(s)
        notify(s, '餐點售完，換餐時間延長至 ' + clock(s.expires), 'timed')
      }
      allocate(s)
      return ''
    }
    case 'confirm': {
      if (s.stage !== 'offer' || !owned || owned.status !== 'held' || s.now >= s.expires)
        return invalid
      const error = validate(s)
      if (error) return error
      if (!fits(s, owned)) return '需求已變更，請重新選桌'
      supersede(s)
      owned.status = 'mine'
      s.stage = 'sent'
      s.sentAt = s.now
      s.expires = 0
      s.eta = 0
      s.misses = s.behind = 0
      notify(s, s.code + ' 已送單，' + s.table + ' 已保留')
      return ''
    }
    case 'cancel':
      if (!open && s.stage !== 'offer' && s.stage !== 'sent') return '店家已接單，取消請聯絡櫃位'
      supersede(s)
      if (owned?.status === 'held') {
        owned.status = 'free'
        // A held table goes to the next simulated family on cancellation,
        // just as it does when the guest lets the offer expire.
        if (s.behind > 0) {
          s.behind--
          waitAhead(s)
        }
      }
      if (owned?.status === 'mine') owned.status = 'check'
      if (s.stage === 'sent') s.code = 'A' + ++s.orderNo
      s.stage = 'cart'
      s.expires = s.sentAt = s.eta = s.misses = 0
      s.stockGrace = false
      s.table = ''
      allocate(s)
      notify(s, '已取消，購物車仍在')
      return ''
    case 'accept':
      if (s.stage !== 'sent') return invalid
      supersede(s)
      s.stage = 'cooking'
      s.eta = s.now + 25
      notify(s, '店家已接單，預計 ' + clock(s.eta) + ' 完成', 'timed')
      return ''
    case 'delay': {
      if (s.stage !== 'cooking') return invalid
      const delta = arg ?? 5
      if (typeof delta !== 'number' || !Number.isInteger(delta) || delta < 1 || delta > 120)
        return invalid
      s.eta = Math.max(s.eta, s.now) + delta
      supersede(s)
      notify(s, '備餐延遲，預計 ' + clock(s.eta) + ' 完成，用餐時間尚未起算', 'timed')
      return ''
    }
    case 'ready':
      if (s.stage !== 'cooking') return invalid
      s.stage = 'ready'
      s.readyAt = s.now
      s.end = s.now + 60
      supersede(s)
      notify(s, s.code + ' 可取餐，' + s.table + ' 保留至 ' + clock(s.end), 'ready')
      return ''
    case 'verify':
      if (s.stage !== 'ready' || s.now < s.readyAt + 10 || s.pickupVerified) return invalid
      s.pickupVerified = true
      supersede(s, 'pickup')
      notify(s, s.code + ' 已查核未領餐，仍待付款取餐', 'pickup')
      return ''
    case 'absent':
    case 'verifySeat':
      if (
        !['ready', 'paid'].includes(s.stage) ||
        s.now < s.readyAt + 10 ||
        s.now >= s.end ||
        s.seatVerified ||
        s.issue ||
        owned?.status !== 'mine'
      )
        return invalid
      if (action === 'absent') {
        if (s.seatRecheck) return invalid
        supersede(s, 'seat')
        s.seatRecheck = Math.min(s.now + 5, s.end)
        notify(
          s,
          '請到 ' + s.table + ' 入座或聯絡場務，' + clock(s.seatRecheck) + ' 再查桌，訂單仍保留',
          'seat',
        )
        return ''
      }
      s.seatRecheck = 0
      s.seatVerified = true
      supersede(s, 'seat')
      notify(s, s.table + ' 場務已確認入座')
      return ''
    case 'payFail':
      if (s.stage !== 'ready') return invalid
      supersede(s, 'retry')
      notify(s, '模擬付款失敗，訂單保留，請重試', 'retry')
      return '模擬付款失敗，請重試'
    case 'pay':
      if (s.stage !== 'ready') return invalid
      supersede(s, 'retry')
      supersede(s, 'pickup')
      supersede(s, 'ready')
      s.stage = 'paid'
      if (owned?.status === 'check') checkTable(s)
      notify(s, s.code + ' 已付款取餐')
      return ''
    case 'report':
      if (
        !['paid', 'ready'].includes(s.stage) ||
        s.issue ||
        owned?.status !== 'mine' ||
        s.now >= s.end
      )
        return invalid
      s.seatRecheck = 0
      s.issue = true
      s.issueAt = s.now
      owned.status = 'blocked'
      supersede(s)
      supersede(s, 'seat')
      notify(s, s.table + ' 有人占位，已通知場務協助換桌', 'seat')
      return ''
    case 'move': {
      if (!s.issue) return invalid
      const valid = available(s)
      const t = arg === undefined ? valid[0] : valid.find((t) => t.id === arg)
      if (!t) {
        if (valid.length) return '這張桌不適用，請選擇其他合適的桌位'
        return s.stage === 'paid'
          ? '暫無合適桌位，優先候補中，已保留取餐號 ' + s.code
          : '暫無合適桌位，優先候補中，可先領餐'
      }
      const lost = s.now - s.issueAt
      s.end += lost
      s.issue = false
      s.issueAt = 0
      s.table = t.id
      s.seatVerified = false
      s.warned = false
      t.status = 'mine'
      supersede(s, 'seat')
      notify(s, '場務已安排 ' + t.id + '，補回 ' + lost + ' 分鐘，保留至 ' + clock(s.end), 'timed')
      warnIfDue(s)
      return ''
    }
    case 'stay':
      if (owned?.status !== 'check' || s.issue) return invalid
      owned.status = 'mine'
      s.nextCheck = s.now + 5
      supersede(s, 'seat')
      notify(s, '仍在用餐，' + clock(s.nextCheck) + ' 再查桌', 'seat')
      return ''
    case 'leave': {
      const t = arg === undefined ? owned : target
      if (!t || !['mine', 'blocked', 'check', 'busy'].includes(t.status)) return invalid
      if (t === owned && !s.issue) {
        if (s.stage !== 'paid') return '尚未付款取餐，無法確認離席'
        supersede(s)
        supersede(s, 'seat')
        s.seatRecheck = 0
        s.stage = 'done'
        s.nextCheck = 0
      }
      t.status = 'dirty'
      notify(s, t.id + ' 場務已核實離席，等待清潔')
      return ''
    }
    case 'clean': {
      const t = arg === undefined ? owned : target
      if (t?.status !== 'dirty') return invalid
      t.status = 'free'
      notify(s, t.id + ' 清潔完成，重新開放')
      allocate(s)
      return ''
    }
    default:
      return invalid
  }
}

// Deterministic latency for the UI loading state. A late request must not mutate
// a new demo session or another order after a reset.
export async function api(s: State, action: string, arg?: string | number): Promise<string> {
  const { epoch, code, stage, table } = s
  await new Promise((resolve) => setTimeout(resolve, 220))
  if (epoch !== s.epoch || code !== s.code || stage !== s.stage || table !== s.table)
    return '狀態已更新，請重新確認'
  return act(s, action, arg)
}
