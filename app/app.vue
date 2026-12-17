<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import FoodCourt from './components/FoodCourt.client.vue'
import Dish from './components/Dish.vue'
import { createState, api, clock, available, etaLabel, etaValue } from './utils/engine'
import './style.css'
const s = reactive(createState())
const shops = ['阿福牛肉麵', '小熊咖哩屋', '海味小食堂']
const dishes = ['紅燒牛肉麵', '雞肉咖哩飯', '烤鮭魚定食']
const second = ['清燉牛肉麵', '蔬菜咖哩飯', '鹽烤鯖魚定食']
const alternate = ref(false)
const soldMeals = reactive([
  [false, false],
  [false, false],
  [false, false],
])
async function toggleStock() {
  soldMeals[s.shop]![Number(alternate.value)] = !sold.value
  await run('sold', s.shop)
}
const dish = computed(() => (alternate.value ? second : dishes)[s.shop])
function switchMeal(value: boolean) {
  if (alternate.value === value) return
  alternate.value = value
  s.sold[s.shop] = !!soldMeals[s.shop]![Number(value)]
  if (s.stage === 'queue' && !sold.value) run('join')
}
const prices = [160, 180, 220]
const labels = {
  free: '空桌',
  busy: '使用中',
  held: '保留中',
  mine: '你的桌',
  blocked: '占位',
  check: '待查桌',
  dirty: '待清潔',
}
const stages = {
  cart: '選餐',
  queue: '候位中',
  paused: '候位暫停',
  offer: '輪到你了',
  sent: '等待接單',
  cooking: '備餐中',
  ready: '可以取餐了',
  paid: '已付款取餐',
  done: '謝謝光臨',
}
const role = ref(0),
  page = ref(0),
  verified = ref(false),
  error = ref(''),
  pending = ref(false)
const total = computed(() => s.qty * (prices[s.shop]! + (s.size === '加大' ? 20 : 0)))
const open = computed(() => ['cart', 'queue', 'paused', 'offer'].includes(s.stage))
const dining = computed(() => ['ready', 'paid'].includes(s.stage))
const mine = computed(() => s.tables.find((t) => t.id === s.table))
const options = computed(() => available(s))
const sold = computed(() => s.sold[s.shop])
const lookup = ref<HTMLDialogElement>()
const passcode = ref('123456')
const lookupError = ref('')
const activeRecord = computed(() => s.stage !== 'cart')
const pickupDue = computed(() => s.stage === 'ready' && s.now - s.readyAt >= 10)
const seatDue = computed(
  () =>
    dining.value &&
    s.now - s.readyAt >= 10 &&
    s.now < s.end &&
    !s.issue &&
    mine.value?.status === 'mine',
)
const needs = computed(() =>
  [s.chair ? '兒童椅' : '', s.stroller ? '推車位' : ''].filter(Boolean).join('、'),
)
const noSeatsText = computed(() => {
  const free = s.tables.filter((t) => t.status === 'free' && t.seats >= s.party)
  if (!free.length)
    return (
      '暫無 ' +
      s.party +
      ' 人可用的空桌' +
      (needs.value ? '，候位時會保留' + needs.value + '需求' : '') +
      '。'
    )
  const missing = []
  if (s.chair && !free.some((t) => t.chair)) missing.push('兒童椅')
  if (s.stroller && !free.some((t) => t.stroller)) missing.push('推車位')
  if (missing.length)
    return '目前的空桌缺少' + missing.join('、') + '。可候位等設備齊全的桌子，或返回修改需求。'
  if (s.chair && s.stroller && !free.some((t) => t.chair && t.stroller))
    return '目前沒有同時提供兒童椅與推車位的空桌。可候位或返回修改需求。'
  return '四人桌將優先安排給已候位的四人家庭，請等候合適桌位。'
})
const nextStep = computed(() => {
  if (s.issue)
    return s.stage === 'ready'
      ? '請場務核對被占用的桌位，若無合適空桌可先領餐。'
      : '請場務核對被占用的桌位，換桌後取餐號維持不變。'
  switch (s.stage) {
    case 'queue':
      return s.ahead ? '場務先釋出一桌給前面的家庭，再釋出下一張合適桌。' : '等場務釋出合適的桌位。'
    case 'offer':
      return '桌位已暫留，在倒數結束前確認送單。'
    case 'paused':
      return s.misses === 1 ? '按「恢復優先候位」繼續等待。' : '餐點還在購物車，可重新加入候位。'
    case 'sent':
      return '請到櫃位按「接單」。'
    case 'cooking':
      return '櫃位可以延後預估時間，餐點完成後按「餐點備妥」。'
    case 'ready':
      return '請由櫃位核對取餐號，收款後按「核對付款並領取」。'
    case 'paid':
      return '離開後由場務巡桌，確認離席並清潔桌面。'
    default:
      return '確認送單前，櫃位不會收到餐點。'
  }
})
function openLookup() {
  lookupError.value = ''
  passcode.value = '123456'
  const el = lookup.value
  if (!el) return
  try {
    el.showModal()
  } catch {
    el.setAttribute('open', '')
  }
}
function closeLookup() {
  const el = lookup.value
  if (!el) return
  try {
    el.close()
  } catch {
    el.removeAttribute('open')
  }
}
function jumpTop() {
  nextTick(() => {
    if (typeof window.scrollTo === 'function' && window.scrollY > 0) window.scrollTo(0, 0)
  })
}
function lookupOrder() {
  if (passcode.value !== '123456') {
    lookupError.value = '驗證碼不符，請輸入 123456。'
    return
  }
  if (!activeRecord.value) {
    lookupError.value = '這次示範還沒有候位或訂單。'
    return
  }
  verified.value = true
  closeLookup()
  page.value = 2
  role.value = 0
  jumpTop()
}
function switchRole(i: number) {
  role.value = i
  jumpTop()
}
function goBack() {
  page.value = page.value === 1 ? 0 : 1
  jumpTop()
}
function choose(i: number) {
  if (s.shop !== i) {
    alternate.value = false
    s.note = ''
  }
  s.shop = i
  s.sold[i] = !!soldMeals[i]![Number(alternate.value)]
  page.value = 1
  jumpTop()
  error.value = ''
  if (s.stage === 'queue' && !sold.value) run('join')
}
function showSeats() {
  verified.value = true
  page.value = 2
  jumpTop()
}
function reset() {
  alternate.value = false
  soldMeals.forEach((a) => a.fill(false))
  Object.assign(s, createState())
  page.value = role.value = 0
  verified.value = false
  jumpTop()
  error.value = ''
}
async function run(action: string, arg?: string | number) {
  if (pending.value) return
  error.value = ''
  pending.value = true
  try {
    error.value = await api(s, action, arg)
    if (!error.value && action === 'cancel') page.value = 1
    if (!error.value && action === 'confirm') page.value = 2
    if (!error.value && ['cancel', 'confirm', 'select', 'join'].includes(action)) jumpTop()
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <header>
    <div class="line wrap">
      <strong class="brand"
        ><svg
          xmlns="http://www.w3.org/2000/svg"
          width="50"
          height="52"
          viewBox="0 0 64 66"
          aria-hidden="true"
        >
          <path fill="#075447" d="M21 58h22v3a2 2 0 0 1-2 2H23a2 2 0 0 1-2-2z" />
          <path fill="#00816a" d="M4 35h56c-1 14-13 25-28 25S5 49 4 35" />
          <ellipse cx="32" cy="35" rx="29" ry="6.5" fill="#075447" />
          <ellipse cx="32" cy="34.5" rx="26" ry="4.6" fill="#ffdf95" />
          <path
            d="M14 45q3 5 8 7"
            fill="none"
            stroke="#8ce1bb"
            stroke-width="3"
            stroke-linecap="round"
          />
          <path
            d="M32 36C28 32 17 22 17 15a15 15 0 0 1 30 0c0 7-11 17-15 21Z"
            fill="#f66337"
            stroke="#fffdf3"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <circle cx="32" cy="15" r="6.2" fill="#fffdf3" /></svg
        >來企呷飯</strong
      >
      <span class="location">晴光百貨　·　B1 美食街</span
      ><button class="find-order" :disabled="pending" type="button" @click="openLookup">
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15.5 15.5 6 6" /></svg
        >查訂單</button
      ><button class="reset" @click="reset" :disabled="pending">↻　重來</button>
    </div>
  </header>
  <dialog class="lookup" ref="lookup" aria-labelledby="lookup-title">
    <div class="line">
      <h2 id="lookup-title">找回候位與訂單</h2>
      <button aria-label="關閉查詢" @click="closeLookup">×</button>
    </div>
    <p>本頁使用測試手機 0900 000 000。驗證碼已帶入，不會發送簡訊。</p>
    <label
      >示範驗證碼<input
        v-model="passcode"
        inputmode="numeric"
        pattern="[0-9]{6}"
        autocomplete="off"
        maxlength="6"
        @keyup.enter="lookupOrder"
    /></label>
    <p v-if="lookupError" role="alert" class="notice">{{ lookupError }}</p>
    <button class="primary" @click="lookupOrder">驗證並查看訂單</button>
    <small>僅限本次示範。重整、關閉頁面或按「重來」會清空紀錄。</small>
  </dialog>
  <nav aria-label="切換角色">
    <button
      v-for="(r, i) in ['顧客', '櫃位與場務']"
      :key="r"
      :class="{ on: role === i }"
      :aria-pressed="role === i"
      @click="switchRole(i)"
    >
      {{ r }}
    </button>
  </nav>
  <div class="request-status" role="status" aria-atomic="true">{{ pending ? '處理中…' : '' }}</div>
  <main
    :inert="pending || undefined"
    :aria-busy="pending"
    class="wrap"
    :class="{ 'staff-view': role }"
  >
    <section class="guest">
      <p class="roletitle">顧客端　家長的手機畫面</p>
      <div class="line">
        <small class="tag">顧客　/　{{ s.party }} 人</small
        ><small
          >親子預約區　·　{{ s.tables.filter((t) => t.status === 'free').length }} / 4 桌空閒</small
        >
      </div>
      <template v-if="!page">
        <div class="notice" v-if="s.stage === 'offer'">
          選餐倒數 {{ s.expires - s.now }} 分鐘 · {{ s.table }}
        </div>
        <h1>帶孩子吃飯，<em>不用分頭顧位。</em></h1>
        <p>拖曳看四周，點地面圓圈前進，點店名選餐。想繞一圈就選「自由走動」。</p>
        <div class="scene"><FoodCourt :active="s.shop" @choose="choose" /></div>
        <small class="credit"
          >空間設計參考台北 101 B1 美食街。AI 環景示意，店家與動線為虛構。</small
        >
        <div class="line">
          <h2>今天想吃什麼？</h2>
          <small>場景與餐點為 AI 示意圖</small>
        </div>
        <div class="cards">
          <button v-for="(shop, i) in shops" :key="shop" @click="choose(i)">
            <Dish :index="i" /><b>{{ shop }}</b
            ><small>{{
              s.sold[i] ? '選其他餐點' : s.shop === i && alternate ? second[i] : dishes[i]
            }}</small
            ><span>NT$ {{ prices[i] }}　›</span>
          </button>
        </div>
      </template>
      <template v-else>
        <div class="line">
          <h1>
            {{
              s.stage === 'cart'
                ? page === 1
                  ? '選好餐點'
                  : '選擇座位'
                : s.stage === 'paused' && s.misses > 1
                  ? '候位已取消'
                  : stages[s.stage]
            }}
          </h1>
          <button v-if="open" @click="goBack">
            {{ page === 1 ? '換一家店' : '修改餐點' }}
          </button>
        </div>
        <ol v-if="!open" class="steps" aria-label="訂單進度">
          <li
            v-for="(step, i) in ['送單', '備餐', '取餐', '用餐', '完成']"
            :key="step"
            :aria-current="
              ['sent', 'cooking', 'ready', 'paid', 'done'][i] === s.stage ? 'step' : undefined
            "
            :class="{ past: i < ['sent', 'cooking', 'ready', 'paid', 'done'].indexOf(s.stage) }"
          >
            {{ step }}
          </li>
        </ol>
        <div v-if="s.stage === 'offer'" class="notice">
          {{ s.table }} 暫留至 {{ clock(s.expires) }}　還有
          {{ s.expires - s.now }} 分鐘，確認才會送單
        </div>
        <div v-if="s.stage === 'queue'" class="notice">
          前面 {{ s.ahead }} 組 ·
          {{ s.ahead ? '快輪到你了' : '下一張合適的桌位就輪到你' }}。同館換餐保留順位，尚未送單。
        </div>
        <div v-if="sold && open" class="notice">
          餐點已售完，可修改餐點或換店。{{ s.stockGrace ? '已延長 3 分鐘' : '' }}
        </div>
        <div class="meal">
          <Dish :index="s.shop" />
          <div>
            <small>{{ shops[s.shop] }}　·　{{ s.shop + 1 }} 號櫃</small>
            <h2>{{ dish }} × {{ s.qty }}</h2>
            <b>NT$ {{ total }}</b
            >　{{ s.size }} · 取餐付款
          </div>
        </div>
        <template v-if="page === 1 && open">
          <div class="row">
            <button :class="{ on: !alternate }" @click="switchMeal(false)">
              {{ dishes[s.shop] }}</button
            ><button :class="{ on: alternate }" @click="switchMeal(true)">
              {{ second[s.shop] }}
            </button>
          </div>
          <div class="line">
            數量
            <div>
              <button aria-label="減少一份" :disabled="s.qty <= 1" @click="s.qty--">−</button>　{{
                s.qty
              }}　<button aria-label="增加一份" :disabled="s.qty >= 10" @click="s.qty++">＋</button>
            </div>
          </div>
          <div class="line">
            份量
            <div>
              <button
                v-for="v in ['正常', '加大']"
                :key="v"
                :class="{ on: s.size === v }"
                @click="s.size = v"
              >
                {{ v }}{{ v === '加大' ? ' +20' : '' }}
              </button>
            </div>
          </div>
          <label
            >餐點備註<input v-model="s.note" maxlength="80" placeholder="例如：不要蔥，湯另外裝"
          /></label>
          <template v-if="s.stage === 'cart'">
            <div class="line people">
              用餐人數
              <div>
                <button v-for="i in 5" :key="i" :class="{ on: s.party === i }" @click="s.party = i">
                  {{ i }}{{ i === 5 ? '+' : '' }}
                </button>
              </div>
            </div>
            <p v-if="s.party > 4">超過 4 人請洽場務協助併桌。</p>
            <label><input type="checkbox" v-model="s.chair" /> 兒童椅</label>　<label
              ><input type="checkbox" v-model="s.stroller" /> 推車位</label
            >
          </template>
          <p v-if="!verified">模擬手機驗證　0900 000 000　·　驗證碼 123456</p>
          <button
            class="primary sticky"
            :disabled="sold || s.party > 4 || pending"
            @click="showSeats"
          >
            {{ !verified ? '以測試手機驗證並選位' : '返回桌位' }}　→
          </button>
        </template>
        <template v-else>
          <p v-if="s.note">備註　{{ s.note }}</p>
          <div v-if="!open" class="ticket">
            <div>
              取餐號<strong>{{ s.code }}</strong>
            </div>
            <div>
              預約桌<strong>{{ s.table }}</strong>
            </div>
            <div>
              {{ etaLabel(s)
              }}<strong :class="{ textual: !/^\d/.test(etaValue(s)) }">{{ etaValue(s) }}</strong>
            </div>
          </div>
          <p v-if="s.stage === 'sent' || s.stage === 'cooking'">
            備餐期間不計時。餐點備妥後，桌位保留 60 分鐘。{{
              s.stage === 'cooking' ? '取消請洽櫃位。' : ''
            }}
          </p>
          <p class="notice" v-if="s.stage === 'cooking' && s.eta <= s.now">
            已超過預估時間，正在等櫃位更新。用餐倒數尚未開始。
          </p>
          <p class="notice" v-if="s.stage === 'sent' && s.now >= s.sentAt + 5">
            櫃位尚未接單。你可繼續等候，或按下方的「取消訂單」。
          </p>
          <p v-if="s.seatRecheck && !s.issue" class="notice">
            場務正在找你，請到 {{ s.table }} 入座或向場務回報。桌位與訂單仍保留。
          </p>
          <p v-if="s.stage === 'ready'">請出示本頁與取餐號，至 {{ s.shop + 1 }} 號櫃付款取餐。</p>
          <p v-if="s.issue" class="notice">
            場務處理中，優先候補{{ s.stage === 'ready' ? '，可先取餐' : '' }}。核實後補回等待時間。
          </p>
          <p v-else-if="dining && s.now >= s.end" class="notice">
            保留時間已到，請等場務查桌。{{ s.stage === 'ready' ? '餐點仍可在櫃位核對付款。' : '' }}
          </p>
          <p v-else-if="dining">
            用餐剩 {{ Math.max(0, s.end - s.now) }} 分鐘　·　離席後由場務巡桌
          </p>
          <div class="line">
            <h2>親子預約區</h2>
            <small>↑ {{ s.shop + 1 }} 號櫃取餐</small>
          </div>
          <div class="countermap">
            <span v-for="(shop, i) in shops" :key="shop" :class="{ selected: s.shop === i }"
              >{{ i + 1 }} 號櫃<br />{{ shop }}</span
            >
          </div>
          <div class="map">
            <button
              v-for="t in s.tables"
              :key="t.id"
              :class="{ on: t.id === s.table }"
              :disabled="s.stage !== 'cart' || !options.includes(t) || !!s.ahead || pending"
              @click="run('select', t.id)"
            >
              <b>{{ t.id }}　{{ t.seats }} 人 · {{ labels[t.status] }}</b
              ><small>{{ t.chair ? '兒童椅 ' : '' }}{{ t.stroller ? '推車位' : '' }}</small>
            </button>
          </div>
          <p v-if="s.stage === 'cart' && options.length && !s.ahead">
            請點選一張適合的空桌，下一步確認。
          </p>
          <p v-if="open && !options.length && !s.table">
            {{ noSeatsText }}
          </p>
          <button
            v-if="s.stage === 'paused' || (s.stage === 'cart' && (!options.length || s.ahead))"
            class="primary sticky"
            @click="run('join')"
          >
            {{ s.stage === 'paused' && s.misses === 1 ? '恢復優先候位' : '加入候位' }}
          </button>
          <button
            v-if="s.stage === 'offer'"
            class="primary sticky"
            :disabled="sold || pending"
            @click="run('confirm')"
          >
            確認送單　NT$ {{ total }}
          </button>
          <button
            v-if="['sent', 'queue', 'offer', 'paused'].includes(s.stage)"
            @click="run('cancel')"
          >
            {{ s.stage === 'sent' ? '取消訂單' : '取消候位與選桌' }}
          </button>
          <button class="support" v-if="dining && !s.issue && s.end > s.now" @click="run('report')">
            桌位被占用，請場務協助
          </button>
          <button v-if="s.stage === 'done'" @click="reset">再逛一次</button>
        </template></template
      >
      <p v-if="page === 2 && s.stage !== 'done'" class="desktoptip">
        {{ nextStep }}
      </p>
      <p class="mobiletip" v-if="page === 2 && s.stage !== 'done'">
        {{ nextStep
        }}<template v-if="['queue', 'sent', 'cooking', 'ready', 'paid'].includes(s.stage)">
          點上方「櫃位與場務」切換角色。</template
        >
      </p>
    </section>
    <aside>
      <p class="roletitle staff">店家端　櫃位與場務</p>
      <article class="control">
        <div class="line">
          <b>模擬時間</b><strong>{{ clock(s.now) }}</strong>
        </div>
        <div class="row">
          <button v-for="n in [1, 3, 5, 10, 50]" :key="n" @click="run('tick', n)">
            +{{ n }} 分
          </button>
        </div>
      </article>
      <article>
        <div class="line">
          <h2>櫃位接單</h2>
          <small class="tag">{{ open ? '尚無訂單' : stages[s.stage] }}</small>
        </div>
        <template v-if="open"
          ><p>顧客確認桌位後，訂單會出現在這裡。</p>
          <button @click="toggleStock" :disabled="pending">
            {{ dish }} · {{ sold ? '恢復供應' : '模擬售完' }}
          </button></template
        >
        <template v-else>
          <b>{{ s.code }}　{{ dish }} × {{ s.qty }} · {{ s.size }}</b>
          <p>{{ s.note || '無備註' }}　NT$ {{ total }}</p>
          <button class="primary" v-if="s.stage === 'sent'" @click="run('accept')">接單</button>
          <div v-if="s.stage === 'cooking'">
            <p :class="{ notice: s.eta <= s.now }">
              {{
                s.eta <= s.now
                  ? '出餐已逾時，請更新時間或標記備妥。'
                  : '預計 ' + clock(s.eta) + ' 出餐'
              }}
            </p>
            <button @click="run('delay', 5)">延後 5 分</button
            ><button class="on" @click="run('ready')">餐點備妥</button>
          </div>
          <div v-if="s.stage === 'ready'">
            <p v-if="pickupDue" class="status-note">
              {{
                s.pickupVerified
                  ? '未領餐已查核，請保留訂單等候付款。'
                  : '餐點已等候至少 10 分鐘，請場務查核。'
              }}
            </p>
            <button @click="run('payFail')">付款失敗</button
            ><button class="on" @click="run('pay')">核對付款並領取</button>
          </div>
        </template>
      </article>
      <article>
        <div class="line">
          <h2>場務巡桌</h2>
          <button v-if="s.stage === 'cart'" @click="run('full')">模擬滿座</button>
        </div>
        <div class="row tables">
          <span v-for="t in s.tables" :key="t.id" :class="t.status"
            >{{ t.id }}<small>{{ labels[t.status] }}</small></span
          >
        </div>
        <button
          v-if="open && s.party <= 2 && !s.table"
          :aria-pressed="!!s.waitingFour"
          @click="run('fourWaiting')"
        >
          {{ s.waitingFour ? '取消模擬四人候位' : '模擬四人候位' }}
        </button>
        <p v-if="s.waitingFour && open">
          一組四人家庭等候中，一般候位優先保留四人桌。占位換桌由場務優先處理。
        </p>
        <div class="followup" v-if="pickupDue || seatDue">
          <b>現場查核 · {{ s.code }}</b>
          <p>領餐與入座分開確認，查核不會結單或釋出桌位。</p>
          <div v-if="pickupDue">
            <span v-if="s.pickupVerified">✓ 未領餐已查核，待付款</span>
            <button v-else class="on" @click="run('verify')">核實未領餐</button>
          </div>
          <div v-if="seatDue">
            <span v-if="s.seatVerified">✓ {{ s.table }} 已核實入座</span>
            <template v-else>
              <p v-if="s.seatRecheck">
                {{ s.table }} 尚未到場，已提醒家長。{{ clock(s.seatRecheck) }} 再查。
              </p>
              <button @click="run('verifySeat')">{{ s.table }} 核實已入座</button>
              <button v-if="!s.seatRecheck" @click="run('absent')">確認尚未到場</button>
            </template>
          </div>
        </div>
        <button v-if="s.tables.some((t) => t.status === 'busy')" @click="run('free')">
          釋出一桌
        </button>
        <button v-if="s.issue && options.length" @click="run('steal', options[0]?.id)">
          模擬他人入座
        </button>
        <button v-if="s.issue" class="on" @click="run('move')">核實換桌並補時</button>
        <button v-if="mine?.status === 'check' && s.stage === 'paid'" @click="run('stay')">
          仍在用餐，5 分後再查
        </button>
        <template v-for="t in s.tables" :key="t.id"
          ><button v-if="t.status === 'dirty'" @click="run('clean', t.id)">
            {{ t.id }} 清潔完成</button
          ><button
            v-else-if="
              t.status === 'blocked' ||
              (t.status === 'check' && (t.id !== s.table || s.stage === 'paid')) ||
              (t.status === 'mine' && s.stage === 'paid')
            "
            @click="run('leave', t.id)"
          >
            {{ t.id }} 確認離席
          </button></template
        >
      </article>
    </aside>
    <div class="messages" aria-live="polite">
      <b>LINE 提醒　·　模擬</b>
      <p
        v-for="(m, i) in s.messages.slice(0, 3)"
        :key="i"
        :class="{ expired: m.includes('已失效') }"
      >
        {{ m }}
      </p>
      <p v-if="!s.messages.length">候位、出餐及用餐提醒會顯示在這裡。</p>
    </div>
  </main>
  <button class="error" v-if="error" role="alert" @click="error = ''">{{ error }}　×</button>
</template>
