<script setup lang="ts">
import { useId } from 'vue'
defineProps<{ index: number }>()
const uid = useId()
const fill = (id: string) => 'url(#' + uid + id + ')'
const names = ['紅燒牛肉麵', '雞肉咖哩飯', '烤鮭魚定食']
const scallions = [
  [171, 93],
  [177, 83],
  [188, 87],
  [193, 97],
  [203, 94],
  [188, 105],
  [161, 89],
  [173, 102],
  [166, 111],
  [146, 110],
  [193, 115],
  [193, 79],
]
const rice = [
  [-29, 0],
  [-20, -10],
  [-8, -18],
  [4, -13],
  [17, -10],
  [26, 2],
  [15, 9],
  [-6, 12],
  [-26, 10],
  [1, 0],
]
</script>

<template>
  <svg
    viewBox="0 0 320 248"
    role="img"
    :aria-label="names[index]"
    xmlns="http://www.w3.org/2000/svg"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <defs>
      <linearGradient :id="uid + 'bowl'" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#429899" />
        <stop offset="1" stop-color="#18535b" />
      </linearGradient>
      <linearGradient :id="uid + 'broth'" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#873819" />
        <stop offset="1" stop-color="#d85f1a" />
      </linearGradient>
      <linearGradient :id="uid + 'fillet'" x1="0" y1="0" x2="0.1" y2="1">
        <stop stop-color="#ffb25f" />
        <stop offset="1" stop-color="#fa6236" />
      </linearGradient>
      <g :id="uid + 'greens'">
        <path
          d="M0 0Q-14 -6 -13 -19C-27 -23 -22 -43 -12 -42Q-6 -56 6 -45C21 -47 24 -26 13 -20Q17 -12 0 0"
          fill="#27723d"
        />
        <path d="M-13 -25Q-22 -38 -7 -40Q1 -49 10 -38Q20 -27 1 -14" fill="#61a53b" />
        <path
          d="M-6 10Q-13 -9 -3 -23L-12 -32L-2 -28L1 -41L3 -27L13 -33L4 -21Q2 -5 8 10"
          fill="#badf61"
        />
      </g>
      <g :id="uid + 'rice'">
        <ellipse rx="40" ry="25" fill="#eddbb2" />
        <path
          d="M-39 1Q-42 -10 -33 -11Q-34 -20 -23 -20Q-20 -29 -11 -26Q-6 -35 5 -29Q16 -31 20 -24Q30 -26 30 -18Q42 -14 37 -6Q45 8 27 13Q2 24 -29 14Q-39 12 -39 1"
          fill="#fffdf0"
        />
        <path
          v-for="([x, y], i) in rice"
          :key="i"
          :transform="'translate(' + x + ' ' + y + ') rotate(' + i * 73 + ')'"
          d="M-2 1Q0 3 3 0"
          stroke="#f8e8c6"
          stroke-width="2.5"
          fill="none"
        />
      </g>
      <g :id="uid + 'beef'">
        <path d="M-24 -11L-6 -20L19 -17L26 -4L23 11L4 19L-21 14L-27 5Z" fill="#632815" />
        <path d="M-24 -11L-6 -20L19 -17L26 -4L9 6L-20 1Z" fill="#ab4520" />
        <path d="M-20 2L7 7L7 16L-17 12Z" fill="#863218" />
        <path
          d="M-17 -10L-6 -15L11 -13M0 -4L7 -4L18 -8"
          stroke="#ee8b43"
          stroke-width="3.6"
          fill="none"
        />
        <path d="M-11 3L-12 12M14 5L13 12" stroke="#dc7141" stroke-width="3" />
      </g>
      <g :id="uid + 'chunk'">
        <path d="M-17 -6L-4 -15L13 -11L19 4L7 14L-11 12Z" fill="#98441b" />
        <path d="M-16 -7L-4 -15L13 -11L17 0L5 7L-11 4Z" fill="currentColor" />
        <path d="M-10 -6L-4 -10L3 -8" stroke="#ffe09a" stroke-width="3" fill="none" />
      </g>
    </defs>
    <ellipse cx="160" cy="208" rx="115" ry="18" fill="#80391b" opacity=".15" />
    <g v-if="index === 0">
      <ellipse cx="160" cy="202" rx="63" ry="18" fill="#16454a" />
      <path d="M20 104C23 252 297 252 300 104" :fill="fill('bowl')" />
      <path d="M41 148C81 221 242 221 279 148" fill="none" stroke="#f6d582" stroke-width="3" />
      <ellipse cx="160" cy="108" rx="141" ry="77" fill="#195e65" />
      <ellipse cx="160" cy="103" rx="141" ry="77" fill="#fff9e9" />
      <ellipse cx="160" cy="103" rx="132" ry="69" fill="#e5cea7" />
      <ellipse cx="160" cy="109" rx="129" ry="63" :fill="fill('broth')" />
      <path d="M39 113C46 163 254 198 282 106" stroke="#ff9a24" stroke-width="5" fill="none" />
      <g fill="none" stroke="#ffc94d" stroke-width="5">
        <path
          v-for="n in 5"
          :key="n"
          :transform="'translate(0 ' + 6 * n + ')'"
          d="M60 90Q84 70 113 91T178 93T248 70"
        />
        <path
          v-for="n in 4"
          :key="n"
          :transform="'translate(0 ' + 6 * n + ')'"
          d="M101 123C122 143 161 108 182 125S218 134 232 120"
        />
      </g>
      <g :fill="fill('fillet')">
        <circle cx="94" cy="143" r="5" />
        <circle cx="105" cy="150" r="3" />
        <circle cx="171" cy="156" r="3" />
        <circle cx="266" cy="119" r="4" />
      </g>
      <use :href="'#' + uid + 'greens'" transform="translate(87 96) rotate(-48) scale(1.25)" />
      <use :href="'#' + uid + 'greens'" transform="translate(100 91) rotate(-12) scale(1.31)" />
      <use :href="'#' + uid + 'greens'" transform="translate(104 98) rotate(23) scale(1.3)" />
      <use :href="'#' + uid + 'beef'" transform="translate(155 66) rotate(12)" />
      <use :href="'#' + uid + 'beef'" transform="translate(202 66) rotate(-21) scale(1.1)" />
      <use :href="'#' + uid + 'beef'" transform="translate(124 94) rotate(-17) scale(1.12)" />
      <use :href="'#' + uid + 'beef'" transform="translate(176 96) rotate(4) scale(1.21)" />
      <use :href="'#' + uid + 'beef'" transform="translate(216 116) rotate(-13)" />
      <g transform="translate(246 89) rotate(30)">
        <ellipse cy="5" rx="33" ry="24" fill="#e8bc71" />
        <ellipse rx="34" ry="24" fill="#fff9df" />
        <ellipse cx="4" rx="20" ry="17" fill="#f77b13" />
        <ellipse cx="4" cy="-3" rx="19" ry="14" fill="#ffb316" />
        <path d="M-9 -7Q-5 -13 2 -12" stroke="#fff097" stroke-width="4" fill="none" />
      </g>
      <g
        v-for="([x, y], i) in scallions"
        :key="i"
        :transform="'translate(' + x + ' ' + y + ') rotate(' + i * 55 + ')'"
      >
        <ellipse rx="6" ry="4" fill="#34662b" stroke="#9bd63a" stroke-width="3" />
      </g>
    </g>
    <g v-else>
      <ellipse cx="160" cy="136" rx="144" ry="86" fill="#dec399" />
      <ellipse cx="160" cy="127" rx="145" ry="86" fill="#fffaf0" />
      <ellipse
        cx="160"
        cy="127"
        rx="135"
        ry="78"
        fill="none"
        :stroke="index === 1 ? '#f6af35' : '#35848b'"
        stroke-width="4"
      />
      <ellipse cx="160" cy="126" rx="119" ry="67" fill="#f6e6c6" />
      <g v-if="index === 1">
        <ellipse cx="164" cy="129" rx="116" ry="62" fill="#a95316" />
        <ellipse cx="164" cy="125" rx="114" ry="60" fill="#d57c18" />
        <path
          d="M172 170Q208 179 243 152M259 143L266 134"
          stroke="#ffbb39"
          stroke-width="5"
          fill="none"
        />
        <use
          :href="'#' + uid + 'chunk'"
          transform="translate(211 87) rotate(-12)"
          color="#ff9231"
        />
        <use
          :href="'#' + uid + 'chunk'"
          transform="translate(238 115) rotate(22) scale(1.27)"
          color="#e8ac56"
        />
        <use
          :href="'#' + uid + 'chunk'"
          transform="translate(191 119) rotate(-12) scale(1.2)"
          color="#f6bf5d"
        />
        <use
          :href="'#' + uid + 'chunk'"
          transform="translate(212 148) rotate(-28) scale(.8)"
          color="#ff7b20"
        />
        <use
          :href="'#' + uid + 'chunk'"
          transform="translate(151 158) rotate(16)"
          color="#efba5d"
        />
        <use :href="'#' + uid + 'rice'" transform="translate(78 70) scale(.61 .83)" />
        <use :href="'#' + uid + 'rice'" transform="translate(156 70) scale(.61 .83)" />
        <circle cx="78" cy="69" r="12" fill="#ffb998" />
        <circle cx="156" cy="69" r="12" fill="#ffb998" />
        <use :href="'#' + uid + 'rice'" transform="translate(117 111) scale(1.62 1.83)" />
        <ellipse cx="117" cy="120" rx="22" ry="16" fill="#ffeac8" />
        <g fill="#59331e">
          <circle cx="94" cy="100" r="5" />
          <circle cx="140" cy="100" r="5" />
          <ellipse cx="117" cy="113" rx="7" ry="5" />
          <path
            d="M109 123Q115 126 117 116Q119 126 125 123"
            stroke="#59331e"
            stroke-width="3"
            fill="none"
          />
        </g>
        <ellipse cx="85" cy="116" rx="9" ry="5" fill="#ffac83" />
        <ellipse cx="150" cy="116" rx="9" ry="5" fill="#ffac83" />
        <g fill="#65a139" stroke="#9ec643" stroke-width="3">
          <circle cx="182" cy="145" r="5" />
          <circle cx="225" cy="91" r="5" />
          <circle cx="243" cy="141" r="5" />
          <circle cx="190" cy="73" r="5" />
        </g>
      </g>
      <g v-else>
        <use :href="'#' + uid + 'greens'" transform="translate(109 120) rotate(-58) scale(1.4)" />
        <use :href="'#' + uid + 'greens'" transform="translate(107 120) rotate(-20) scale(1.36)" />
        <ellipse cx="203" cy="85" rx="55" ry="40" fill="#165862" />
        <ellipse cx="203" cy="75" rx="57" ry="33" fill="#62acab" />
        <use :href="'#' + uid + 'rice'" transform="translate(203 70) scale(1.31 1.25)" />
        <path
          d="M193 53l4 3M205 49l2 3M210 58l5 -2M201 61l-4 2"
          stroke="#4b3926"
          stroke-width="3"
        />
        <g transform="translate(148 137) rotate(-13)">
          <path
            d="M-97 5Q-97 -19 -73 -28L59 -35Q90 -33 97 -10L96 9Q92 30 44 31L-66 33Q-99 32 -97 5"
            fill="#574638"
          />
          <path
            d="M-97 0Q-97 -24 -73 -31L59 -38Q90 -36 97 -14L93 2Q79 22 44 21L-66 23Q-99 22 -97 0"
            fill="#bf4823"
          />
          <path
            d="M-96 -1Q-97 -24 -73 -31L59 -38Q90 -36 97 -14Q89 8 44 10L-66 14Q-93 13 -96 -1"
            :fill="fill('fillet')"
          />
          <path
            v-for="i in 6"
            :key="i"
            :transform="'translate(' + (i * 24 - 103) + ' ' + -i + ')'"
            d="M0 -29Q4 -11 27 13"
            stroke="#ffce90"
            stroke-width="5"
            fill="none"
          />
          <path
            d="M-65 -10L-48 -8M-18 -18L-1 -16M27 -11L41 -9M52 -26L65 -24M62 18L55 22M-50 23L-57 27M-2 22L-10 26"
            stroke="#8f391e"
            stroke-width="4"
          />
        </g>
        <g transform="translate(238 152) rotate(-35)">
          <path d="M-32 0A32 30 0 0 0 32 0Z" fill="#ffdb38" stroke="#eaa517" stroke-width="4" />
          <path d="M-29 1H29M0 1V24M0 1L-19 18M0 1L19 18" stroke="#fff6b5" stroke-width="3" />
        </g>
      </g>
    </g>
  </svg>
</template>
