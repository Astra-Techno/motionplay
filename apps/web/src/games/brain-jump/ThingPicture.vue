<script setup lang="ts">
/** The small pictures beside a question, drawn by us. */
import type { Shape, Thing } from './content';
import { piecesOf } from './drawings';
import { corners, shapeColours } from './paint';

defineProps<{ thing?: Thing; shape?: Shape }>();
const path = (shape: Shape) =>
  corners(shape, 36)
    .map(([x, y], i) => `${i ? 'L' : 'M'}${(x + 50).toFixed(1)} ${(y + 50).toFixed(1)}`)
    .join('') + 'Z';
</script>

<template>
  <svg class="thing" viewBox="0 0 100 100" aria-hidden="true">
    <g v-if="shape" stroke="#fffdf2" stroke-width="5" stroke-linejoin="round">
      <circle v-if="shape === 'circle'" cx="50" cy="50" r="36" :fill="shapeColours[shape]" />
      <path v-else :d="path(shape)" :fill="shapeColours[shape]" />
    </g>
    <g v-else-if="thing === 'mango'">
      <path
        d="M52 18C78 16 94 38 88 62C83 84 60 94 40 88C16 81 6 60 16 46C24 35 32 20 52 18Z"
        fill="#ffb21f"
      />
      <path d="M52 18C78 16 94 38 88 62C85 74 78 82 69 86C82 62 74 34 52 18Z" fill="#f2792b" />
      <path
        d="M28 48C33 39 39 32 47 29"
        stroke="#ffe08a"
        stroke-width="6"
        stroke-linecap="round"
        fill="none"
      />
      <path
        d="M53 20C52 14 54 9 58 5"
        stroke="#6b4a2b"
        stroke-width="5"
        stroke-linecap="round"
        fill="none"
      />
      <path d="M57 12C68 0 84 3 92 12C80 20 66 21 57 12Z" fill="#4c9f45" />
    </g>
    <g v-else-if="thing === 'flower'">
      <g fill="#ff6f91">
        <ellipse
          v-for="i in 6"
          :key="i"
          cx="50"
          cy="24"
          rx="15"
          ry="21"
          :transform="`rotate(${i * 60} 50 50)`"
        />
      </g>
      <circle cx="50" cy="50" r="15" fill="#ffd23c" />
      <circle cx="50" cy="50" r="7" fill="#f2a31f" />
    </g>
    <g v-else-if="thing === 'ball'">
      <circle cx="50" cy="50" r="40" fill="#3f9ee8" />
      <path d="M12 40C30 56 70 56 88 40A40 40 0 0 0 12 40Z" fill="#ff6b57" />
      <path d="M12 40C30 56 70 56 88 40" stroke="#fff" stroke-width="6" fill="none" />
      <circle cx="35" cy="26" r="6" fill="#fff" opacity=".7" />
    </g>
    <g v-else-if="thing === 'mother'">
      <circle cx="50" cy="14" r="12" fill="#2b1d1a" />
      <path d="M18 96C18 74 32 66 50 66S82 74 82 96Z" fill="#c2327a" />
      <path d="M34 96C36 82 58 70 78 76C82 82 82 90 82 96Z" fill="#ffc93c" />
      <circle cx="50" cy="44" r="27" fill="#2b1d1a" />
      <path
        d="M28 46C28 30 38 26 50 26S72 30 72 46C72 62 62 71 50 71S28 62 28 46Z"
        fill="#b97a50"
      />
      <path
        d="M50 24C38 25 29 32 27 45C36 42 45 36 50 28C55 36 64 42 73 45C71 32 62 25 50 24Z"
        fill="#2b1d1a"
      />
      <circle cx="50" cy="42" r="2.6" fill="#c21f3a" />
      <path
        d="M36 50q4-4 8 0M56 50q4-4 8 0"
        stroke="#2b1d1a"
        stroke-width="3"
        stroke-linecap="round"
        fill="none"
      />
      <path d="M41 58q9 9 18 0" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" />
      <circle cx="26" cy="56" r="3.4" fill="#ffc93c" />
      <circle cx="74" cy="56" r="3.4" fill="#ffc93c" />
    </g>
    <g v-else-if="thing === 'turtle'">
      <g fill="#8cc765">
        <ellipse cx="28" cy="76" rx="10" ry="12" />
        <ellipse cx="64" cy="76" rx="10" ry="12" />
        <path d="M72 60C74 44 92 40 96 52C98 64 84 70 74 72Z" />
        <path d="M14 66L2 72L15 75Z" />
      </g>
      <path d="M10 70C10 36 28 22 46 22S82 36 82 70Z" fill="#3f8a47" />
      <path
        d="M46 26L60 38L54 56H38L32 38ZM14 62L30 40M78 62L62 40M38 56L32 69M54 56L60 69"
        stroke="#bfe08a"
        stroke-width="4"
        stroke-linejoin="round"
        fill="none"
      />
      <rect x="8" y="66" width="76" height="8" rx="4" fill="#d8b25a" />
      <circle cx="88" cy="52" r="3" fill="#24331f" />
      <path
        d="M85 61q5 2 8-2"
        stroke="#24331f"
        stroke-width="2.4"
        stroke-linecap="round"
        fill="none"
      />
    </g>
    <g v-else-if="thing === 'leaf'">
      <path d="M12 88C4 44 34 10 90 10C94 62 62 96 12 88Z" fill="#4fae4a" />
      <path d="M12 88C34 84 74 60 90 10C94 62 62 96 12 88Z" fill="#3b9140" />
      <path
        d="M6 95C28 68 54 42 82 18M34 66L31 42M34 66L58 70M52 48L51 27M52 48L74 50"
        stroke="#cdeb9b"
        stroke-width="4"
        stroke-linecap="round"
        fill="none"
      />
    </g>
    <g v-else-if="thing === 'swing'">
      <path d="M14 94L28 10M86 94L72 10" stroke="#a8683a" stroke-width="7" stroke-linecap="round" />
      <path d="M22 12H78" stroke="#8a5530" stroke-width="8" stroke-linecap="round" />
      <path d="M38 14L34 68M62 14L66 68" stroke="#f0d9a0" stroke-width="4" />
      <rect x="26" y="66" width="48" height="10" rx="4" fill="#ff6b57" />
    </g>
    <g v-else-if="thing === 'ladder'">
      <path d="M30 28H70M28 44H72M26 60H74M24 76H76" stroke="#ffcf6b" stroke-width="7" />
      <path d="M32 8L20 94M68 8L80 94" stroke="#b97440" stroke-width="9" stroke-linecap="round" />
    </g>
    <g v-else-if="thing === 'boat'">
      <path d="M0 80Q12 72 25 80T50 80T75 80T100 80V98H0Z" fill="#4aa8d8" />
      <path d="M6 58H94C90 76 80 86 66 86H34C20 86 10 76 6 58Z" fill="#a8683a" />
      <path d="M8 64H92" stroke="#ffcf6b" stroke-width="5" />
      <path d="M48 56V10" stroke="#6b4a2b" stroke-width="5" stroke-linecap="round" />
      <path d="M53 12C74 22 82 36 82 50H53Z" fill="#fff4dc" />
      <path d="M43 20C30 30 24 40 22 50H43Z" fill="#ff6b57" />
    </g>
    <g v-else-if="thing" stroke-linecap="round" stroke-linejoin="round">
      <template v-for="(p, i) in piecesOf(thing)" :key="i">
        <path
          v-if="typeof p.at === 'string'"
          :d="p.at"
          :fill="p.fill ?? 'none'"
          :stroke="p.line"
          :stroke-width="p.wide"
        />
        <ellipse v-else :cx="p.at[0]" :cy="p.at[1]" :rx="p.at[2]" :ry="p.at[3]" :fill="p.fill" />
      </template>
    </g>
  </svg>
</template>
