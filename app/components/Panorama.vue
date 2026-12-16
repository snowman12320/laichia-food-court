<script setup lang="ts">
import { reactive, ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { sphere, project, groundDirection, type Sphere, type Hotspot } from '../court/panorama'
import { locations } from '../court/tour'
import { clamp, delta } from '../court/nav'
import lobby from '../assets/lobby.jpg'
import dining from '../assets/dining.jpg'
import shops from '../assets/shops.jpg'
const props = defineProps<{ expanded: boolean }>()
const emit = defineEmits<{ choose: [index: number]; failed: [] }>()
const surface = ref<HTMLCanvasElement>()
const room = ref(0),
  width = ref(1),
  height = ref(1),
  ready = ref(false)
const lens = reactive({ yaw: 0, pitch: 0, zoom: 1 })
const here = computed(() => locations[room.value]!)
const aspect = computed(() => width.value / height.value)
const visible = computed(() => {
  if (!ready.value) return []
  const margin = width.value < 480 ? 54 : 69
  return here.value.pins.flatMap((pin) => {
    const p = project(pin, lens, aspect.value)
    if (!p) return []
    const x = p.left * width.value,
      y = p.top * height.value
    if (x < margin || x > width.value - margin || y < 82 || y > height.value - 86) return []
    if (x > width.value - 100 && Math.abs(y - height.value / 2) < 70) return []
    return [{ pin, style: { left: p.left * 100 + '%', top: p.top * 100 + '%' } }]
  })
})
let viewer: Sphere | undefined,
  observer: ResizeObserver | undefined,
  frame = 0,
  dead = false
let deadline: ReturnType<typeof setTimeout> | undefined
function guardLoad() {
  clearTimeout(deadline)
  deadline = setTimeout(() => {
    if (!dead) emit('failed')
  }, 6000)
}
let pendingRoom = 0
let selected = -1,
  focusTurn = 0,
  soft = false
const pictures: HTMLImageElement[] = []
function schedule() {
  if (!frame)
    frame = requestAnimationFrame(() => {
      frame = 0
      if (ready.value) viewer?.draw(lens)
    })
}
function resize() {
  const el = surface.value
  if (!el || !el.clientWidth || !el.clientHeight) return
  width.value = el.clientWidth
  height.value = el.clientHeight
  const density = Math.min(
    2,
    window.devicePixelRatio || 1,
    Math.sqrt((soft ? 520000 : 2600000) / (width.value * height.value)),
  )
  el.width = Math.round(width.value * density)
  el.height = Math.round(height.value * density)
  schedule()
}
let turnDeadline: ReturnType<typeof setTimeout> | undefined
function stopTurn() {
  clearTimeout(turnDeadline)
  cancelAnimationFrame(focusTurn)
  focusTurn = 0
}
function show(i: number) {
  stopTurn()
  pendingRoom = i
  const img = pictures[i]
  if (dead || !viewer) return
  if (!img?.naturalWidth) {
    guardLoad()
    return
  }
  clearTimeout(deadline)
  room.value = i
  const loc = locations[i]!
  Object.assign(lens, { yaw: loc.yaw, pitch: loc.pitch, zoom: i === 2 ? 0.86 : 1 })
  if (i !== selected) {
    try {
      viewer.load(img)
    } catch {
      emit('failed')
      return
    }
    if (
      selected >= 0 &&
      document.visibilityState !== 'hidden' &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
      surface.value?.animate?.(
        [
          { opacity: 0.34, transform: 'scale(1.04)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 300, easing: 'ease-out' },
      )
    selected = i
  }
  ready.value = true
  schedule()
}
function reset() {
  show(0)
}
function focus() {
  surface.value?.focus({ preventScroll: true })
}
defineExpose({ reset, focus })
function follow(pin: Hotspot) {
  if (pin.to !== undefined) show(pin.to)
  else if (pin.shop !== undefined) emit('choose', pin.shop)
}
function rotateShop(direction: number) {
  stopTurn()
  const pins = here.value.pins.filter((p) => p.shop !== undefined)
  const angles = pins.map((p) => (p.u - 0.5) * Math.PI * 2)
  const index = angles.reduce(
    (best, a, k) =>
      Math.abs(delta(a - lens.yaw)) < Math.abs(delta(angles[best]! - lens.yaw)) ? k : best,
    0,
  )
  const target = angles[(index + direction + angles.length) % angles.length]!
  const start = { ...lens },
    turn = delta(target - lens.yaw)
  // WebKit may pause animation frames while a window is occluded.
  // Keep the interactive shop and the final viewpoint in sync.
  function finish() {
    stopTurn()
    lens.yaw = target
    lens.pitch = here.value.pitch
    lens.zoom = 0.86
    schedule()
  }
  if (document.visibilityState === 'hidden') {
    finish()
    return
  }
  turnDeadline = setTimeout(finish, 650)
  let begin: number | undefined
  function step(now: number) {
    begin ??= now
    const t = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 1
      : Math.min(1, (now - begin) / 420)
    const s = t * t * (3 - 2 * t)
    lens.yaw = start.yaw + s * turn
    lens.pitch = start.pitch + s * (here.value.pitch - start.pitch)
    lens.zoom = start.zoom + s * (0.86 - start.zoom)
    schedule()
    if (t < 1) focusTurn = requestAnimationFrame(step)
    else clearTimeout(turnDeadline)
  }
  focusTurn = requestAnimationFrame(step)
}
function zoom(factor: number) {
  stopTurn()
  lens.zoom = clamp(lens.zoom * factor, 0.78, 1.75)
  schedule()
}
function wheel(e: WheelEvent) {
  if (!props.expanded || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  zoom(Math.exp(-e.deltaY * 0.0014))
}
const points = new Map<number, { x: number; y: number }>()
let distance = 0,
  moved = false,
  dx = 0,
  dy = 0
function down(e: PointerEvent) {
  if (e.button !== 0 || points.size >= 2) return
  stopTurn()
  focus()
  surface.value!.setPointerCapture(e.pointerId)
  points.set(e.pointerId, { x: e.clientX, y: e.clientY })
  moved = points.size === 2
  distance = 0
  dx = dy = 0
}
function move(e: PointerEvent) {
  const old = points.get(e.pointerId)
  if (!old) return
  const x = e.clientX - old.x,
    y = e.clientY - old.y
  old.x = e.clientX
  old.y = e.clientY
  if (points.size === 2) {
    const [a, b] = Array.from(points.values())
    const span = Math.hypot(a!.x - b!.x, a!.y - b!.y)
    if (distance > 0 && span > 0) zoom(span / distance)
    distance = span
    return
  }
  dx += x
  dy += y
  if (!moved && Math.hypot(dx, dy) < 4) return
  moved = true
  lens.yaw = delta(lens.yaw - (dx * 2.1) / width.value / lens.zoom)
  lens.pitch = clamp(lens.pitch - (dy * 1.45) / height.value / lens.zoom, -0.68, 0.72)
  dx = dy = 0
  schedule()
}
function up(e: PointerEvent) {
  if (!points.delete(e.pointerId) || points.size || moved || e.type !== 'pointerup') return
  const rect = surface.value!.getBoundingClientRect()
  const u = (e.clientX - rect.left) / width.value,
    v = (e.clientY - rect.top) / height.value
  const angle = groundDirection(lens, u, v, aspect.value)
  const pin = here.value.pins.find((p) => {
    const projected = project(p, lens, aspect.value)
    if (!projected || projected.left < 0 || projected.left > 1) return false
    const spread = Math.abs(delta((p.u - 0.5) * Math.PI * 2 - angle))
    return p.shop !== undefined
      ? spread < 0.42 && v > projected.top - 0.33 && v < projected.top + 0.16
      : v > 0.52 && spread < 0.28
  })
  if (pin) follow(pin)
}
function key(e: KeyboardEvent) {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  if (e.key === 'Enter' && e.target !== surface.value) return
  const dir = e.key.toLowerCase()
  stopTurn()
  if (dir === 'arrowleft' || dir === 'a') lens.yaw -= 0.12
  else if (dir === 'arrowright' || dir === 'd') lens.yaw += 0.12
  else if (dir === 'arrowup') lens.pitch = clamp(lens.pitch - 0.08, -0.68, 0.72)
  else if (dir === 'arrowdown') lens.pitch = clamp(lens.pitch + 0.08, -0.68, 0.72)
  else if (dir === '+' || dir === '=') zoom(1.15)
  else if (dir === '-') zoom(1 / 1.15)
  else if (dir === 'w' || dir === 'enter') {
    if (visible.value.length) follow(visible.value[0]!.pin)
  } else return
  e.preventDefault()
  schedule()
}
onMounted(() => {
  try {
    const el = surface.value!
    viewer = sphere(el)
    soft = !!viewer.software
    observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    guardLoad()
    ;[lobby, dining, shops].forEach((src, i) => {
      const img = new Image()
      pictures.push(img)
      img.onload = () => {
        if (!dead && i === pendingRoom) show(i)
      }
      img.onerror = () => {
        if (!dead) emit('failed')
      }
      img.src = src
    })
  } catch {
    emit('failed')
  }
})
onBeforeUnmount(() => {
  dead = true
  clearTimeout(deadline)
  cancelAnimationFrame(frame)
  stopTurn()
  observer?.disconnect()
  viewer?.dispose()
  for (const img of pictures) img.onload = img.onerror = null
})
</script>

<template>
  <div class="panorama" @keydown="key">
    <canvas
      tabindex="0"
      ref="surface"
      aria-label="360 度第一人稱環景。拖曳或按方向鍵轉頭，點地面圓圈移動，點店名選餐。"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
      @lostpointercapture="up"
      @wheel="wheel"
    />
    <div v-if="!ready" class="loading">載入環景中…</div>
    <div class="badge"><b>360°</b> <span>AI 環景</span></div>
    <button
      v-for="{ pin, style } in visible"
      :key="pin.label"
      :style="style"
      :class="['hotspot', pin.shop === undefined ? 'step' : 'menu']"
      @click="follow(pin)"
    >
      <span>{{ pin.label }}<template v-if="pin.shop !== undefined"> · 點餐</template> ›</span>
      <svg
        v-if="pin.shop === undefined"
        width="64"
        height="28"
        viewBox="0 0 64 28"
        fill="none"
        stroke="white"
        stroke-width="3"
      >
        <ellipse cx="32" cy="14" rx="28" ry="10.5" fill="#12443985" />
        <path d="M23 16L32 11L41 16" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <i v-else />
    </button>
    <div class="magnify">
      <button aria-label="放大" @click="zoom(1.18)" :disabled="lens.zoom >= 1.75">＋</button>
      <button aria-label="縮小" @click="zoom(1 / 1.18)" :disabled="lens.zoom <= 0.78">−</button>
    </div>
    <div class="locations" role="group" aria-label="選擇環景位置">
      <button v-if="room === 2" class="prev" aria-label="上一個櫃位" @click="rotateShop(-1)">
        ‹
      </button>
      <button
        v-for="(loc, i) in locations"
        :key="loc.name"
        :aria-pressed="room === i"
        @click="show(i)"
      >
        {{ loc.name }}
      </button>
      <button v-if="room === 2" class="next" aria-label="下一個櫃位" @click="rotateShop(1)">
        ›
      </button>
    </div>
  </div>
</template>
<style scoped>
.panorama,
canvas,
.loading {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.panorama {
  background: #17302a;
  color: white;
  overflow: hidden;
}
canvas {
  display: block;
  touch-action: none;
  cursor: grab;
  outline-offset: -4px;
}
canvas:active {
  cursor: grabbing;
}
.loading {
  display: grid;
  place-items: center;
}
.badge,
.magnify,
.locations,
.hotspot span {
  background: #112f2bea;
  box-shadow: 0 3px 15px #0b1c2838;
  border: 1px solid #ffffff5e;
  backdrop-filter: blur(9px);
}
.badge {
  position: absolute;
  left: var(--gap);
  top: max(var(--gap), env(safe-area-inset-top));
  padding: 0 14px;
  height: 40px;
  border-radius: 25px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  pointer-events: none;
}
.badge b {
  color: #ffda77;
  font-size: 16px;
  letter-spacing: 0.5px;
}
button {
  transition: none;
  display: grid;
  place-items: center;
  min-width: 38px;
  padding: 0 14px;
  height: 38px;
  margin: 0;
  background: none;
  border: none;
  color: white;
  font-size: 14px;
  white-space: nowrap;
  border-radius: 25px;
  line-height: 1.2;
}
button:hover:enabled {
  transform: none;
  background: #ffffff30;
}
.magnify {
  display: grid;
  position: absolute;
  top: 50%;
  right: var(--gap);
  transform: translateY(-50%);
  border-radius: 23px;
}
.magnify button {
  font-size: 21px;
  padding: 0;
}
.locations {
  display: flex;
  position: absolute;
  align-items: center;
  bottom: max(var(--gap), env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  border-radius: 30px;
  padding: 4px;
  gap: 2px;
}
.locations [aria-pressed='true'],
.locations [aria-pressed='true']:hover {
  color: #193933;
  background: #fff6df;
}
.prev,
.next {
  font-size: 26px;
  padding: 0;
  color: #ffda77;
}
button.hotspot,
button.hotspot:hover:enabled {
  position: absolute;
  transform: translate(-50%, -50%);
  margin: 0;
  padding: 0;
  height: auto;
  background: none;
  gap: 4px;
  filter: drop-shadow(0 2px 4px #1b150a48);
}
.hotspot span {
  border-radius: 25px;
  padding: 8px 13px;
}
.hotspot:hover span,
.menu span {
  background: #ffdb7a;
  color: #243527;
  border-color: #fff1c5;
}
.menu i {
  width: 12px;
  height: 12px;
  background: #fff;
  border: 3px solid #1a493d;
  border-radius: 50%;
  box-shadow: 0 0 0 3px #ffffffa8;
}
@container (max-width:550px) {
  .badge {
    height: 36px;
    padding: 0 10px;
  }
  .badge span {
    display: none;
  }
  button {
    font-size: 12px;
    padding: 0 10px;
    height: 35px;
    min-width: 35px;
  }
  .hotspot span {
    padding: 7px 10px;
  }
  .locations {
    gap: 0;
    padding: 3px;
  }
}
@container (max-width:365px) {
  .locations button {
    padding: 0 7px;
  }
  .badge {
    padding: 0 8px;
  }
  .badge b {
    font-size: 13px;
  }
}
</style>
