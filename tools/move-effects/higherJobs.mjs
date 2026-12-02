// 2〜4次職の技エフェクトの絵（generate.mjs から読む）。
// 1 技 = 32×32 ドット × コマ数（2次 6・3次 7・4次 8）。fn(g, t, rand, k)：t は 0〜1、k はコマの番号。
// 4 次職は theme（divine：神々しい／ominous：禍々しい）で「ため」の絵と色を分ける。
// デザイン案：https://claude.ai/artifact/BLExJKouXNDurBBBmEUUPk
import * as D from './prims.mjs'

const {
  disc,
  ring,
  hex,
  rays,
  line,
  arc,
  spark,
  sparks,
  boxSparks,
  shield,
  flames,
  bang,
  plus,
  bolt,
  bubble,
  star4,
  star5,
  drop,
  arrow,
  crosshair,
  cloud,
  swirl,
  tornado,
  eye,
  aura,
  skull,
  ghost,
  trap,
  note,
  chain,
  ellipse,
  halo,
  pillar,
  radiance,
  wings,
  crack,
  redEyes,
  holyCross,
} = D
const { rng } = D

// 主の色：[縁, 暗, 明, 芯]／差し色：[暗, 明, 芯]
export const PAL = {
  oni: [
    ['#1a0612', '#8a1038', '#e8406a', '#ffe0ea'],
    ['#3a1050', '#8a4ac0', '#e0c0ff'],
  ],
  blade: [
    ['#1c3040', '#6aa8c8', '#d0f0ff', '#ffffff'],
    ['#2a6ad0', '#7ac0ff', '#ffffff'],
  ],
  gold: [
    ['#4a3000', '#c08a10', '#ffd84a', '#fffbe0'],
    ['#a01818', '#ff5a3a', '#ffe0c0'],
  ],
  red: [
    ['#3a0000', '#c01818', '#ff6a4a', '#ffe6d8'],
    ['#3a1050', '#8a4ac0', '#e0c0ff'],
  ],
  trick: [
    ['#2a0a3a', '#a03ac8', '#ff9af0', '#fff0ff'],
    ['#c08a10', '#ffd84a', '#fffbe0'],
  ],
  holy: [
    ['#4a3a10', '#d0a830', '#fff0a0', '#ffffff'],
    ['#2a6ad0', '#9ad0ff', '#ffffff'],
  ],
  fire: [
    ['#420800', '#d02a00', '#ff9a00', '#fff27a'],
    ['#c08a10', '#ffd84a', '#ffffff'],
  ],
  water: [
    ['#06204a', '#1a6ad0', '#6ad0ff', '#f0ffff'],
    ['#3a8ab0', '#a0e8ff', '#ffffff'],
  ],
  wind: [
    ['#0a3020', '#2aa060', '#9af0b0', '#f0fff4'],
    ['#6a9a2a', '#d0f080', '#ffffff'],
  ],
  heal: [
    ['#0c3612', '#2ea040', '#8ef070', '#f2ffe4'],
    ['#c08a10', '#ffd84a', '#fffbe0'],
  ],
  dark: [
    ['#10041c', '#4a1a6a', '#9a5ac8', '#e8d0ff'],
    ['#2a8a6a', '#7af0c0', '#e0fff4'],
  ],
  poison: [
    ['#0a2a06', '#4a9a10', '#b0f040', '#f8ffd0'],
    ['#6a6a6a', '#c4c4c4', '#ffffff'],
  ],
  target: [
    ['#3a0000', '#c01818', '#ff6a6a', '#ffe8e8'],
    ['#8a8a8a', '#e0e0e0', '#ffffff'],
  ],
  steel: [
    ['#1a222c', '#6a7a8c', '#c4d0dc', '#ffffff'],
    ['#d0a800', '#fff04a', '#ffffff'],
  ],
  smoke: [
    ['#141418', '#3a3a44', '#7a7a88', '#c4c4d0'],
    ['#a03ac8', '#ff9af0', '#fff0ff'],
  ],
  star: [
    ['#0a1440', '#3a5ad0', '#9ac0ff', '#ffffff'],
    ['#c08a10', '#ffd84a', '#fffbe0'],
  ],
  divine: [
    ['#5a3a00', '#e0a820', '#fff0a0', '#ffffff'],
    ['#6a9ae0', '#cfe8ff', '#ffffff'],
  ],
  ominous: [
    ['#0a0006', '#5a0018', '#c01030', '#ff8a7a'],
    ['#2a0a40', '#7a2ab0', '#d090ff'],
  ],
  smokeEvil: [
    ['#050308', '#2a1a34', '#5a3a6a', '#9a7aaa'],
    ['#5a0018', '#e01030', '#ffb0a0'],
  ],
  blade5: [
    ['#1c3040', '#6aa8c8', '#d0f0ff', '#ffffff'],
    ['#c08a10', '#ffd84a', '#fffbe0'],
  ],
  elem3: [
    ['#2a0c0c', '#d04a10', '#ffa040', '#fff4c0'],
    ['#1a6ad0', '#6ad0ff', '#f0ffff'],
    ['#1a8a40', '#7ae090', '#f0fff4'],
  ],
  clone: [
    ['#0c1a3a', '#4a7ac8', '#a8d4ff', '#ffffff'],
    ['#a03ac8', '#ff9af0', '#fff0ff'],
  ],
  furin: [
    ['#2a1a08', '#7a5a2a', '#c8a050', '#fff0c0'],
    ['#1a5a30', '#4aa060', '#b0f0c0'],
    ['#c02a00', '#ff9a00', '#fff27a'],
  ],
  cosmos: [
    ['#05030c', '#6a0c28', '#c03048', '#ffd8e0'],
    ['#120a40', '#2a3ab0', '#a0c0ff'],
    ['#06302a', '#1a8a6a', '#a0f0d0'],
  ],
  scythe: [
    ['#08040c', '#3a2a4a', '#8a7a9a', '#e8e0f0'],
    ['#a01818', '#ff3a3a', '#ffd0d0'],
  ],
  shieldBlue: [
    ['#2a4a66', '#8cc4e6', '#d4ecfa', '#ffffff'],
    ['#6a7a8c', '#c4d0dc', '#ffffff'],
  ],
}

// fn(g, t, rand, k)：t は 0〜1（最初のコマ 0、最後のコマ 1）
const grow = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)))

export const MOVES = [
  // ===== 2次職 =====
  {
    id: 138,
    name: '魔神斬り',
    job: '鬼武者',
    tier: 2,
    range: '敵単体',
    pal: 'oni',
    anchor: 'Center',
    caster: 'Step',
    target: 'ShakeStrong',
    stagger: 0,
    shape: '鬼気をまとった袈裟斬り → 紫の気が弾ける',
    fn: (g, t, r) => {
      if (t < 0.5) arc(g, 26, 2, 22, 100, 100 + grow(t, 0, 0.45) * 80 + 10, 6)
      if (t >= 0.4 && t < 0.85) {
        line(g, 5, 4, 27, 28, 4 - (t - 0.4) * 4)
        rays(g, 16, 16, 6, 4, 6 + t * 10, 2, 15, true)
      }
      if (t >= 0.6) {
        ring(g, 16, 16, 6 + (t - 0.6) * 20, 1.5, 10, 0, true)
        sparks(g, r, 6, 9, 15, 16, 16, true)
      }
    },
  },
  {
    id: 404,
    name: '捨て身の構え',
    job: '鬼武者',
    tier: 2,
    range: '自分',
    pal: 'red',
    anchor: 'Ground',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '赤い気が立ちのぼる＋割れる盾',
    fn: (g, t, r) => {
      aura(g, r, t, 4 + t * 6)
      if (t > 0.2 && t < 0.8) {
        shield(g, 0.45, 16, 12, true)
        if (t > 0.45) {
          line(g, 13, 6, 18, 18, 1.4, null, false, true)
          boxSparks(g, r, 5, 10, 22, 6, 18, true)
        }
      }
    },
  },
  {
    id: 139,
    name: 'いちもんじ斬り',
    job: 'ソードマスター',
    tier: 2,
    range: '敵横一列',
    pal: 'blade',
    anchor: 'Center',
    caster: 'Step',
    target: 'Shake',
    stagger: 100,
    shape: '真横の一閃 → 光の粒',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.4)
      if (t < 0.8) line(g, 1, 16, 1 + e * 30, 16, 5 - Math.max(0, t - 0.4) * 8)
      if (t > 0.3) {
        star4(g, 16, 16, Math.round(2 + (1 - Math.abs(t - 0.6) * 2) * 3))
        boxSparks(g, r, 4 + t * 4, 2, 30, 12, 20)
      }
    },
  },
  {
    id: 405,
    name: '心眼',
    job: 'ソードマスター',
    tier: 2,
    range: '自分',
    pal: 'blade',
    anchor: 'Overhead',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '頭上で目が開く＋キラッ',
    fn: (g, t, r) => {
      const o = t < 0.6 ? grow(t, 0, 0.45) : 1
      eye(g, 16, 18, 11, o)
      if (t > 0.5) star4(g, 25, 10, t > 0.75 ? 2 : 4, true)
      if (t > 0.3) rays(g, 16, 18, 8, 13, 15, 1, 22.5)
    },
  },
  {
    id: 132,
    name: '無限五連葬',
    job: 'ソードマスター',
    tier: 2,
    range: '敵単体',
    pal: 'blade5',
    anchor: 'Center',
    caster: 'Step',
    target: 'ShakeStrong',
    stagger: 0,
    changed: true,
    shape: '五連の斬撃が一筆で五芒星を描く → 星が金に光って砕ける',
    fn: (g, t, r, k) => {
      const P = [0, 2, 4, 1, 3, 0].map((i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5
        return [16 + Math.cos(a) * 13, 16 + Math.sin(a) * 13]
      })
      const n = Math.min(5, k + 1)
      for (let i = 0; i < n; i++) line(g, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], i === k ? 5 : 2, null, k >= 5)
      if (k >= 5) {
        star5(g, 16, 17, 6, true)
        rays(g, 16, 16, 10, 12, 16, 1, 0, true)
        sparks(g, r, 8, 10, 16, 16, 16)
      }
    },
  },
  {
    id: 406,
    name: 'トリック・ステップ',
    job: 'トリックスター',
    tier: 2,
    range: '自分',
    pal: 'clone',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 0,
    changed: true,
    shape: '青白い分身が左右に分かれて揺らぐ（後ろの分身ほど透ける）＋頭上の小さな「！」',
    fn: (g, t, r, k) => {
      const body = (cx, lv, dither) => {
        const put = (x, y, c) => {
          if (!dither || (Math.round(x) + Math.round(y)) % 2 === 0) D.set(g, x, y, c)
        }
        for (let y = 7; y <= 12; y++)
          for (let x = -3; x <= 3; x++) if (Math.hypot(x, y - 9.5) <= 2.6) put(cx + x, y, x < -1 ? 3 : lv)
        for (let y = 13; y <= 28; y++) {
          const w = y < 15 ? 3.2 : 2.3 + (y - 15) * 0.13
          for (let x = -w; x <= w; x += 1) put(cx + x, y, x < -w + 1 ? 3 : lv)
        }
      }
      const spread = grow(t, 0, 0.5)
      const wob = Math.round(Math.sin(k * 1.7))
      if (k >= 1) {
        body(16 - 13 * spread - wob, 1, true)
        body(16 + 13 * spread + wob, 1, true)
      }
      body(16 - 7 * spread, 2, false)
      body(16 + 7 * spread, 2, false)
      if (k >= 2) {
        for (let y = 0; y <= 3; y++) D.set(g, 16, y, 7)
        D.set(g, 16, 5, 7)
      }
      if (t > 0.5) boxSparks(g, r, 4, 2, 30, 4, 30)
    },
  },
  {
    id: 407,
    name: 'トリックガード',
    job: 'トリックスター',
    tier: 2,
    range: '味方単体',
    pal: 'trick',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 0,
    changed: true,
    shape: '金の裏地の奇術のマントがひるがえって体を包む → 星が散る',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.6)
      const cx = 16 + (1 - e) * -14
      const sway = Math.sin(t * 8) * 1.5
      const L = [],
        R = []
      for (let i = 0; i <= 8; i++) {
        const f = i / 8,
          y = 4 + i * 3.2,
          w = 5 + f * 9
        L.push([cx - w + sway * f, y])
        R.push([cx + w + sway * f + Math.sin(i * 1.3 + t * 6) * 1.2, y])
      }
      D.poly(g, L.concat(R.slice().reverse()), 0, 0, 1, 1)
      for (let i = 0; i < 8; i++) {
        const a = L[i],
          b = R[i]
        for (const f of [0.3, 0.6]) D.set(g, a[0] + (b[0] - a[0]) * f, a[1] + 1, 2)
      }
      R.forEach(([x, y], i) => {
        D.set(g, x, y, 7)
        D.set(g, x - 1, y, 6)
        D.set(g, x - 1, y + 1, 6)
      })
      for (let x = -5; x <= 5; x++) {
        D.set(g, cx + x, 4, 3)
        D.set(g, cx + x, 5, 2)
      }
      if (t > 0.6) {
        star5(g, 4, 8, 3, true)
        star5(g, 28, 12, 2.6, true)
        boxSparks(g, r, 5, 2, 30, 3, 30, true)
      }
    },
  },
  {
    id: 408,
    name: 'ホーリーガード',
    job: 'クルセイダー',
    tier: 2,
    range: '自分',
    pal: 'holy',
    anchor: 'Overhead',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '金の「！」＋聖なる光条（体の前に聖盾を重ねる）',
    second: {
      anchor: 'Front',
      pal: 'holy',
      fn: (g, t, r) => {
        shield(g, 0.6 + grow(t, 0, 0.3) * 0.4, 16, 16, true)
        if (t > 0.4 && t < 0.8) star4(g, 24, 6, 3, true)
      },
    },
    fn: (g, t, r) => {
      if (t > 0.1) bang(g)
      rays(g, 16, 14, 8, 10, 12 + t * 3, 2, 22.5, true)
    },
  },
  {
    id: 409,
    name: 'プロテクトベール',
    job: 'クルセイダー',
    tier: 2,
    range: '味方単体',
    pal: 'holy',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '上から降りる金の幕 → 六角形にまとまる',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.5)
      if (t < 0.7)
        for (let x = 5; x <= 27; x += 3) line(g, x, 1, x, 1 + e * 28 - (x % 2) * 3, 1.2, null, x % 6 === 2, true)
      if (t > 0.4) hex(g, 16, 16, 13, t > 0.8 ? 1.4 : 2.5)
      if (t > 0.6) boxSparks(g, r, 5, 7, 25, 7, 25, true)
    },
  },
  {
    id: 203,
    name: 'フレアライン',
    job: '火魔法使い',
    tier: 2,
    range: '敵縦一列',
    pal: 'fire',
    anchor: 'Ground',
    caster: 'Hop',
    target: 'Shake',
    stagger: 100,
    shape: '足元を走る炎の線 → 火柱',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.3)
      for (let x = 2; x <= 2 + e * 28; x++) for (let y = 27; y <= 29; y++) D.set(g, x, y, y === 28 ? 3 : 2)
      if (t > 0.2) flames(g, r, 6 + Math.sin(Math.PI * grow(t, 0.2, 1)) * 18, 9, 23)
      if (t > 0.6) boxSparks(g, r, 5, 8, 24, 2, 14, true)
    },
  },
  {
    id: 410,
    name: 'フランメチャージ',
    job: '火魔法使い',
    tier: 2,
    range: '自分',
    pal: 'fire',
    anchor: 'Ground',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '足元の炎が体を包んで立ちのぼる',
    fn: (g, t, r) => {
      flames(g, r, 4 + Math.sin(Math.PI * t) * 7, 3, 29)
      aura(g, r, t, 4, false, [5, 10, 22, 27])
      if (t > 0.4) boxSparks(g, r, 5, 6, 26, 2, 16, true)
    },
  },
  {
    id: 111,
    name: 'ゲキプラーミヤ',
    job: '火魔法使い',
    tier: 2,
    range: '敵単体',
    pal: 'fire',
    anchor: 'Ground',
    caster: 'Hop',
    target: 'ShakeStrong',
    stagger: 0,
    shape: '大きな炎に包む → 爆ぜる',
    fn: (g, t, r) => {
      if (t < 0.8) flames(g, r, 8 + grow(t, 0, 0.5) * 20, 2, 30)
      if (t > 0.5) {
        ring(g, 16, 18, 6 + (t - 0.5) * 22, 2, 10, 0, true)
        boxSparks(g, r, 8, 3, 29, 1, 24, true)
      }
    },
  },
  {
    id: 204,
    name: 'タイダルレイン',
    job: '水魔法使い',
    tier: 2,
    range: '敵横一列',
    pal: 'water',
    anchor: 'Center',
    caster: 'Hop',
    target: 'Shake',
    stagger: 100,
    shape: '降りそそぐ雨 → 足元で波がはねる',
    fn: (g, t, r) => {
      for (let i = 0; i < 6; i++) {
        const x = 4 + i * 5,
          y = -4 + ((t * 40 + i * 7) % 30)
        if (t < 0.8) line(g, x + 2, y, x, y + 5, 1.5, null, false, true)
      }
      if (t > 0.4) {
        const h = Math.sin(Math.PI * grow(t, 0.4, 1)) * 8
        for (let x = 1; x <= 30; x++) {
          const yy = 30 - h * (0.6 + 0.4 * Math.sin(x * 0.7 + t * 8))
          line(g, x, 30, x, yy, 1.2, null, false, true)
        }
        if (t > 0.6) boxSparks(g, r, 5, 3, 29, 14, 24, true)
      }
    },
  },
  {
    id: 411,
    name: 'ヴァッサチャージ',
    job: '水魔法使い',
    tier: 2,
    range: '自分',
    pal: 'water',
    anchor: 'Ground',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '足元の水の輪＋のぼるしずく',
    fn: (g, t, r) => {
      ellipse(g, 16, 27, 4 + t * 10, 1.5 + t * 2.5, 1.4)
      if (t > 0.3) ellipse(g, 16, 27, 3 + (t - 0.3) * 8, 1 + (t - 0.3) * 2, 1.2, null, null, true)
      for (let i = 0; i < 3; i++) drop(g, 9 + i * 7, 24 - ((t * 22 + i * 7) % 20), 2.4, i === 1)
    },
  },
  {
    id: 205,
    name: 'テンペスト',
    job: '風魔法使い',
    tier: 2,
    range: '敵全体',
    pal: 'wind',
    anchor: 'Ground',
    caster: 'Hop',
    target: 'Shake',
    stagger: 60,
    shape: '竜巻が巻き上がる',
    fn: (g, t, r) => {
      if (t < 0.9) tornado(g, r, t)
      boxSparks(g, r, 3 + t * 4, 3, 29, 2, 28, true)
    },
  },
  {
    id: 412,
    name: 'ヴィントチャージ',
    job: '風魔法使い',
    tier: 2,
    range: '自分',
    pal: 'wind',
    anchor: 'Ground',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '体のまわりを回る風＋葉っぱ',
    fn: (g, t, r) => {
      swirl(g, 16, 22, 12, t * 6, 3, 2)
      for (let i = 0; i < 3; i++) {
        const a = t * 7 + i * 2.1
        spark(g, 16 + Math.cos(a) * 12, 16 + Math.sin(a) * 6 - t * 8, true, true)
      }
    },
  },
  {
    id: 310,
    name: 'ホーリーリカバー',
    job: '神官',
    tier: 2,
    range: '味方縦一列',
    pal: 'holy',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 100,
    shape: '上から光の柱 → ＋印',
    fn: (g, t, r) => {
      const w = Math.round(Math.sin(Math.PI * t) * 6)
      for (let x = -w; x <= w; x++)
        for (let y = 0; y < 32; y++) D.set(g, 16 + x, y, Math.abs(x) <= 1 ? 3 : Math.abs(x) <= w * 0.6 ? 2 : 1)
      if (t > 0.3) plus(g, 16, 16 - t * 4, 5, true)
      boxSparks(g, r, 5, 6, 26, 2, 30)
    },
  },
  {
    id: 513,
    name: 'リジェネレイ',
    job: '神官',
    tier: 2,
    range: '味方単体',
    pal: 'heal',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: 'らせんにのぼる緑の光 → 小さな＋印',
    fn: (g, t, r) => {
      for (let i = 0; i < 7; i++) {
        const s = (i / 7 + t * 0.6) % 1
        const a = s * Math.PI * 3
        const x = 16 + Math.cos(a) * 9,
          y = 29 - s * 24
        if (Math.sin(a) > -0.3) plus(g, x, y, 2)
        else spark(g, x, y, false)
      }
      ellipse(g, 16, 28, 9, 2.5, 1.2)
      if (t > 0.5) plus(g, 16, 8, t > 0.8 ? 2 : 3, true)
    },
  },
  {
    id: 514,
    name: 'ソウルリープ',
    job: '死霊使い',
    tier: 2,
    range: '敵単体',
    pal: 'dark',
    anchor: 'Center',
    caster: 'Hop',
    target: 'Twitch',
    stagger: 0,
    shape: '魂が引き抜かれて上へ → ドクロが光る',
    fn: (g, t, r) => {
      ring(g, 16, 18, 10 - t * 6, 1.4, 8, t * 5)
      if (t > 0.2) ghost(g, 16, 18 - grow(t, 0.2, 1) * 12, 0.8, t, true)
      if (t > 0.6) skull(g, 16, 20, 1)
    },
  },
  {
    id: 206,
    name: '死霊召喚',
    job: '死霊使い',
    tier: 2,
    range: '敵単体',
    pal: 'dark',
    anchor: 'Center',
    caster: 'Hop',
    target: 'Shake',
    stagger: 0,
    shape: '左上から死霊が飛びかかる → 闇が弾ける',
    fn: (g, t, r) => {
      if (t < 0.6) {
        const e = grow(t, 0, 0.6)
        ghost(g, 4 + e * 12, 4 + e * 10, 1, t, true)
      }
      if (t >= 0.5) {
        disc(g, 16, 16, 3 + (t - 0.5) * 6)
        rays(g, 16, 16, 8, 5, 8 + (t - 0.5) * 12, 2)
        sparks(g, r, 5, 10, 15, 16, 16, true)
      }
    },
  },
  {
    id: 302,
    name: 'デカテラピー',
    job: '死霊使い',
    tier: 2,
    range: '味方単体',
    pal: 'heal',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '大きな＋印が弾ける＋光の輪',
    fn: (g, t, r) => {
      const L = t < 0.5 ? 3 + grow(t, 0, 0.5) * 7 : 10 - (t - 0.5) * 8
      plus(g, 16, 16, Math.round(L))
      if (t > 0.3) ring(g, 16, 16, 6 + t * 9, 1.4, 10, 0, true)
      boxSparks(g, r, 4 + t * 4, 3, 29, 3, 29)
    },
  },
  {
    id: 515,
    name: 'ポイズンショット',
    job: 'スナイパー',
    tier: 2,
    range: '敵単体',
    pal: 'poison',
    anchor: 'Center',
    caster: 'Hop',
    target: 'Shake',
    stagger: 0,
    shape: '毒の矢が刺さる → 毒の泡',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.35)
      arrow(g, -10 + e * 18, 16, 6 + e * 12, 16, true)
      if (t > 0.35) {
        const k = grow(t, 0.35, 1)
        bubble(g, 12, 22 - k * 12, 2 + k * 2)
        bubble(g, 22, 24 - k * 10, 1.5 + k * 2)
        if (k > 0.5) ring(g, 18, 8, 3 + k * 3, 1.2, 5)
      }
    },
  },
  {
    id: 516,
    name: '急所撃ち',
    job: 'スナイパー',
    tier: 2,
    range: '敵単体',
    pal: 'target',
    anchor: 'Center',
    caster: 'Hop',
    target: 'ShakeStrong',
    stagger: 0,
    shape: '照準がしぼむ → 白い閃光',
    fn: (g, t, r) => {
      if (t < 0.6) crosshair(g, 16, 16, Math.round(13 - grow(t, 0, 0.5) * 8))
      if (t >= 0.5) {
        star4(g, 16, 16, Math.round(4 + Math.sin(Math.PI * grow(t, 0.5, 1)) * 8), true)
        sparks(g, r, 5, 8, 14, 16, 16, true)
      }
    },
  },
  {
    id: 609,
    name: 'つらぬきうち',
    job: 'スナイパー',
    tier: 2,
    range: '敵単体',
    pal: 'steel',
    anchor: 'Center',
    caster: 'Hop',
    target: 'Shake',
    stagger: 0,
    shape: '矢が体を突き抜ける → 鎧のかけら',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.6)
      if (t < 0.8) arrow(g, -12 + e * 40, 15, -2 + e * 40, 15)
      if (t > 0.3) {
        line(g, 2, 15, 30, 15, 1.2, null, true, true)
        rays(g, 16, 15, 6, 3, 4 + grow(t, 0.3, 1) * 9, 1, 30)
      }
      if (t > 0.5) boxSparks(g, r, 5, 18, 30, 8, 24)
    },
  },
  {
    id: 517,
    name: 'スタンワイヤー',
    job: '罠師',
    tier: 2,
    range: '敵単体',
    pal: 'steel',
    anchor: 'Center',
    caster: 'Hop',
    target: 'Twitch',
    stagger: 0,
    shape: '鋼線が巻きつく → 黄色の火花',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.5)
      line(g, 0, 4, e * 32, 4 + e * 22, 1.2, null, false, true)
      line(g, 31, 6, 31 - e * 32, 6 + e * 20, 1.2, null, false, true)
      if (t > 0.3) line(g, 0, 18, 31, 14, 1.2, null, false, true)
      if (t > 0.5) {
        bolt(g, r, 8 + ((t * 10) % 16), 6, 24, 1.6, true)
        sparks(g, r, 6, 6, 14, 16, 16, true)
      }
    },
  },
  {
    id: 413,
    name: '黒霧',
    job: '罠師',
    tier: 2,
    range: '敵全体',
    pal: 'smoke',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 60,
    shape: '黒い霧がもくもく広がる',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.6)
      cloud(g, 16, 18, 3 + e * 6)
      if (t > 0.3) {
        cloud(g, 9, 10, 2 + e * 3)
        cloud(g, 24, 11, 2 + e * 3)
      }
      if (t > 0.7) boxSparks(g, r, 4, 4, 28, 4, 28)
    },
  },
  {
    id: 504,
    name: 'トラップセット',
    job: '罠師',
    tier: 2,
    range: '敵単体',
    pal: 'steel',
    anchor: 'Ground',
    caster: 'Hop',
    target: 'Shake',
    stagger: 0,
    shape: '足元のトラバサミがガチン',
    fn: (g, t, r) => {
      const open = t < 0.4 ? 1 : t < 0.6 ? 0.4 : 0
      trap(g, 16, 24, 12, open)
      if (t >= 0.5) {
        rays(g, 16, 25, 6, 4, 6 + grow(t, 0.5, 1) * 6, 1, 0, true)
        boxSparks(g, r, 3, 6, 26, 16, 22, true)
      }
    },
  },
  // ===== 3次職 =====
  {
    id: 140,
    name: '覇王斬',
    job: 'グランドウォリアー',
    tier: 3,
    range: '敵横一列',
    pal: 'gold',
    anchor: 'Center',
    caster: 'Step',
    target: 'ShakeStrong',
    stagger: 100,
    changed: true,
    shape: '赤い覇気から斬り上げ → 空に裂け目が走り、光が降りそそぐ',
    fn: (g, t, r) => {
      if (t < 0.35) {
        aura(g, r, t, 5, true, [5, 27])
        line(g, 4, 30, 4 + grow(t, 0, 0.3) * 26, 30 - grow(t, 0, 0.3) * 28, 6)
      }
      if (t >= 0.3 && t < 0.6) line(g, 4, 30, 30, 2, 3)
      if (t >= 0.35) {
        const w = grow(t, 0.35, 0.7)
        if (w > 0.3) radiance(g, 16, 6, 9, 3, 6 + grow(t, 0.45, 1) * 20, 22.5, true)
        const half = 3 + w * 13,
          rr = rng(140)
        for (let x = Math.round(16 - half); x <= 16 + half; x++) {
          const f = 1 - Math.abs(x - 16) / half
          const h = Math.max(0, Math.round(f * 3.5 * (0.4 + w * 0.6) + (rr() - 0.5) * 1.5))
          for (let y = 6 - h - 1; y <= 6 + h + 1; y++)
            D.set(g, x, y, Math.abs(y - 6) > h ? 1 : Math.abs(y - 6) >= h - 0.5 && h > 1 ? 2 : 3)
        }
      }
      if (t >= 0.7) boxSparks(g, r, 6, 3, 29, 12, 30, true)
    },
  },
  {
    id: 414,
    name: '神速の構え',
    job: 'グランドウォリアー',
    tier: 3,
    range: '自分',
    pal: 'gold',
    anchor: 'Ground',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '金の気＋横に流れる速さの線',
    fn: (g, t, r) => {
      aura(g, r, t, 5 + t * 4, false, [8, 16, 24])
      for (let i = 0; i < 4; i++) {
        const y = 8 + i * 6,
          x = 31 - ((t * 50 + i * 13) % 40)
        line(g, x, y, x + 10, y, 1, null, false, true)
        D.set(g, x - 2, y, 7)
      }
    },
  },
  {
    id: 415,
    name: '鬼の覚悟',
    job: 'グランドウォリアー',
    tier: 3,
    range: '自分',
    pal: 'oni',
    anchor: 'Ground',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '赤黒い気が噴き出す＋血のしずく',
    fn: (g, t, r) => {
      aura(g, r, t, 6 + t * 8, false)
      aura(g, r, t + 0.4, 4 + t * 4, true, [9, 23])
      if (t > 0.3) for (let i = 0; i < 3; i++) drop(g, 8 + i * 8, 6 + ((t * 30 + i * 5) % 18), 1.6)
    },
  },
  {
    id: 141,
    name: '一刀両断',
    job: 'グランドウォリアー',
    tier: 3,
    range: '敵単体',
    pal: 'blade',
    anchor: 'Center',
    caster: 'Step',
    target: 'ShakeStrong',
    stagger: 0,
    shape: '縦の一閃が走る → 左右に裂ける光',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.3)
      if (t < 0.5) line(g, 16, 0, 16, e * 32, 6)
      if (t >= 0.35) {
        const s = grow(t, 0.35, 1) * 10
        line(g, 16 - s, 1, 16 - s, 31, 2, null, false, true)
        line(g, 16 + s, 1, 16 + s, 31, 2, null, false, true)
        if (t < 0.8) ring(g, 16, 16, 3 + s, 1.5, 8, 0, true)
        boxSparks(g, r, 6, 16 - s, 16 + s, 2, 30, true)
      }
    },
  },
  {
    id: 518,
    name: '死守',
    job: 'グランドガード',
    tier: 3,
    range: '自分',
    pal: 'shieldBlue',
    anchor: 'Front',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '大きな盾を構える＋左右に伸びる鎖',
    fn: (g, t, r) => {
      shield(g, 0.6 + grow(t, 0, 0.3) * 0.5, 16, 16)
      if (t > 0.3) {
        const e = grow(t, 0.3, 0.8)
        chain(g, 8, 8, 8 - e * 8, 8 - e * 6, true)
        chain(g, 24, 8, 24 + e * 8, 8 - e * 6, true)
      }
      if (t > 0.6 && t < 0.9) star4(g, 23, 5, 3)
    },
  },
  {
    id: 416,
    name: '堅城の構え',
    job: 'グランドガード',
    tier: 3,
    range: '自分',
    pal: 'steel',
    anchor: 'Ground',
    caster: 'Hop',
    target: null,
    stagger: 0,
    changed: true,
    shape: '足元から城壁がせり上がる（石積み＋狭間）→ キラッ',
    fn: (g, t, r) => {
      const h = Math.round(4 + grow(t, 0, 0.5) * 16)
      const top = 30 - h
      for (let y = top; y <= 30; y++)
        for (let x = 3; x <= 28; x++) {
          const row = Math.floor((y - top) / 4),
            mortar = (y - top) % 4 === 3 || (x + (row % 2) * 3) % 6 === 0
          D.set(g, x, y, mortar ? 1 : y - top < 2 ? 3 : 2)
        }
      for (let x = 3; x <= 28; x++)
        if (Math.floor((x - 3) / 4) % 2 === 0) for (let y = top - 3; y < top; y++) D.set(g, x, y, y === top - 3 ? 3 : 2)
      if (t < 0.5) boxSparks(g, r, 4, 2, 30, 26, 31)
      if (t > 0.55 && t < 0.9) star4(g, 25, top - 2, 3, true)
    },
  },
  {
    id: 417,
    name: '不動風林',
    job: 'グランドガード',
    tier: 3,
    range: '自分',
    pal: 'furin',
    anchor: 'Ground',
    caster: 'Hop',
    target: null,
    stagger: 0,
    changed: true,
    shape: '風林火山：風が吹き → 林が立ち → 火が燃え → 動かざる山がそびえる',
    fn: (g, t, r, k) => {
      // 風（1〜2 コマ目）
      if (k <= 2)
        for (let i = 0; i < 4; i++) {
          const y = 6 + i * 6,
            x = 31 - ((k * 12 + i * 9) % 36)
          line(g, x, y, x + 10, y - 1, 1.4, null, true, true)
          D.set(g, x - 2, y + 1, 7)
        }
      // 林（2〜3 コマ目）
      if (k >= 2 && k <= 4) {
        const h = k === 2 ? 0.6 : 1
        ;[
          [6, 0.8],
          [13, 1],
          [20, 0.9],
          [26, 0.75],
        ].forEach(([x, s]) => {
          const H = 14 * s * h
          D.poly(
            g,
            [
              [-4, 0],
              [0, -H],
              [4, 0],
            ],
            x,
            29,
            1,
            5,
          )
          D.poly(
            g,
            [
              [-2.5, -H * 0.35],
              [0, -H],
              [2.5, -H * 0.35],
            ],
            x,
            29,
            1,
            6,
          )
          D.set(g, x, 30, 1)
        })
      }
      // 火（4〜5 コマ目）
      if (k >= 4 && k <= 5) flames(g, r, k === 4 ? 14 : 9, 3, 29, 29, 2)
      // 山（5 コマ目〜、そのまま残る）
      if (k >= 5) {
        const h = k === 5 ? 16 : 22
        D.poly(
          g,
          [
            [-15, 0],
            [-5, -h * 0.75],
            [0, -h],
            [5, -h * 0.8],
            [15, 0],
          ],
          16,
          30,
          1,
          1,
        )
        D.poly(
          g,
          [
            [-11, 0],
            [-3, -h * 0.65],
            [0, -h * 0.85],
            [4, -h * 0.65],
            [11, 0],
          ],
          16,
          30,
          1,
          2,
        )
        D.poly(
          g,
          [
            [-3, 0],
            [0, -3],
            [3, 0],
            [1.5, 1.5],
            [-1.5, 1.5],
          ],
          16,
          30 - h + 3,
          1,
          3,
        )
        if (k === 6) {
          star4(g, 24, 8, 2)
          boxSparks(g, r, 3, 2, 30, 24, 31)
        }
      }
    },
  },
  {
    id: 207,
    name: 'エレメンタルストーム',
    job: 'グランドキャスター',
    tier: 3,
    range: '敵全体',
    pal: 'cosmos',
    anchor: 'Center',
    caster: 'Hop',
    target: 'Shake',
    stagger: 60,
    changed: true,
    shape: '星の散る暗い宇宙のうずに、深紅・群青・深緑の三つの腕が巻き込まれ、白い核から弾ける',
    fn: (g, t, r) => {
      const R = 8 + grow(t, 0, 0.4) * 7
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 32; x++) {
          const d = Math.hypot(x - 16, (y - 16) * 1.3)
          if (d < R && (x * 7 + y * 13) % 5 === 0) D.set(g, x, y, d < R * 0.5 ? 5 : 1)
        }
      if (t < 0.8) {
        swirl(g, 16, 16, R, t * 6, 1, 2)
        swirl(g, 16, 16, R, t * 6 + (Math.PI * 2) / 3, 1, 2, true)
        swirl(g, 16, 16, R, t * 6 + (Math.PI * 4) / 3, 1, 2, 2)
      }
      const rr = rng(2070 + Math.floor(t * 6))
      for (let i = 0; i < 7; i++) {
        const x = 2 + rr() * 28,
          y = 2 + rr() * 28
        if (Math.hypot(x - 16, y - 16) < R + 3) star4(g, x, y, rr() < 0.3 ? 2 : 0)
      }
      if (t >= 0.55) {
        const k = grow(t, 0.55, 1)
        disc(g, 16, 16, 1.5 + Math.sin(Math.PI * Math.min(1, k * 1.5)) * 4)
        ring(g, 16, 16, 4 + k * 11, 1.6, 6, 0, 2)
        ring(g, 16, 16, 3 + k * 9, 1.2, 6, 0.5, true)
      }
    },
  },
  {
    id: 418,
    name: 'エレメントチャージ',
    job: 'グランドキャスター',
    tier: 3,
    range: '自分',
    pal: 'elem3',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 0,
    changed: true,
    shape: '火・水・風の三つの玉が回りながら体へ集まる → 白く光る',
    fn: (g, t, r) => {
      const R = 13 - grow(t, 0, 0.8) * 10
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3,
          acc = i === 0 ? false : i === 1 ? true : 2
        const x = 16 + Math.cos(a) * R,
          y = 16 + Math.sin(a) * R * 0.7
        disc(g, x, y, 2.6, acc)
        D.set(g, x - Math.cos(a + 0.5) * 4, y - Math.sin(a + 0.5) * 3, acc === 2 ? 10 : acc ? 6 : 2)
      }
      if (t > 0.7) {
        star4(g, 16, 16, 5)
        ring(g, 16, 16, 10, 1.2, 9)
      }
    },
  },
  {
    id: 419,
    name: 'リミットブレーク',
    job: 'グランドキャスター',
    tier: 3,
    range: '自分',
    pal: 'dark',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 0,
    changed: true,
    shape: '体を囲む鎖の輪が締まる → 砕け散る → 紫の気が噴き上がる',
    fn: (g, t, r) => {
      if (t < 0.5) {
        const R = 13 - grow(t, 0, 0.4) * 3
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + t
          ring(g, 16 + Math.cos(a) * R, 18 + Math.sin(a) * R * 0.45, 1.7, 1.2, null, null, true)
        }
      }
      if (t >= 0.45 && t < 0.85) {
        const k = grow(t, 0.45, 0.85)
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2
          const R = 10 + k * 6
          D.set(g, 16 + Math.cos(a) * R, 18 + Math.sin(a) * R * 0.5, 6)
          D.set(g, 16 + Math.cos(a) * (R + 1), 18 + Math.sin(a) * (R + 1) * 0.5, 7)
        }
        star4(g, 16, 18, 4)
      }
      if (t >= 0.5) aura(g, r, t, 6 + t * 8, false, [7, 12, 20, 25])
    },
  },
  {
    id: 311,
    name: '大祝福',
    job: 'グランドプリースト',
    tier: 3,
    range: '味方全体',
    pal: 'holy',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 60,
    shape: '天からの光条＋舞い降りる光の羽',
    fn: (g, t, r) => {
      for (let i = -2; i <= 2; i++)
        line(g, 16 + i * 2, 0, 16 + i * 6, 8 + Math.sin(Math.PI * t) * 22, 1.4, null, false, true)
      for (let i = 0; i < 4; i++) {
        const y = (t * 30 + i * 8) % 30
        star4(g, 5 + i * 7, y, 2, true)
      }
      if (t > 0.4) plus(g, 16, 18, 4)
    },
  },
  {
    id: 312,
    name: '魂呼び',
    job: 'グランドプリースト',
    tier: 3,
    range: '味方単体（戦闘不能）',
    pal: 'holy',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 0,
    shape: '光の輪が降りる → 魂の炎が体へ戻る',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.5)
      ring(g, 16, 4 + e * 6, 6, 1.4, null, null, true)
      if (t > 0.15 && t < 0.85) {
        const f = grow(t, 0.15, 0.8)
        ghost(g, 16, 8 + f * 10, 1, t)
      }
      if (t > 0.7) {
        star4(g, 16, 18, 6, true)
        sparks(g, r, 6, 8, 14)
      }
    },
  },
  {
    id: 420,
    name: '聖なるバリア',
    job: 'グランドプリースト',
    tier: 3,
    range: '味方全体',
    pal: 'holy',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 60,
    shape: '十字の光 → 金の六角形の結界',
    fn: (g, t, r) => {
      if (t < 0.5) plus(g, 16, 16, Math.round(4 + t * 16), true)
      if (t > 0.25) hex(g, 16, 16, 14, t > 0.85 ? 1.5 : 3)
      if (t > 0.4) hex(g, 16, 16, 8, 1)
      if (t > 0.6) boxSparks(g, r, 5, 5, 27, 5, 27, true)
    },
  },
  {
    id: 519,
    name: 'エンドレストラップ',
    job: 'グランドレンジャー',
    tier: 3,
    range: '敵全体',
    pal: 'steel',
    anchor: 'Ground',
    caster: 'Hop',
    target: 'Shake',
    stagger: 60,
    changed: true,
    shape: '罠が次々に湧いて足元を埋め尽くす → 鋼線でつながって一斉にガチン',
    fn: (g, t, r, k) => {
      const spots = [
        [7, 27],
        [25, 27],
        [16, 22],
        [7, 17],
        [25, 17],
        [16, 12],
      ]
      const n = Math.min(spots.length, 1 + k)
      for (let i = 0; i < n; i++) {
        const [x, y] = spots[i]
        trap(g, x, y, 4, k >= 6 ? 0 : 1)
      }
      if (k >= 5)
        for (let i = 1; i < n; i++)
          line(g, spots[i - 1][0], spots[i - 1][1] + 3, spots[i][0], spots[i][1] + 3, 1, null, true, true)
      if (k >= 6) {
        rays(g, 16, 20, 8, 11, 15, 1, 22.5, true)
        boxSparks(g, r, 6, 3, 29, 10, 30, true)
      }
    },
  },
  {
    id: 520,
    name: 'デスハント',
    job: 'グランドレンジャー',
    tier: 3,
    range: '敵単体',
    pal: 'scythe',
    anchor: 'Center',
    caster: 'Hop',
    target: 'ShakeStrong',
    stagger: 0,
    shape: '赤い照準 → 黒い一矢 → ドクロ',
    fn: (g, t, r) => {
      if (t < 0.45) crosshair(g, 16, 16, Math.round(12 - grow(t, 0, 0.4) * 6), true)
      if (t >= 0.3 && t < 0.7) {
        const e = grow(t, 0.3, 0.55)
        line(g, 31, 2, 31 - e * 16, 2 + e * 14, 3)
      }
      if (t >= 0.55) {
        skull(g, 16, 14, 1.1)
        rays(g, 16, 16, 8, 8, 10 + (t - 0.55) * 10, 1, 0, true)
      }
    },
  },
  {
    id: 610,
    name: '流星の矢',
    job: 'グランドレンジャー',
    tier: 3,
    range: '敵単体',
    pal: 'star',
    anchor: 'Center',
    caster: 'Hop',
    target: 'ShakeStrong',
    stagger: 0,
    shape: '右上から尾を引く星の矢 → 星が弾ける',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.45)
      if (t < 0.55) {
        line(g, 31, 0, 31 - e * 15, e * 15, 3, null, false)
        star5(g, 31 - e * 15, e * 15, 4, true)
      }
      if (t >= 0.45) {
        star5(g, 16, 16, 4 + Math.sin(Math.PI * grow(t, 0.45, 1)) * 5, true)
        rays(g, 16, 16, 8, 6, 8 + (t - 0.45) * 14, 2, 22.5)
        sparks(g, r, 6, 10, 15, 16, 16, true)
      }
    },
  },
  // ===== 4次職（神々しい＝白金、禍々しい＝赤黒＋紫） =====
  {
    id: 421,
    name: '将軍の号令',
    job: '大将軍',
    tier: 4,
    theme: 'divine',
    range: '自分',
    pal: 'divine',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 0,
    screen: 'DivineShake',
    shape: '天から光の柱 → 頭上に天使の輪 → 後光が広がる＋金の気',
    fn: (g, t, r) => {
      if (t < 0.45) pillar(g, 16, Math.round(1 + grow(t, 0, 0.3) * 5), 31)
      if (t >= 0.3) {
        halo(g, 16, 4, 6, true)
        radiance(g, 16, 14, 16, 6, 6 + grow(t, 0.3, 0.8) * 10, t * 20)
      }
      if (t >= 0.45) aura(g, r, t, 5 + t * 5, false, [4, 28])
      if (t >= 0.6) boxSparks(g, r, 6, 2, 30, 2, 30, true)
    },
  },
  {
    id: 611,
    name: '天下無双',
    job: '大将軍',
    tier: 4,
    theme: 'ominous',
    range: '敵横一列',
    pal: 'ominous',
    anchor: 'Center',
    caster: 'Step',
    target: 'ShakeStrong',
    stagger: 100,
    screen: 'OminousShake',
    shape: '赤黒い 4 連斬り → 空間に黒いひびが残る → 闇が収束して紫に爆ぜる',
    fn: (g, t, r) => {
      const S = [
        [3, 3, 29, 29],
        [29, 3, 3, 29],
        [1, 12, 31, 20],
        [12, 1, 20, 31],
      ]
      S.forEach((s, i) => {
        const at = i * 0.1
        if (t >= at && t < at + 0.35) line(g, ...s, t < at + 0.1 ? 5 : 2.4)
      })
      if (t >= 0.25) {
        const rr = rng(611)
        const n = 4 + Math.round(grow(t, 0.25, 0.6) * 5)
        crack(g, rr, 16, 16, n, -0.8)
        crack(g, rr, 16, 16, n, 2.4)
      }
      if (t >= 0.5 && t < 0.75) disc(g, 16, 16, 6 - (t - 0.5) * 16, true)
      if (t >= 0.7) {
        ring(g, 16, 16, 4 + (t - 0.7) * 34, 2.4, 12, 0, true)
        rays(g, 16, 16, 8, 3, 6 + (t - 0.7) * 30, 2, 22.5)
        sparks(g, r, 8, 10, 16, 16, 16, true)
      }
    },
  },
  {
    id: 208,
    name: '大流星',
    job: '大魔法使い',
    tier: 4,
    theme: 'ominous',
    range: '敵全体',
    pal: 'ominous',
    anchor: 'Center',
    caster: 'Hop',
    target: 'ShakeStrong',
    stagger: 80,
    screen: 'OminousShake',
    shape: '黒い芯の凶星が紫の尾を引いて落ちる → 赤黒い爆発と地割れ',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.45)
      if (t < 0.5) {
        line(g, 31, -6, 31 - e * 15, -6 + e * 22, 5, null, true)
        disc(g, 31 - e * 15, -6 + e * 22, 4)
        D.set(g, 31 - e * 15, -6 + e * 22, 0)
        boxSparks(g, r, 4, 16, 31, 0, 14, true)
      }
      if (t >= 0.45) {
        const k = grow(t, 0.45, 1)
        disc(g, 16, 20, 4 + Math.sin(Math.PI * Math.min(1, k * 1.4)) * 9)
        if (k < 0.5) disc(g, 16, 20, 2.5 * (1 - k * 2), true)
        rays(g, 16, 20, 10, 9, 10 + k * 8, 2, 0, true)
        const rr = rng(208)
        crack(g, rr, 16, 30, 3 + Math.round(k * 5), Math.PI)
        crack(g, rr, 16, 30, 3 + Math.round(k * 5), 0)
      }
    },
  },
  {
    id: 313,
    name: '星の祈り',
    job: '大魔法使い',
    tier: 4,
    theme: 'divine',
    range: '味方全体',
    pal: 'divine',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 60,
    screen: 'Divine',
    shape: '光の柱に星が降りる → 天使の輪＋八方に光る大きな星',
    fn: (g, t, r) => {
      if (t < 0.7) pillar(g, 16, Math.round(Math.sin(Math.PI * grow(t, 0, 0.7)) * 5), 31)
      for (let i = 0; i < 4; i++) {
        const y = -4 + ((t * 36 + i * 8) % 34)
        star4(g, 4 + i * 8, y, 2, true)
      }
      if (t > 0.35) {
        halo(g, 16, 5, 7, true)
        star4(g, 16, 18, Math.round(3 + Math.sin(Math.PI * grow(t, 0.35, 1)) * 7))
        radiance(g, 16, 18, 8, 4, 10 + t * 4, 22.5)
      }
    },
  },
  {
    id: 602,
    name: '魔力の歌',
    job: '大魔法使い',
    tier: 4,
    theme: 'divine',
    range: '味方全体',
    pal: 'divine',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 60,
    screen: 'Divine',
    shape: '白い翼が開く＋天使の輪＋金の音符が舞う',
    fn: (g, t, r) => {
      wings(g, 16, 16, 14, grow(t, 0, 0.5), true)
      if (t > 0.2) halo(g, 16, 5, 6)
      for (let i = 0; i < 3; i++) note(g, 6 + i * 9, 30 - ((t * 30 + i * 9) % 24), false)
      if (t > 0.5) boxSparks(g, r, 5, 3, 29, 3, 29, true)
    },
  },
  {
    id: 521,
    name: '首狩り',
    job: '大盗賊',
    tier: 4,
    theme: 'ominous',
    range: '敵単体',
    pal: 'ominous',
    anchor: 'Center',
    caster: 'Step',
    target: 'ShakeStrong',
    stagger: 0,
    screen: 'OminousShake',
    shape: '紫に光る大鎌のなぎ払い → 赤い一筋とひび → ドクロ',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.4)
      if (t < 0.55) {
        arc(g, 16, -8, 22, 25, 25 + e * 130, 7, true)
        arc(g, 16, -8, 22, 25, 25 + e * 130, 3)
      }
      if (t >= 0.35) {
        line(g, 1, 13, 31, 13, t < 0.7 ? 3 : 1.6, null, false, true)
        const rr = rng(521)
        const n = 3 + Math.round(grow(t, 0.35, 0.7) * 3)
        crack(g, rr, 6, 13, n, 1.2)
        crack(g, rr, 26, 13, n, 1.9)
      }
      if (t >= 0.55) {
        skull(g, 16, 22, 1, true)
        redEyes(g, 16, 22, false)
        boxSparks(g, r, 5, 4, 28, 8, 30, true)
      }
    },
  },
  {
    id: 422,
    name: '大煙弾',
    job: '大盗賊',
    tier: 4,
    theme: 'ominous',
    range: '敵全体',
    pal: 'smokeEvil',
    anchor: 'Center',
    caster: 'Hop',
    target: 'Twitch',
    stagger: 60,
    screen: 'Ominous',
    changed: true,
    shape: '導火線の火花をつけた煙弾が三つ降る → 黒紫の煙と、その中に赤い目とドクロ',
    fn: (g, t, r) => {
      if (t < 0.35) {
        const e = grow(t, 0, 0.3)
        ;[
          [4, 0],
          [16, -3],
          [28, 1],
        ].forEach(([x, y], i) => {
          const yy = y + e * 14 + i
          disc(g, x, yy, 2.8)
          D.set(g, x + 2, yy - 3, 7)
          D.set(g, x + 3, yy - 4, 6)
        })
      }
      if (t >= 0.3) {
        const e = grow(t, 0.3, 0.7)
        cloud(g, 16, 19, 3 + e * 8)
        cloud(g, 6, 12, 2 + e * 4)
        cloud(g, 26, 11, 2 + e * 4)
      }
      if (t >= 0.5) {
        redEyes(g, 11, 17)
        redEyes(g, 23, 12)
      }
      if (t >= 0.65) {
        skull(g, 18, 23, 0.7, true)
        boxSparks(g, r, 5, 2, 30, 2, 30, true)
      }
    },
  },
  {
    id: 613,
    name: '騎士の重圧',
    job: '大騎士長',
    tier: 4,
    theme: 'divine',
    range: '自分',
    pal: 'divine',
    anchor: 'Overhead',
    caster: 'Hop',
    target: null,
    stagger: 0,
    screen: 'DivineShake',
    shape: '天使の輪をいただく金の「！」（体の前に翼の生えた聖盾を重ねる）',
    second: {
      anchor: 'Front',
      pal: 'divine',
      fn: (g, t) => {
        wings(g, 16, 12, 13, grow(t, 0.1, 0.6), true)
        shield(g, 0.55 + grow(t, 0, 0.3) * 0.35, 16, 17)
        if (t > 0.5 && t < 0.85) star4(g, 23, 7, 3, true)
      },
    },
    fn: (g, t, r) => {
      if (t > 0.1) bang(g)
      halo(g, 16, 2, 6, true)
      radiance(g, 16, 13, 12, 9, 10 + grow(t, 0, 0.6) * 6, t * 15)
    },
  },
  {
    id: 614,
    name: '大騎士の盾',
    job: '大騎士長',
    tier: 4,
    theme: 'divine',
    range: '味方全体',
    pal: 'divine',
    anchor: 'Center',
    caster: 'Hop',
    target: null,
    stagger: 60,
    screen: 'Divine',
    shape: '翼を広げた聖盾が降りる → 天使の輪＋後光',
    fn: (g, t, r) => {
      const d = (1 - grow(t, 0, 0.35)) * 8
      if (t > 0.3) radiance(g, 16, 17, 16, 9, 9 + grow(t, 0.3, 0.8) * 7, 0)
      wings(g, 16, 13 - d, 14, grow(t, 0.1, 0.6), true)
      shield(g, 0.85, 16, 18 - d)
      if (t > 0.4) halo(g, 16, 2, 6, true)
      if (t > 0.65) boxSparks(g, r, 5, 3, 29, 3, 29, true)
    },
  },
  {
    id: 615,
    name: '騎士奮迅',
    job: '大騎士長',
    tier: 4,
    theme: 'divine',
    range: '敵単体',
    pal: 'divine',
    anchor: 'Center',
    caster: 'Step',
    target: 'ShakeStrong',
    stagger: 0,
    screen: 'DivineShake',
    shape: '光の尾を引く聖盾の突進 → 聖なる十字が炸裂＋後光',
    fn: (g, t, r) => {
      const e = grow(t, 0, 0.4)
      if (t < 0.55) {
        for (let i = 0; i < 3; i++) line(g, -12 + e * 14, 9 + i * 7, -2 + e * 14, 9 + i * 7, 1.4, null, true, true)
        shield(g, 0.8, -8 + e * 22, 16)
      }
      if (t >= 0.4) {
        const k = grow(t, 0.4, 1)
        holyCross(g, 18, 17, Math.round(4 + Math.sin(Math.PI * Math.min(1, k * 1.3)) * 10), k > 0.5)
        radiance(g, 18, 15, 16, 8, 9 + k * 7, 11.25, true)
      }
      if (t >= 0.7) sparks(g, r, 6, 11, 16, 18, 16, true)
    },
  },
]

// 4 次職：技の前に使用者に出す「ため」
export const CHARGE = {
  // 神々しい：天から光の柱が差し、輪がしぼんで頭上へ
  divine: (g, t, r) => {
    pillar(g, 16, Math.round(Math.sin(Math.PI * t) * 5), 31)
    halo(g, 16, 3 + (1 - t) * 10, 5 + (1 - t) * 6, true)
    boxSparks(g, r, 4, 4, 28, 4, 30, true)
  },
  // 禍々しい：足元から黒赤の炎が噴き、紫の玉が吸い込まれる
  ominous: (g, t, r) => {
    ellipse(g, 16, 28, 6 + t * 8, 2 + t * 2, 1.4, 8, t * 4, true)
    aura(g, r, t, 5 + t * 6, false, [7, 12, 20, 25])
    const R = 14 - grow(t, 0, 0.8) * 11
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + t * 2
      disc(g, 16 + Math.cos(a) * R, 16 + Math.sin(a) * R * 0.8, 1.6, true)
    }
  },
}

export const FRAMES_BY_TIER = { 2: 6, 3: 7, 4: 8 }
