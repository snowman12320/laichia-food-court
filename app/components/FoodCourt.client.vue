<script setup lang="ts">
import Panorama from './Panorama.vue'
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  canWalk,
  clamp,
  delta,
  distance,
  lap,
  pi,
  pick,
  route,
  shops,
  slide,
  spawn,
  tables,
  camera,
  type Point,
} from '../court/nav'
import { renderer, type Renderer } from '../court/renderer'
import { stores } from '../court/art'

defineProps<{ active: number }>()
const emit = defineEmits<{ choose: [index: number] }>()
const surface = ref<HTMLCanvasElement>(),
  root = ref<HTMLElement>()
const hasTour = ref(typeof Image !== 'undefined' && typeof ResizeObserver !== 'undefined')
const pan = ref(hasTour.value)
const tourView = ref<InstanceType<typeof Panorama>>()
const unavailable = ref(false),
  expanded = ref(false),
  touring = ref(false),
  view = ref(1),
  near = ref(-1)
const pin = ref(''),
  hint = ref(''),
  stickX = ref(0),
  stickY = ref(0)
const p = spawn(),
  pressed = new Set<string>()
let path: Point[] = [],
  frame = 0,
  last = 0,
  scene: Renderer | undefined,
  observer: ResizeObserver | undefined,
  width = 1,
  height = 1
let stickId = -1,
  restore = '',
  noteTimer: ReturnType<typeof setTimeout> | undefined
let drag:
  { id: number; x: number; y: number; yaw: number; tilt: number; moved: boolean } | undefined
function message(t: string) {
  clearTimeout(noteTimer)
  hint.value = t
  noteTimer = setTimeout(() => {
    hint.value = ''
  }, 2050)
}
function draw() {
  if (!scene || width < 2 || height < 2) return
  const c = camera(p, width / height, view.value)
  scene.render(
    c,
    p,
    view.value === 2 || (view.value === 0 && Math.hypot(c.x - p.x, c.z - p.z) > 1.8),
  )
  pin.value =
    'translate(' +
    (50 + p.x * 2.77) +
    ' ' +
    (50 + p.z * 2.77) +
    ') rotate(' +
    (p.yaw * 180) / pi +
    ')'
  near.value = shops.findIndex((s) => distance(p, s) < 5.7)
}
function resize() {
  const el = surface.value
  if (!el || !scene) return
  width = el.clientWidth
  height = el.clientHeight
  if (!width || !height) return
  const max = scene.gpu ? 2400000 : 570000
  const density = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(max / (width * height)))
  el.width = Math.max(1, Math.round(width * density))
  el.height = Math.max(1, Math.round(height * density))
  draw()
}
function cancelRoute() {
  path = []
  touring.value = false
}
function release() {
  pressed.clear()
  stickId = -1
  stickX.value = stickY.value = 0
  drag = undefined
}
function reset() {
  if (pan.value) {
    tourView.value?.reset()
    return
  }
  cancelRoute()
  release()
  Object.assign(p, spawn())
  view.value = 1
  hint.value = ''
  draw()
}
function request() {
  if (!frame) frame = requestAnimationFrame(update)
}
function update(now: number) {
  frame = 0
  const dt = Math.min(0.055, Math.max(0.001, (now - last) / 1000))
  last = now
  const x = p.x,
    z = p.z
  const key = (a: string, b: string) => Number(pressed.has(a) || pressed.has(b))
  const turn = key('arrowright', 'l') - key('arrowleft', 'j')
  const forward = key('w', 'arrowup') - key('s', 'arrowdown') - stickY.value
  const strafe =
    key('d', view.value === 2 ? 'arrowright' : '') -
    key('a', view.value === 2 ? 'arrowleft' : '') +
    stickX.value
  const walking = Math.hypot(forward, strafe) > 0.06
  if (walking || turn) {
    cancelRoute()
    if (view.value !== 2) p.yaw += turn * 2.18 * dt
    const yaw = view.value === 2 ? 0 : p.yaw
    const dx = forward * Math.sin(yaw) + strafe * Math.cos(yaw),
      dz = -forward * Math.cos(yaw) + strafe * Math.sin(yaw)
    const step = ((pressed.has('shift') ? 5.5 : 3.4) * dt) / Math.max(1, Math.hypot(dx, dz))
    if (walking) {
      slide(p, dx * step, dz * step)
      p.angle += delta(Math.atan2(dx, -dz) - p.angle) * Math.min(1, dt * 15)
      if (view.value === 2) p.yaw = p.angle
    }
  } else if (path.length) {
    const target = path[0]!,
      dist = distance(p, target)
    const angle = Math.atan2(target.x - p.x, p.z - target.z)
    const step = Math.min(dist, dt * (touring.value ? 3.8 : 4.5))
    if (dist > 0.001) {
      p.angle += delta(angle - p.angle) * Math.min(1, dt * 12)
      if (!drag) {
        let look = angle
        if (touring.value) {
          const shop = shops.find((t) => distance(p, t) < 6)
          if (shop) {
            const weight = clamp((6 - distance(p, shop)) / 2.8, 0, 1)
            look += delta(Math.atan2(shop.x - p.x, p.z - shop.z) - angle) * weight * 0.85
          }
        }
        p.yaw += delta(look - p.yaw) * Math.min(1, dt * 5)
      }
      slide(p, ((target.x - x) * step) / dist, ((target.z - z) * step) / dist)
    }
    if (dist <= step + 0.001) {
      p.x = target.x
      p.z = target.z
      path.shift()
    } else if (distance(p, { x, z }) < 0.0001) {
      cancelRoute()
      message('前方有桌椅，請點走道')
    }
    if (touring.value && !path.length) {
      touring.value = false
      message('繞行完成，回到起點')
    }
  }
  const moved = distance(p, { x, z })
  if (moved > 0.0001) p.step += moved * 3.22
  else p.step = 0
  draw()
  if (pressed.size || stickId !== -1 || path.length || moved) request()
}
function tour() {
  if (touring.value) {
    cancelRoute()
    return
  }
  release()
  path = lap(p)
  touring.value = true
  p.tilt = 0.194
  request()
}
function perspective() {
  view.value = view.value === 1 ? 0 : 1
  if (view.value === 1) p.angle = p.yaw
  draw()
}
function mapView() {
  view.value = view.value === 2 ? 1 : 2
  draw()
}
function goto(point: Point) {
  cancelRoute()
  if (!canWalk(point.x, point.z)) {
    let best = Infinity,
      chosen: Point | undefined
    for (let i = 0; i < 24; i++) {
      const a = (i * pi) / 12
      for (const r of [0.5, 1, 1.5, 2]) {
        const q = { x: point.x + r * Math.sin(a), z: point.z + r * Math.cos(a) }
        if (canWalk(q.x, q.z) && distance(q, p) < best) {
          chosen = q
          best = distance(q, p)
        }
      }
    }
    if (!chosen) {
      message('請點選空曠的走道')
      return
    }
    point = chosen
  }
  path = route(p, point)
  if (path.length) request()
  else message('請改點附近的走道')
}
function down(e: PointerEvent) {
  if (drag || e.button !== 0) return
  const el = surface.value!
  el.focus({ preventScroll: true })
  el.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: p.yaw, tilt: p.tilt, moved: false }
}
function move(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  if (Math.hypot(dx, dy) > 5) drag.moved = true
  if (!drag.moved || view.value === 2) return
  if (touring.value) cancelRoute()
  p.yaw = drag.yaw - (dx / width) * 4.25
  p.tilt = clamp(drag.tilt - (dy / height) * 0.95, -0.22, 0.66)
  draw()
}
function up(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const moved = drag.moved
  drag = undefined
  if (moved) return
  const rect = surface.value!.getBoundingClientRect(),
    aspect = width / height
  const target = pick(
    camera(p, aspect, view.value),
    (e.clientX - rect.left) / width,
    (e.clientY - rect.top) / height,
    aspect,
  )
  if (!target) return
  if (view.value === 2 && (Math.abs(target.x) >= 13.84 || Math.abs(target.z) >= 13.84)) {
    const i = shops.findIndex((s) => distance(target, s) < 5.2)
    if (i !== -1) choose(i)
    return
  }
  if (target.shop !== -1 && view.value !== 2) {
    choose(target.shop)
    return
  }
  goto(target)
}
function stick(e: PointerEvent) {
  if (e.type === 'pointerdown') {
    if (stickId !== -1) return
    stickId = e.pointerId
    ;(e.currentTarget as HTMLElement).setPointerCapture(stickId)
    cancelRoute()
  }
  if (e.pointerId !== stickId) return
  if (e.type === 'pointercancel' || e.type === 'pointerup' || e.type === 'lostpointercapture') {
    stickId = -1
    stickX.value = stickY.value = 0
    return
  }
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const dx = e.clientX - box.left - box.width / 2,
    dy = e.clientY - box.top - box.height / 2
  const len = Math.max(box.width * 0.32, Math.hypot(dx, dy))
  stickX.value = dx / len
  stickY.value = dy / len
  request()
}
function key(e: KeyboardEvent) {
  const k = e.key.toLowerCase()
  if (e.type === 'keyup') {
    pressed.delete(k)
    return
  }
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    (!expanded.value && !root.value?.contains(document.activeElement))
  )
    return
  if (pan.value && !['home', 'escape', 'f', '1', '2', '3'].includes(k)) return
  if (
    [
      'w',
      'a',
      's',
      'd',
      'arrowleft',
      'arrowright',
      'arrowup',
      'arrowdown',
      'j',
      'l',
      'shift',
    ].includes(k)
  ) {
    e.preventDefault()
    pressed.add(k)
    request()
    return
  }
  if (e.repeat) return
  if (k === 'escape' && expanded.value) close()
  else if (k === 'home') reset()
  else if (k === 'v') perspective()
  else if (k === 'm') mapView()
  else if (k === 'f') toggle()
  else if (k === 'e' && near.value >= 0) choose(near.value)
  else if (/^[123]$/.test(k)) choose(Number(k) - 1)
  else return
  e.preventDefault()
}
function collapse() {
  if (!expanded.value) return
  expanded.value = false
  document.body.style.overflow = restore
  release()
  requestAnimationFrame(resize)
}
function fullscreenChanged() {
  if (!document.fullscreenElement) collapse()
}
function close() {
  if (root.value && document.fullscreenElement === root.value)
    document.exitFullscreen?.().catch(() => {})
  collapse()
}
function toggle() {
  if (expanded.value) {
    close()
    return
  }
  restore = document.body.style.overflow
  expanded.value = true
  document.body.style.overflow = 'hidden'
  const box = root.value!
  // CSS presentation also covers browsers that deny native fullscreen for local files.
  try {
    box.requestFullscreen?.().catch(() => {})
  } catch {}
  if (pan.value) tourView.value?.focus()
  else surface.value?.focus({ preventScroll: true })
  requestAnimationFrame(resize)
}
function choose(i: number) {
  cancelRoute()
  close()
  emit('choose', i)
}
function interrupted() {
  release()
  cancelRoute()
}
function switchMode() {
  interrupted()
  cancelAnimationFrame(frame)
  frame = 0
  observer?.disconnect()
  scene?.dispose()
  scene = undefined
  unavailable.value = false
  pan.value = !pan.value
  view.value = 1
  hint.value = ''
  nextTick(() => {
    if (pan.value) tourView.value?.focus()
    else {
      startWalking()
      surface.value?.focus({ preventScroll: true })
    }
  })
}
function failed() {
  if (!pan.value) return
  pan.value = false
  unavailable.value = true
  close()
}
function startWalking() {
  const el = surface.value
  if (!el || typeof ResizeObserver === 'undefined') {
    unavailable.value = true
    return
  }
  try {
    const started = Date.now()
    scene = renderer(el)
    observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    if (Date.now() - started > 6000) {
      observer.disconnect()
      scene.dispose()
      scene = undefined
      unavailable.value = true
    }
  } catch {
    unavailable.value = true
    return
  }
}
onMounted(() => {
  if (!pan.value) startWalking()
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', key)
  window.addEventListener('blur', interrupted)
  document.addEventListener('fullscreenchange', fullscreenChanged)
})
onBeforeUnmount(() => {
  close()
  observer?.disconnect()
  scene?.dispose()
  scene = undefined
  clearTimeout(noteTimer)
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown', key)
  window.removeEventListener('keyup', key)
  window.removeEventListener('blur', interrupted)
  document.removeEventListener('fullscreenchange', fullscreenChanged)
})
</script>

<template>
  <div class="walk" ref="root" :class="{ expanded, plan: !pan && view === 2 }">
    <div v-if="unavailable && !pan" class="simple">
      <strong>晴光美食街</strong
      ><span class="offline-tip">目前無法載入導覽，可以直接選店點餐。</span>
      <button v-if="expanded" @click="close">退出全螢幕</button>
      <button v-if="hasTour" @click="switchMode">重試環景</button
      ><button v-for="(s, i) in stores" :key="s.name" @click="choose(i)">{{ s.name }}</button>
    </div>
    <template v-else>
      <Panorama v-if="pan" ref="tourView" :expanded="expanded" @choose="choose" @failed="failed" />
      <canvas
        v-else
        ref="surface"
        tabindex="0"
        aria-label="3D 美食街。WASD 移動、左右鍵轉向，數字 1 到 3 選店，M 俯瞰，V 切換視角，F 全螢幕，Home 復位。"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="drag = undefined"
      />
      <button
        class="mini"
        v-if="!pan && view !== 2"
        @click="mapView"
        aria-label="俯瞰美食街"
        title="俯瞰美食街 (M)"
      >
        <svg viewBox="0 0 100 100">
          <rect x="5" y="5" width="90" height="90" rx="12" fill="#fff7dc" />
          <rect x="19" y="19" width="62" height="62" rx="6" fill="#efd1a2" />
          <path
            d="M18 17H83V83H17V17"
            stroke="#687f6c"
            stroke-width="1.1"
            stroke-dasharray="3 3"
            fill="none"
          />
          <rect
            v-for="(t, j) in tables"
            :key="j"
            :x="47 + t.x * 2.77"
            :y="48 + t.z * 2.77"
            width="6"
            height="4"
            rx="1"
            :fill="t.reserved ? '#047969' : '#ad8867'"
          />
          <g
            v-for="(s, i) in shops"
            :key="i"
            :transform="'translate(' + (50 + s.x * 2.77) + ' ' + (50 + s.z * 2.77) + ')'"
          >
            <circle r="8" :fill="stores[i]?.dark" />
            <text text-anchor="middle" y="3.5" fill="white" font-size="10" font-weight="800">
              {{ i + 1 }}
            </text>
          </g>
          <g :transform="pin">
            <path d="M0 -10L7 7L0 4L-7 7Z" fill="#1264e0" stroke="white" stroke-width="2" />
          </g>
        </svg>
      </button>
      <button v-else-if="!pan" class="back" @click="mapView">← 回到街景</button>
      <div class="actions">
        <button @click="reset" title="回到起點 (Home)" aria-label="回到起點">
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
          >
            <path d="M4 4V10H10M4 10a8 8 0 1 1 1 7" />
          </svg>
        </button>
        <button v-if="hasTour" class="switch" @click="switchMode">
          {{ pan ? '自由走動' : '360° 環景' }}
        </button>
        <button class="screen" @click="toggle">
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
          >
            <path
              :d="
                expanded
                  ? 'M1 6H6V1M14 1V6H19M1 14H6V19M14 19V14H19'
                  : 'M2 7V2H7M13 2H18V7M2 13V18H7M13 18H18V13'
              "
            /></svg
          >{{ expanded ? '退出全螢幕' : '全螢幕' }}
        </button>
      </div>
      <div
        v-if="!pan"
        class="pad"
        role="group"
        aria-label="移動搖桿"
        @pointerdown="stick"
        @pointermove="stick"
        @pointerup="stick"
        @pointercancel="stick"
        @lostpointercapture="stick"
      >
        <i :style="{ transform: 'translate(' + stickX * 65 + '%,' + stickY * 65 + '%)' }" />
      </div>
      <div v-if="!pan" class="tools">
        <button v-if="view !== 2" @click="perspective">
          {{ view === 0 ? '第一人稱' : '第三人稱' }}
        </button>
        <button class="auto" @click="tour">{{ touring ? 'Ⅱ 停止導覽' : '▶ 逛一圈' }}</button>
      </div>
      <div class="caption" v-if="!pan && (hint || near >= 0 || expanded)">
        <span v-if="hint">{{ hint }}</span>
        <button v-else-if="near >= 0" class="order" @click="choose(near)">
          {{ stores[near]?.name }}　點餐 ›
        </button>
        <span v-else-if="view === 2">點走道移動 · 綠色為親子桌</span>
        <span class="tip" v-else>拖曳轉向 · 點地面移動 · 點店面選餐</span>
      </div>
      <div class="directory" v-if="!pan && view === 2">
        <button v-for="(s, i) in stores" :key="i" @click="choose(i)">
          <b :style="{ background: s.dark }">{{ i + 1 }}</b
          >{{ s.name }}
        </button>
      </div>
    </template>
  </div>
</template>
<style scoped>
.walk {
  position: relative;
  height: 100%;
  width: 100%;
  isolation: isolate;
  overflow: hidden;
  background: #ecf1e8;
  user-select: none;
  color: #fff;
  container-type: inline-size;
  --gap: 14px;
}
.walk.expanded {
  position: fixed;
  inset: 0;
  z-index: 9999;
  height: 100vh;
  height: 100dvh;
  width: 100vw;
  border-radius: 0;
  --gap: max(18px, env(safe-area-inset-left), env(safe-area-inset-right));
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
  outline-offset: -3px;
}
canvas:active {
  cursor: grabbing;
}
button {
  border: 1px solid #ffffff45;
  background: #173932e8;
  color: white;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 30px;
  padding: 0 15px;
  height: 40px;
  font-size: 14px;
  font-weight: 700;
  box-shadow: 0 3px 12px #14372e22;
  white-space: nowrap;
}
button:hover:enabled {
  background: #15534b;
  color: white;
  transform: none;
}
.actions,
.tools,
.directory {
  position: absolute;
  display: flex;
  gap: 7px;
  right: var(--gap);
}
.actions,
.mini,
.back {
  top: max(var(--gap), env(safe-area-inset-top));
}
.actions button:first-child {
  width: 40px;
  padding: 0;
}
.screen,
.order {
  background: #ffcf55;
  color: #302e1a;
  border-color: #ffedac;
}
.mini,
.back {
  position: absolute;
  left: var(--gap);
}
.mini {
  padding: 3px;
  width: 104px;
  height: 104px;
  border-radius: 19px;
  background: #183a33dd;
}
.mini svg {
  height: 100%;
  width: 100%;
}
.tools,
.caption,
.pad {
  bottom: max(var(--gap), env(safe-area-inset-bottom));
}
.caption {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
  pointer-events: none;
}
.caption span {
  display: block;
  font-size: 13px;
  color: #fff;
  background: #102f2cdb;
  padding: 8px 16px;
  border-radius: 22px;
  white-space: nowrap;
}
.caption button {
  pointer-events: auto;
}
.pad {
  width: 94px;
  height: 94px;
  position: absolute;
  left: var(--gap);
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #1a393861;
  border: 2px solid #ffffffb3;
  box-shadow: inset 0 0 10px #14312730;
  touch-action: none;
  cursor: move;
}
.pad i {
  display: block;
  width: 43%;
  height: 43%;
  border-radius: 50%;
  background: #fffff8e8;
  box-shadow: 0 2px 8px #16373944;
}
.directory {
  flex-direction: column;
  top: 50%;
  transform: translateY(-50%);
}
.directory b {
  display: grid;
  place-items: center;
  font-size: 12px;
  min-width: 20px;
  height: 20px;
  border-radius: 10px;
}
.simple {
  height: 100%;
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
  gap: 10px;
  color: #114c42;
  background: #f9e9cb;
}
.offline-tip {
  width: 100%;
  text-align: center;
  font-size: 14px;
}
.simple strong {
  width: 100%;
  text-align: center;
}
@container (max-width:900px) {
  .mini {
    width: 82px;
    height: 82px;
  }
  .pad {
    width: 76px;
    height: 76px;
  }
  .caption .tip {
    display: none;
  }
  .directory {
    right: auto;
    top: auto;
    bottom: 60px;
    left: 50%;
    transform: translateX(-50%);
    flex-direction: row;
    gap: 3px;
  }
  .directory button {
    font-size: 12px;
    gap: 4px;
    padding: 0 7px;
    height: 32px;
  }
  .caption {
    bottom: 62px;
  }
  .caption span {
    display: inline-block;
  }
  .directory {
    top: 50%;
    right: var(--gap);
    left: auto;
    flex-direction: column;
    bottom: auto;
    transform: translateY(-50%);
  }
}
@container (max-width:590px) {
  .mini {
    width: 66px;
    height: 66px;
    border-radius: 14px;
  }
  .pad {
    width: 66px;
    height: 66px;
  }
  button {
    font-size: 12px;
    padding: 0 10px;
    height: 36px;
  }
  .actions button:first-child {
    width: 36px;
  }
  .directory button {
    font-size: 11px;
    padding: 0 6px;
  }
  .directory b {
    display: none;
  }
  .caption {
    bottom: 62px;
  }
  .caption button {
    font-size: 13px;
  }
  .directory {
    top: auto;
    bottom: 6px;
    flex-direction: row;
    right: auto;
    left: 50%;
    transform: translateX(-50%);
  }
  .expanded .directory {
    top: max(64px, env(safe-area-inset-top));
    bottom: auto;
  }
  .expanded .caption {
    bottom: max(105px, env(safe-area-inset-bottom));
  }
  .tools {
    flex-direction: column;
    align-items: end;
  }
  .caption span {
    display: inline-block;
    font-size: 11px;
  }
  .caption .tip {
    display: none;
  }
}
@container (max-width:590px) {
  .plan .directory {
    top: 61px;
    bottom: auto;
  }
  .plan:not(.expanded) .directory {
    display: none;
  }
  .plan .caption {
    display: none;
  }
  .plan .pad {
    display: none;
  }
  .plan .tools {
    bottom: 6px;
  }
  .plan .actions button:first-child {
    display: none;
  }
  .plan .directory button {
    font-size: 12px;
    padding: 0 9px;
  }
}
@media (max-height: 480px) {
  .expanded .caption .tip {
    display: none;
  }
  .expanded .mini {
    width: 64px;
    height: 64px;
  }
  .expanded .pad {
    width: 72px;
    height: 72px;
  }
  .expanded .caption {
    bottom: 60px;
  }
}
@container (max-width:370px) {
  .actions button:first-child {
    display: none;
  }
  .actions {
    gap: 4px;
  }
  .actions button,
  .back {
    padding: 0 9px;
  }
}
@container (max-width:315px) {
  .actions button,
  .back {
    font-size: 11px;
    padding: 0 6px;
    gap: 3px;
  }
  .mini {
    width: 50px;
    height: 50px;
  }
}
</style>
