import type { Hotspot } from './panorama'
import { stores } from './art'

export const locations: { name: string; yaw: number; pitch: number; pins: Hotspot[] }[] = [
  {
    name: '入口',
    yaw: -0.18,
    pitch: 0.035,
    pins: [
      { u: 0.463, v: 0.576, label: '前往座位區', to: 1 },
      { u: 0.238, v: 0.627, label: '點餐櫃位', to: 2 },
    ],
  },
  {
    name: '座位區',
    yaw: 1.97,
    pitch: 0.085,
    pins: [
      { u: 0.844, v: 0.589, label: '前往點餐櫃位', to: 2 },
      { u: 0.168, v: 0.615, label: '回到入口', to: 0 },
    ],
  },
  {
    name: '點餐櫃位',
    yaw: 0,
    pitch: -0.112,
    pins: [
      ...stores.map((s, i) => ({ u: [0.334, 0.5, 0.667][i]!, v: 0.536, label: s.name, shop: i })),
      { u: 0.82, v: 0.617, label: '座位區', to: 1 },
      { u: 0.182, v: 0.62, label: '回到入口', to: 0 },
    ],
  },
]
