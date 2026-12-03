// 技エフェクトのスプライトシート（PNG）を作るスクリプト。
// 1 技 = 32×32 ドットのコマを横に並べた画像を client/public/image/move-effect/ に書き出す。
// 見習い・1次職・敵だけが使う技（5〜6 コマ）はこのファイル、2〜4次職（6〜8 コマ）は higherJobs.mjs で描く。
// 実行：node tools/move-effects/generate.mjs
// 絵を変えたら、このスクリプトを直して実行し直し、PNG もコミットする。
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { CHARGE, FRAMES_BY_TIER, MOVES, PAL } from './higherJobs.mjs'
import { N as HIGHER_N, rng as higherRng } from './prims.mjs'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '../../client/public/image/move-effect')
const FRAME = 32

function buildFrames() {
  const N = 32
  const rng = (seed) => {
    let a = seed >>> 0
    return () => {
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  const P = {
    impact: ['#5c2a00', '#e07a00', '#ffcf2e', '#fffbe0'],
    slash: ['#2c3048', '#8e98b0', '#dde4f0', '#ffffff'],
    brk: ['#4a0a0a', '#c22a18', '#ff8a2a', '#fff0a0'],
    bash: ['#2a4a66', '#8cc4e6', '#d4ecfa', '#ffffff'],
    taunt: ['#420606', '#c41e1e', '#ff6a4a', '#ffe6d8'],
    wave: ['#3a3f55', '#b8c0d0', '#e8edf5', '#ffffff'],
    fire: ['#420800', '#d02a00', '#ff9a00', '#fff27a'],
    heal: ['#0c3612', '#2ea040', '#8ef070', '#f2ffe4'],
    guard: ['#0a2450', '#2a6ad0', '#7ac0ff', '#f0faff'],
    zap: ['#3a3000', '#d0a800', '#fff04a', '#ffffff'],
    poison: ['#22082e', '#7a2a90', '#c070d0', '#fae6ff'],
    coil: ['#20280c', '#5a7a22', '#a8cc50', '#f0f8c0'],
    petal: ['#4a0a2a', '#d0507a', '#ff9ec0', '#fff0f6'],
    beast: ['#3a1400', '#b04a10', '#f09040', '#fff0c0'],
    steel: ['#1a2238', '#5a6a90', '#b0c0e0', '#ffffff'],
    pulse: ['#062a3a', '#108ab0', '#60e0ff', '#eaffff'],
    ice: ['#0a2440', '#3a8ad0', '#a8e0ff', '#ffffff'],
    mech: ['#141414', '#a01818', '#ff5040', '#ffe0d8'],
    reaper: ['#0c180e', '#3a6a3a', '#9ad08a', '#f0fff0'],
    earth: ['#2a1606', '#7a4a1e', '#c89058', '#f6e0b8'],
    gold: ['#3a2600', '#c08a00', '#ffd23a', '#fffbe0'],
    magma: ['#300400', '#b02000', '#ff7a10', '#ffe680'],
    blood: ['#2a0008', '#a0101e', '#f04050', '#ffd0d8'],
    aura: ['#3a0a00', '#d04010', '#ff9a3a', '#fff0c0'],
    sun: ['#4a2a00', '#e09000', '#ffe040', '#ffffff'],
    holy: ['#3a3020', '#c8b070', '#fff0b0', '#ffffff'],
    ink: ['#000000', '#1a1a2a', '#4a4a6a', '#a0a0c0'],
    sleep: ['#14204a', '#4a60c0', '#a0b8ff', '#ffffff'],
    spore: ['#102a3a', '#4aa0b0', '#b0f0f0', '#ffffff'],
    dark: ['#0a0014', '#4a1070', '#9a40d0', '#f0d0ff'],
    curse: ['#1a0010', '#7a1050', '#e04090', '#ffd0f0'],
    glitch: ['#000000', '#008a48', '#40ff90', '#ffffff'],
    nether: ['#04100c', '#1a5a4a', '#50c0a0', '#e0fff4'],
    soul: ['#0a1430', '#4060a0', '#a0d0ff', '#ffffff'],
    starry: ['#100a30', '#5040b0', '#c0a0ff', '#fff8d0'],
    royal: ['#2a0a00', '#b02010', '#ffc040', '#fff8e0'],
    hero: ['#2a1400', '#d07000', '#ffd060', '#ffffff'],
  }
  const G = () => new Map()
  const set = (g, x, y, c) => {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= N || y >= N) return
    const k = x + ',' + y
    if ((g.get(k) || 0) < c) g.set(k, c)
  }
  const each = (fn) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) fn(x, y)
  }
  const disc = (g, cx, cy, r) =>
    each((x, y) => {
      const d = Math.hypot(x - cx, y - cy)
      if (d <= r) set(g, x, y, d < r * 0.45 ? 3 : d < r * 0.8 ? 2 : 1)
    })
  const ring = (g, cx, cy, r, w, segs, off) =>
    each((x, y) => {
      const d = Math.hypot(x - cx, y - cy)
      const e = Math.abs(d - r)
      if (e > w / 2) return
      if (segs) {
        const a = (Math.atan2(y - cy, x - cx) + Math.PI + (off || 0)) / (Math.PI * 2)
        if (Math.floor(a * segs * 2) % 2) return
      }
      set(g, x, y, w >= 2.5 && e < 0.6 ? 3 : d < r ? 2 : 1)
    })
  const hex = (g, cx, cy, r, w, segs) =>
    each((x, y) => {
      const dx = Math.abs(x - cx),
        dy = Math.abs(y - cy)
      const q = Math.max(dx, dx * 0.5 + dy * 0.866)
      const e = Math.abs(q - r)
      if (e > w / 2) return
      if (segs) {
        const a = (Math.atan2(y - cy, x - cx) + Math.PI) / (Math.PI * 2)
        if (Math.floor(a * segs * 2) % 2) return
      }
      set(g, x, y, w >= 2.5 && e < 0.6 ? 3 : q < r ? 2 : 1)
    })
  const ray = (g, cx, cy, deg, r0, r1, w) => {
    const a = (deg * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a)
    for (let t = r0; t <= r1; t += 0.4) {
      const f = (t - r0) / (r1 - r0 || 1)
      const col = f < 0.35 ? 3 : f < 0.7 ? 2 : 1
      set(g, cx + c * t, cy + s * t, col)
      if (w > 1 && f < 0.6) {
        set(g, cx + c * t - s, cy + s * t + c, Math.max(1, col - 1))
      }
    }
  }
  const rays = (g, cx, cy, n, r0, r1, w, off) => {
    for (let i = 0; i < n; i++) ray(g, cx, cy, (360 / n) * i + (off || 0), r0, r1, w)
  }
  const line = (g, x0, y0, x1, y1, wmax, tEnd) => {
    const L = Math.hypot(x1 - x0, y1 - y0),
      nx = -(y1 - y0) / L,
      ny = (x1 - x0) / L
    const end = tEnd == null ? 1 : tEnd
    for (let t = 0; t <= end; t += 0.5 / L) {
      const w = Math.max(0.6, wmax * Math.sin(Math.PI * t))
      const px = x0 + (x1 - x0) * t,
        py = y0 + (y1 - y0) * t
      for (let o = -w / 2; o <= w / 2; o += 0.5)
        set(g, px + nx * o, py + ny * o, Math.abs(o) < w * 0.2 ? 3 : Math.abs(o) < w * 0.38 ? 2 : 1)
    }
  }
  const arc = (g, cx, cy, r, a0, a1, wmax) =>
    each((x, y) => {
      const ang = ((Math.atan2(y - cy, x - cx) * 180) / Math.PI + 360) % 360
      if (ang < a0 || ang > a1) return
      const t = (ang - a0) / (a1 - a0)
      const w = wmax * Math.sin(Math.PI * Math.min(1, t * 1.15))
      const d = Math.hypot(x - cx, y - cy) - r
      if (Math.abs(d) > w / 2) return
      set(g, x, y, d > w * 0.12 ? 3 : d > -w * 0.2 ? 2 : 1)
    })
  const spark = (g, x, y, big) => {
    set(g, x, y, 3)
    if (big) {
      set(g, x + 1, y, 2)
      set(g, x - 1, y, 2)
      set(g, x, y + 1, 2)
      set(g, x, y - 1, 2)
    }
  }
  const sparks = (g, rand, n, r0, r1, cx, cy) => {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2,
        r = r0 + rand() * (r1 - r0)
      spark(g, (cx || 16) + Math.cos(a) * r, (cy || 16) + Math.sin(a) * r, rand() < 0.5)
    }
  }
  const boxSparks = (g, rand, n, x0, x1, y0, y1) => {
    for (let i = 0; i < n; i++) spark(g, x0 + rand() * (x1 - x0), y0 + rand() * (y1 - y0), rand() < 0.5)
  }
  const poly = (g, pts, cx, cy, s, c) => {
    const ps = pts.map((p) => [cx + p[0] * s, cy + p[1] * s])
    each((x, y) => {
      let inside = false
      for (let i = 0, j = ps.length - 1; i < ps.length; j = i++) {
        const [xi, yi] = ps[i],
          [xj, yj] = ps[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
      }
      if (inside) set(g, x, y, c)
    })
  }
  const shield = (g, s) => {
    const pts = [
      [-10, -12],
      [10, -12],
      [10, 0],
      [0, 13],
      [-10, 0],
    ]
    poly(g, pts, 16, 16, s, 1)
    poly(g, pts, 16, 15, s * 0.72, 2)
    for (let k = -6; k <= 6; k++)
      for (let o = 0; o <= 1; o++) {
        set(g, 15.5 + o + k * 0, 14 + k * s, 3)
        set(g, 16 + k * s, 11 + o, 3)
      }
  }
  const flames = (g, rand, h) => {
    for (let x = 6; x <= 26; x++) {
      const env = 1 - Math.abs(x - 16) / 12
      const sp = 0.55 + 0.45 * Math.abs(((x * 0.4) % 2) - 1)
      const hh = Math.max(1, h * env * sp * (0.8 + rand() * 0.4))
      for (let k = 0; k <= hh; k++) {
        const f = k / hh
        set(g, x, N - 3 - k, f < 0.4 ? 3 : f < 0.72 ? 2 : 1)
      }
    }
  }
  // 「！」：幅 2・高さ 12 ドット（もとの半分の大きさ）。中心はもとと同じ
  const bang = (g) => {
    for (let y = 9; y <= 16; y++) for (let x = 15; x <= 16; x++) set(g, x, y, y === 16 ? 1 : x === 15 ? 3 : 2)
    for (let y = 19; y <= 20; y++) for (let x = 15; x <= 16; x++) set(g, x, y, x === 15 && y === 19 ? 3 : 2)
  }
  const plus = (g, cx, cy, L) => {
    for (let k = -L; k <= L; k++)
      for (let o = -1; o <= 1; o++) {
        const c = o === 0 ? (Math.abs(k) < L * 0.5 ? 3 : 2) : Math.abs(k) < L * 0.6 ? 2 : 1
        set(g, cx + k, cy + o, c)
        set(g, cx + o, cy + k, c)
      }
  }
  const bolt = (g, rand, x0, y0, y1) => {
    let x = x0,
      y = y0
    while (y < y1) {
      const nx = x + (rand() - 0.5) * 9,
        ny = y + 3 + rand() * 3
      line(g, x, y, nx, ny, 2.6)
      x = nx
      y = ny
    }
  }
  const bubble = (g, cx, cy, r) => {
    each((x, y) => {
      const d = Math.hypot(x - cx, y - cy)
      if (d <= r) set(g, x, y, d > r - 1.1 ? 2 : 1)
    })
    set(g, cx - r * 0.4, cy - r * 0.4, 3)
    if (r > 3) set(g, cx - r * 0.4 + 1, cy - r * 0.4, 3)
  }

  const del = (g, x, y) => g.delete(Math.round(x) + ',' + Math.round(y))
  const rect = (g, x0, y0, x1, y1, c) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(g, x, y, c)
  }
  const ell = (g, cx, cy, a, b, deg, lv = [1, 2, 3]) => {
    const t = (deg * Math.PI) / 180,
      c = Math.cos(t),
      s = Math.sin(t)
    each((x, y) => {
      const dx = x - cx,
        dy = y - cy,
        u = (dx * c + dy * s) / a,
        v = (-dx * s + dy * c) / b,
        d = Math.hypot(u, v)
      if (d <= 1) set(g, x, y, d < 0.45 ? lv[2] : d < 0.8 ? lv[1] : lv[0])
    })
  }
  const drop = (g, cx, cy, r) => {
    disc(g, cx, cy, r)
    for (let k = 1; k <= r * 1.6; k++) {
      const w = r * (1 - k / (r * 1.7))
      for (let o = -w; o <= w; o += 0.5) set(g, cx + o, cy - k, Math.abs(o) < w * 0.4 ? 2 : 1)
    }
  }
  const flameUp = (g, cx, cy, r) => {
    disc(g, cx, cy, r)
    for (let k = 1; k <= r * 2.2; k++) {
      const w = r * (1 - k / (r * 2.3))
      for (let o = -w; o <= w; o += 0.5)
        set(g, cx + o + Math.sin(k * 0.6) * 0.8, cy - k, Math.abs(o) < w * 0.35 ? 3 : Math.abs(o) < w * 0.7 ? 2 : 1)
    }
  }
  const star = (g, cx, cy, R, rot = -90) => {
    const pts = []
    for (let i = 0; i < 10; i++) {
      const a = ((rot + i * 36) * Math.PI) / 180,
        rr = i % 2 ? 0.42 : 1
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr])
    }
    poly(g, pts, cx, cy, R, 1)
    poly(g, pts, cx, cy, R * 0.68, 2)
    if (R > 4) disc(g, cx, cy, R * 0.22)
  }
  const crystal = (g, cx, cy, h, w) => {
    poly(
      g,
      [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].map(([x, y]) => [x * w, y * h]),
      cx,
      cy,
      1,
      1,
    )
    poly(
      g,
      [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].map(([x, y]) => [x * w * 0.5, y * h * 0.6]),
      cx,
      cy - h * 0.15,
      1,
      3,
    )
  }
  const skull = (g, cx, cy, s) => {
    disc(g, cx, cy, 6 * s)
    rect(g, Math.round(cx - 3.5 * s), Math.round(cy + 4 * s), Math.round(cx + 3.5 * s), Math.round(cy + 7 * s), 2)
    for (const dx of [-2.5, 2.5])
      for (let y = -1; y <= 1; y++)
        for (let x = -1; x <= 1; x++)
          if (Math.abs(x) + Math.abs(y) < 2 || s > 1.1) del(g, cx + dx * s + x * (s > 1.1 ? 1 : 0.8), cy + 0.5 * s + y)
    del(g, cx, cy + 3.5 * s)
    del(g, cx - 1.5 * s, cy + 6 * s)
    del(g, cx + 1.5 * s, cy + 6 * s)
  }
  const Z = (g, x, y, s) => {
    line(g, x, y, x + 5 * s, y, 1.8)
    line(g, x + 5 * s, y, x, y + 5 * s, 1.8)
    line(g, x, y + 5 * s, x + 5 * s, y + 5 * s, 1.8)
  }
  const chevron = (g, cx, cy, s) => {
    line(g, cx - 5 * s, cy + 4 * s, cx, cy - 1 * s, 2.4)
    line(g, cx, cy - 1 * s, cx + 5 * s, cy + 4 * s, 2.4)
  }
  const coin = (g, cx, cy) => {
    ell(g, cx, cy, 3, 3, 0, [1, 2, 2])
    set(g, cx, cy - 1, 3)
    set(g, cx, cy, 3)
    set(g, cx, cy + 1, 3)
  }
  const spike = (g, cx, base, h, w) => {
    poly(
      g,
      [
        [-w, 0],
        [0, -h],
        [w, 0],
      ],
      cx,
      base,
      1,
      1,
    )
    poly(
      g,
      [
        [-w * 0.4, 0],
        [0, -h * 0.8],
        [w * 0.2, 0],
      ],
      cx,
      base,
      1,
      2,
    )
  }
  const crown = (g, cx, cy, s) => {
    poly(
      g,
      [
        [-7, 4],
        [-7, -3],
        [-3.5, 1],
        [0, -5],
        [3.5, 1],
        [7, -3],
        [7, 4],
      ],
      cx,
      cy,
      s,
      2,
    )
    rect(g, Math.round(cx - 7 * s), Math.round(cy + 3 * s), Math.round(cx + 7 * s), Math.round(cy + 5 * s), 1)
    for (const dx of [-7, 0, 7]) set(g, cx + dx * s, cy + (dx ? -3 : -5) * s, 3)
  }
  const sword = (g, x, y0, y1) => {
    for (let y = y0; y <= y1; y++) {
      set(g, x, y, 3)
      set(g, x - 1, y, 2)
      set(g, x + 1, y, 1)
    }
    rect(g, x - 4, y0 - 2, x + 4, y0 - 1, 2)
    rect(g, x - 1, y0 - 6, x + 1, y0 - 3, 1)
    for (let k = 1; k <= 2; k++) set(g, x, y1 + k, 3 - k)
  }
  const shieldAt = (g, cx, cy, s, lv = 2) => {
    const pts = [
      [-10, -12],
      [10, -12],
      [10, 0],
      [0, 13],
      [-10, 0],
    ]
    poly(g, pts, cx, cy, s, 1)
    poly(g, pts, cx, cy - 1, s * 0.72, lv)
  }
  const voidFill = (g, x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g.set(x + ',' + y, 0)
  }
  const coilRings = (g, k) => {
    for (let i = 0; i < 3; i++) {
      const y = 9 + i * 7
      ell(g, 16, y, 13 - k * 1.6, 2.6, 0)
    }
  }

  const defs = {
    101: [
      'impact',
      [
        (g) => disc(g, 16, 16, 2.5),
        (g) => {
          disc(g, 16, 16, 3.5)
          rays(g, 16, 16, 8, 2, 8, 2)
        },
        (g) => {
          rays(g, 16, 16, 8, 3, 13, 2)
          rays(g, 16, 16, 8, 4, 8, 1, 22.5)
          ring(g, 16, 16, 6, 1.5)
        },
        (g, r) => {
          ring(g, 16, 16, 10, 1.5, 12)
          sparks(g, r, 8, 9, 14)
        },
        (g, r) => sparks(g, r, 6, 11, 15),
      ],
    ],
    102: [
      'slash',
      [
        (g) => arc(g, 16, 20, 11, 150, 215, 4),
        (g) => arc(g, 16, 20, 11, 150, 285, 5),
        (g) => arc(g, 16, 20, 11, 150, 350, 6),
        (g, r) => {
          arc(g, 16, 20, 11, 175, 350, 3)
          sparks(g, r, 4, 10, 13, 16, 20)
        },
        (g, r) => {
          arc(g, 16, 20, 11, 255, 350, 1.6)
          sparks(g, r, 3, 11, 14, 16, 20)
        },
      ],
    ],
    103: [
      'brk',
      [
        (g) => line(g, 4, 4, 28, 28, 5, 0.55),
        (g) => line(g, 4, 4, 28, 28, 5.5),
        (g) => {
          line(g, 4, 4, 28, 28, 4)
          line(g, 28, 4, 4, 28, 5.5)
          disc(g, 16, 16, 3)
        },
        (g) => {
          rays(g, 16, 16, 8, 3, 14, 2, 22.5)
          ring(g, 16, 16, 8, 2)
          disc(g, 16, 16, 2)
        },
        (g, r) => {
          ring(g, 16, 16, 12, 1.5, 10)
          sparks(g, r, 8, 10, 15)
        },
      ],
    ],
    105: [
      'bash',
      [
        (g) => shield(g, 0.55),
        (g) => shield(g, 1),
        (g) => {
          ring(g, 16, 16, 12, 2, 10)
          shield(g, 1)
        },
        (g) => {
          ring(g, 16, 16, 14, 1.5, 12, 0.3)
          rays(g, 16, 16, 8, 8, 13, 1)
        },
        (g, r) => sparks(g, r, 8, 11, 15),
      ],
    ],
    501: [
      'taunt',
      [
        (g) => rays(g, 16, 16, 8, 10, 13, 2, 22.5),
        (g) => {
          bang(g)
          rays(g, 16, 16, 8, 10, 14, 2, 22.5)
        },
        (g) => {
          bang(g)
          rays(g, 16, 16, 8, 11, 15, 2, 22.5)
        },
        (g) => bang(g),
        (g) => {
          bang(g)
          rays(g, 16, 16, 8, 12, 15, 1, 22.5)
        },
      ],
    ],
    '501s': [
      'bash',
      [
        (g) => shield(g, 0.6),
        (g) => shield(g, 1),
        (g) => {
          shield(g, 1)
          spark(g, 24, 5, true)
          spark(g, 27, 9, false)
        },
        (g) => {
          shield(g, 1)
          spark(g, 25, 6, false)
        },
        (g) => shield(g, 1),
      ],
    ],
    106: [
      'wave',
      [
        (g) => disc(g, 16, 16, 3),
        (g) => {
          ring(g, 16, 16, 5, 3)
          disc(g, 16, 16, 2)
        },
        (g) => {
          ring(g, 16, 16, 8.5, 3)
          ring(g, 16, 16, 4, 1.5)
        },
        (g) => {
          ring(g, 16, 16, 11.5, 2.5)
          ring(g, 16, 16, 7, 1.5, 8)
        },
        (g, r) => {
          ring(g, 16, 16, 13.5, 1.5, 14)
          sparks(g, r, 5, 9, 13)
        },
      ],
    ],
    108: [
      'fire',
      [
        (g, r) => flames(g, r, 5),
        (g, r) => flames(g, r, 10),
        (g, r) => {
          flames(g, r, 17)
          boxSparks(g, r, 3, 9, 23, 4, 10)
        },
        (g, r) => {
          flames(g, r, 12)
          boxSparks(g, r, 6, 8, 24, 2, 14)
        },
        (g, r) => {
          flames(g, r, 4)
          boxSparks(g, r, 5, 8, 24, 2, 20)
        },
      ],
    ],
    301: [
      'heal',
      [
        (g, r) => boxSparks(g, r, 5, 8, 24, 22, 29),
        (g, r) => {
          plus(g, 16, 21, 4)
          boxSparks(g, r, 5, 7, 25, 14, 29)
        },
        (g, r) => {
          plus(g, 16, 15, 6)
          boxSparks(g, r, 6, 5, 27, 6, 28)
        },
        (g, r) => {
          plus(g, 16, 10, 4)
          boxSparks(g, r, 6, 5, 27, 2, 20)
        },
        (g, r) => boxSparks(g, r, 5, 6, 26, 1, 12),
      ],
    ],
    402: [
      'guard',
      [
        (g) => hex(g, 16, 16, 6, 1.5, 6),
        (g) => hex(g, 16, 16, 11, 2.5),
        (g) => {
          hex(g, 16, 16, 13, 3)
          hex(g, 16, 16, 8, 1)
        },
        (g, r) => {
          hex(g, 16, 16, 13, 1.5)
          boxSparks(g, r, 5, 9, 23, 9, 23)
        },
        (g, r) => {
          hex(g, 16, 16, 13, 1.2, 9)
          boxSparks(g, r, 4, 7, 25, 7, 25)
        },
      ],
    ],
    502: [
      'zap',
      [
        (g, r) => bolt(g, r, 14, 1, 30),
        (g, r) => {
          bolt(g, r, 19, 1, 30)
          disc(g, 16, 16, 2.5)
        },
        (g, r) => {
          rays(g, 16, 16, 8, 2, 11, 2)
          bolt(g, r, 10, 3, 28)
        },
        (g, r) => {
          sparks(g, r, 8, 6, 14)
          bolt(g, r, 22, 8, 22)
        },
        (g, r) => sparks(g, r, 6, 8, 15),
      ],
    ],
    503: [
      'poison',
      [
        (g) => {
          bubble(g, 12, 25, 3)
          bubble(g, 21, 27, 2.5)
        },
        (g) => {
          bubble(g, 11, 20, 4.5)
          bubble(g, 21, 22, 3.5)
          bubble(g, 16, 27, 2.5)
        },
        (g) => {
          bubble(g, 11, 14, 6)
          bubble(g, 22, 17, 4.5)
          bubble(g, 15, 25, 3.5)
        },
        (g, r) => {
          ring(g, 11, 9, 7, 1.4, 6)
          bubble(g, 22, 12, 5)
          bubble(g, 16, 20, 3.5)
          sparks(g, r, 4, 6, 9, 11, 9)
        },
        (g, r) => {
          ring(g, 22, 8, 6, 1.4, 5)
          ring(g, 16, 15, 4.5, 1.2, 4)
          sparks(g, r, 4, 4, 8, 22, 8)
        },
      ],
    ],
    // 締め付ける：からみつく帯が 3 段に締まる
    125: [
      'coil',
      [
        (g) => ell(g, 16, 16, 14, 2.4, -20),
        (g) => coilRings(g, 0),
        (g) => coilRings(g, 1.5),
        (g, r) => {
          coilRings(g, 3)
          sparks(g, r, 4, 6, 9)
        },
        (g, r) => {
          coilRings(g, 3.6)
          sparks(g, r, 6, 9, 14)
        },
      ],
    ],
    // 花吹雪：花びらの渦が巻いて散る
    126: [
      'petal',
      [0, 1, 2, 3, 4].map((f) => (g, r) => {
        const n = 4 + f * 2
        for (let i = 0; i < n; i++) {
          const a = i * 2.4 + f * 0.9,
            rr = 3 + f * 2.4 + (i % 3)
          ell(g, 16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr, 2.6, 1.3, (a * 180) / Math.PI + 90)
        }
      }),
    ],
    // ウーキーストライク：3 本の爪あと → 爆ぜる
    127: [
      'beast',
      [
        (g) => line(g, 8, 4, 18, 26, 3, 0.5),
        (g) => {
          for (const d of [-5, 0, 5]) line(g, 8 + d, 4, 18 + d, 27, 3.2)
        },
        (g) => {
          for (const d of [-5, 0, 5]) line(g, 8 + d, 4, 18 + d, 27, 2.4)
          disc(g, 15, 17, 3)
        },
        (g, r) => {
          rays(g, 15, 17, 8, 3, 12, 2, 10)
          sparks(g, r, 4, 10, 14)
        },
        (g, r) => sparks(g, r, 7, 10, 15),
      ],
    ],
    // 三叉づき：三つ叉の穂先が 3 回突く
    128: [
      'steel',
      [0, 1, 2, 3, 4].map((f) => (g, r) => {
        if (f === 4) {
          sparks(g, r, 7, 8, 14)
          return
        }
        const dx = [6, 9, 12][f] - (f === 3 ? 0 : 0),
          y = 16 + [-5, 4, 0][f % 3]
        if (f === 3) {
          rays(g, 16, 16, 6, 3, 11, 2)
          disc(g, 16, 16, 2.5)
          return
        }
        line(g, 31, y, dx + 6, y, 2.2)
        for (const o of [-3, 0, 3]) line(g, dx + 6, y + o * 0.6, dx, y + o, 1.8)
        spark(g, dx - 1, y, true)
      }),
    ],
    // パルスブレイク：脈打つ波紋が 2 回 → 割れる
    129: [
      'pulse',
      [
        (g) => ring(g, 16, 16, 4, 2),
        (g) => {
          ring(g, 16, 16, 8, 2.4)
          ring(g, 16, 16, 3, 1.5)
        },
        (g) => {
          ring(g, 16, 16, 12, 2)
          ring(g, 16, 16, 7, 2.4)
        },
        (g, r) => {
          line(g, 16, 2, 13, 14, 2.4)
          line(g, 13, 14, 19, 20, 2.4)
          line(g, 19, 20, 15, 30, 2.4)
          ring(g, 16, 16, 12, 1.2, 10)
          sparks(g, r, 4, 6, 10)
        },
        (g, r) => {
          line(g, 16, 2, 13, 14, 1.4)
          line(g, 13, 14, 19, 20, 1.4)
          sparks(g, r, 7, 9, 15)
        },
      ],
    ],
    // タコ殴り：あちこちに小さな打撃が連続
    130: [
      'impact',
      [0, 1, 2, 3, 4].map((f) => (g, r) => {
        const spots = [
          [10, 10],
          [22, 13],
          [13, 22],
          [21, 23],
          [16, 15],
        ]
        spots.slice(0, Math.min(5, f + 1)).forEach(([x, y], i) => {
          const age = f - i
          if (age === 0) {
            disc(g, x, y, 3)
            rays(g, x, y, 6, 2, 6, 1)
          } else if (age === 1) ring(g, x, y, 4, 1.4, 6)
          else if (age < 3) spark(g, x, y, true)
        })
        if (f === 4) rays(g, 16, 15, 8, 4, 12, 2)
      }),
    ],
    // 氷の息：冷気のもや → 氷の結晶が並ぶ
    131: [
      'ice',
      [
        (g, r) => {
          for (let i = 0; i < 5; i++) disc(g, 30 - i * 3, 16 + Math.sin(i) * 2, 1.5 + i * 0.3)
        },
        (g, r) => {
          for (let i = 0; i < 8; i++) disc(g, 30 - i * 3, 16 + Math.sin(i) * 3, 1.6 + i * 0.35)
        },
        (g, r) => {
          crystal(g, 16, 16, 9, 4)
          crystal(g, 9, 19, 6, 3)
          crystal(g, 23, 20, 6, 3)
          boxSparks(g, r, 4, 4, 28, 4, 28)
        },
        (g, r) => {
          crystal(g, 16, 15, 11, 5)
          crystal(g, 8, 19, 7, 3.5)
          crystal(g, 24, 19, 7, 3.5)
          boxSparks(g, r, 5, 3, 29, 3, 29)
        },
        (g, r) => {
          crystal(g, 16, 15, 6, 3)
          sparks(g, r, 8, 7, 15)
        },
      ],
    ],
    // シャットダウン：電源マークが光る → 黒い帯で閉じる
    133: [
      'mech',
      [
        (g) => {
          ring(g, 16, 16, 7, 2.2)
          for (let y = 6; y <= 9; y++) (del(g, 16, y), del(g, 15, y), del(g, 17, y))
        },
        (g) => {
          ring(g, 16, 16, 8, 2.6)
          for (let y = 5; y <= 10; y++) for (let x = 14; x <= 18; x++) del(g, x, y)
          rect(g, 15, 4, 17, 15, 3)
        },
        (g) => {
          rect(g, 0, 4, 31, 9, 1)
          rect(g, 0, 23, 31, 28, 1)
          rect(g, 15, 10, 17, 22, 3)
          ring(g, 16, 17, 5, 1.6)
        },
        (g) => {
          rect(g, 0, 10, 31, 14, 1)
          rect(g, 0, 18, 31, 22, 1)
          rect(g, 2, 15, 29, 17, 3)
        },
        (g, r) => {
          rect(g, 6, 15, 25, 16, 2)
          sparks(g, r, 6, 9, 15)
        },
      ],
    ],
    // カリトル：大きな鎌の弧が横に払う
    134: [
      'reaper',
      [
        (g) => {
          line(g, 26, 2, 26, 12, 1.6)
          arc(g, 18, 12, 8, 180, 270, 3)
        },
        (g) => arc(g, 16, 8, 14, 20, 120, 5),
        (g) => arc(g, 16, 8, 14, 20, 160, 6),
        (g, r) => {
          arc(g, 16, 8, 14, 60, 160, 3)
          boxSparks(g, r, 5, 2, 20, 18, 28)
        },
        (g, r) => boxSparks(g, r, 7, 2, 30, 14, 30),
      ],
    ],
    // 踏みつけ：大きな足が降りる → 地割れ
    135: [
      'earth',
      [
        (g) => {
          ell(g, 16, 4, 9, 5, 0)
          for (const dx of [-7, -2, 3, 8]) disc(g, 16 + dx, -1, 2)
        },
        (g) => {
          ell(g, 16, 14, 10, 6, 0)
          for (const dx of [-8, -3, 3, 8]) disc(g, 16 + dx, 8, 2.3)
        },
        (g) => {
          ell(g, 16, 24, 11, 5, 0)
          for (const dx of [-8, -3, 3, 8]) disc(g, 16 + dx, 18, 2.3)
          line(g, 2, 30, 30, 30, 2)
        },
        (g, r) => {
          line(g, 16, 29, 6, 26, 1.8)
          line(g, 16, 29, 27, 25, 1.8)
          line(g, 16, 29, 16, 22, 1.6)
          boxSparks(g, r, 6, 2, 30, 18, 28)
        },
        (g, r) => {
          line(g, 16, 29, 7, 27, 1)
          line(g, 16, 29, 26, 26, 1)
          boxSparks(g, r, 6, 2, 30, 12, 26)
        },
      ],
    ],
    // ゴールドラッシュ：金貨が降りそそぐ → 金の打撃
    136: [
      'gold',
      [0, 1, 2, 3, 4].map((f) => (g, r) => {
        const cs = [
          [8, 0],
          [20, 4],
          [14, 10],
          [25, 12],
          [5, 14],
        ]
        cs.forEach(([x, y], i) => {
          const yy = y + f * 6
          if (yy < 30 && i <= f + 1) coin(g, x, yy)
        })
        if (f >= 2) {
          disc(g, 16, 18, f === 2 ? 3 : 2)
          rays(g, 16, 18, 8, f === 2 ? 3 : 6, f === 2 ? 10 : 14, 2)
        }
      }),
    ],
    // 薙ぎ払い：太い腕の横払い（土ぼこり）
    137: [
      'earth',
      [
        (g) => arc(g, 16, 30, 22, 220, 250, 4),
        (g) => arc(g, 16, 30, 22, 220, 300, 6),
        (g) => arc(g, 16, 30, 22, 220, 330, 7),
        (g, r) => {
          arc(g, 16, 30, 22, 270, 330, 3)
          boxSparks(g, r, 6, 4, 30, 20, 30)
        },
        (g, r) => boxSparks(g, r, 7, 2, 30, 14, 30),
      ],
    ],
    // マグマティーチ：足元から溶岩の柱が噴き上がる
    201: [
      'magma',
      [
        (g) => {
          ell(g, 16, 28, 9, 2.5, 0)
        },
        (g) => {
          ell(g, 16, 28, 10, 3, 0)
          rect(g, 13, 18, 19, 27, 2)
          disc(g, 16, 18, 3)
        },
        (g, r) => {
          rect(g, 12, 6, 20, 28, 2)
          rect(g, 14, 6, 18, 28, 3)
          disc(g, 16, 6, 4)
          boxSparks(g, r, 4, 6, 26, 2, 12)
        },
        (g, r) => {
          rect(g, 13, 12, 19, 28, 2)
          disc(g, 10, 6, 2.5)
          disc(g, 23, 4, 2)
          disc(g, 18, 2, 1.6)
          ell(g, 16, 28, 11, 3, 0)
        },
        (g, r) => {
          ell(g, 16, 28, 9, 2, 0)
          boxSparks(g, r, 6, 6, 26, 4, 24)
        },
      ],
    ],
    // アイスダンス：氷の刃がくるくる舞う
    202: [
      'ice',
      [0, 1, 2, 3, 4].map((f) => (g, r) => {
        if (f === 4) {
          sparks(g, r, 8, 8, 15)
          return
        }
        for (let i = 0; i < 3; i++) {
          const a = f * 1.3 + i * 2.09,
            rr = 5 + f * 1.5
          const x = 16 + Math.cos(a) * rr,
            y = 16 + Math.sin(a) * rr
          line(
            g,
            x - Math.cos(a + 1.5) * 5,
            y - Math.sin(a + 1.5) * 5,
            x + Math.cos(a + 1.5) * 5,
            y + Math.sin(a + 1.5) * 5,
            2.6,
          )
        }
        if (f >= 2) disc(g, 16, 16, 2)
      }),
    ],
    // 吸血：きばが噛みつく → 赤いしずくが吸われる
    305: [
      'blood',
      [
        (g) => {
          for (const dx of [-5, 5])
            poly(
              g,
              [
                [-2, 0],
                [2, 0],
                [0, 6],
              ],
              16 + dx,
              6,
              1,
              3,
            )
          rect(g, 8, 3, 24, 5, 1)
        },
        (g) => {
          for (const dx of [-5, 5])
            poly(
              g,
              [
                [-2, 0],
                [2, 0],
                [0, 7],
              ],
              16 + dx,
              10,
              1,
              3,
            )
          rect(g, 8, 7, 24, 9, 1)
          for (const dx of [-5, 5])
            poly(
              g,
              [
                [-2, 0],
                [2, 0],
                [0, -6],
              ],
              16 + dx,
              25,
              1,
              3,
            )
          rect(g, 8, 25, 24, 27, 1)
        },
        (g) => {
          rect(g, 8, 14, 24, 18, 1)
          drop(g, 11, 22, 2)
          drop(g, 21, 24, 2)
        },
        (g) => {
          drop(g, 10, 14, 2)
          drop(g, 22, 12, 2.2)
          drop(g, 16, 8, 1.6)
        },
        (g, r) => {
          drop(g, 16, 3, 1.5)
          sparks(g, r, 4, 8, 13)
        },
      ],
    ],
    // ダイチキョウセイ：地面から岩のトゲが突き出す
    306: [
      'earth',
      [
        (g) => line(g, 2, 29, 30, 29, 2),
        (g) => {
          spike(g, 16, 30, 8, 3)
          spike(g, 8, 30, 5, 2.5)
        },
        (g) => {
          spike(g, 16, 30, 20, 4.5)
          spike(g, 8, 30, 12, 3)
          spike(g, 24, 30, 14, 3.5)
        },
        (g, r) => {
          spike(g, 16, 30, 16, 4)
          spike(g, 8, 30, 9, 3)
          spike(g, 24, 30, 10, 3)
          boxSparks(g, r, 5, 4, 28, 4, 14)
        },
        (g, r) => boxSparks(g, r, 7, 2, 30, 8, 28),
      ],
    ],
    // みなぎる：足元から気が燃え上がる
    307: [
      'aura',
      [0, 1, 2, 3, 4].map((f) => (g, r) => {
        const h = [4, 10, 18, 22, 12][f]
        for (const [x, s] of [
          [9, 0.7],
          [16, 1],
          [23, 0.7],
        ])
          if (h * s > 2) flameUp(g, x, 29 - h * s * 0.3, Math.max(1.5, h * s * 0.22))
        if (f >= 2) boxSparks(g, r, 4, 6, 26, 2, 14)
      }),
    ],
    // サンパワー：頭上の太陽から光が降りる
    308: [
      'sun',
      [
        (g) => disc(g, 16, 5, 3),
        (g) => {
          disc(g, 16, 6, 4.5)
          rays(g, 16, 6, 8, 6, 9, 1)
        },
        (g) => {
          disc(g, 16, 6, 5)
          rays(g, 16, 6, 8, 6, 11, 2)
          for (const x of [10, 16, 22]) line(g, x, 12, x, 28, 2)
        },
        (g, r) => {
          disc(g, 16, 6, 4)
          for (const x of [8, 16, 24]) line(g, x, 10, x, 30, 2.4)
          boxSparks(g, r, 5, 4, 28, 14, 30)
        },
        (g, r) => boxSparks(g, r, 7, 4, 28, 8, 30),
      ],
    ],
    // ヘブン：天から光の柱 → 小さな翼で浮き上がる
    309: [
      'holy',
      [
        (g) => rect(g, 15, 0, 17, 10, 2),
        (g) => {
          rect(g, 12, 0, 20, 30, 1)
          rect(g, 14, 0, 18, 30, 2)
          rect(g, 15, 0, 17, 30, 3)
        },
        (g, r) => {
          rect(g, 11, 0, 21, 30, 2)
          rect(g, 14, 0, 18, 30, 3)
          for (const s of [-1, 1])
            for (let i = 0; i < 3; i++) line(g, 16 + s * 3, 16 + i * 2, 16 + s * (13 - i * 2), 9 + i * 3, 2.2)
        },
        (g, r) => {
          for (const s of [-1, 1])
            for (let i = 0; i < 3; i++) line(g, 16 + s * 3, 14 + i * 2, 16 + s * (14 - i * 2), 6 + i * 3, 2.4)
          ell(g, 16, 5, 5, 1.6, 0, [1, 3, 1])
          boxSparks(g, r, 5, 4, 28, 18, 30)
        },
        (g, r) => {
          ell(g, 16, 4, 5, 1.6, 0, [1, 3, 1])
          boxSparks(g, r, 8, 3, 29, 2, 30)
        },
      ],
    ],
    // イカ墨：墨のかたまりが飛んで飛び散る
    403: [
      'ink',
      [
        (g) => disc(g, 28, 10, 3),
        (g) => {
          disc(g, 18, 14, 4)
          disc(g, 25, 11, 2)
        },
        (g, r) => {
          disc(g, 15, 16, 7)
          for (let i = 0; i < 7; i++) {
            const a = i * 0.9
            disc(g, 15 + Math.cos(a) * 10, 16 + Math.sin(a) * 9, 2 + (i % 2))
          }
        },
        (g, r) => {
          disc(g, 15, 16, 6)
          for (let i = 0; i < 7; i++) {
            const a = i * 0.9
            disc(g, 15 + Math.cos(a) * 10, 18 + Math.sin(a) * 9, 1.8 + (i % 2))
            line(g, 15 + Math.cos(a) * 10, 19 + Math.sin(a) * 9, 15 + Math.cos(a) * 10, 23 + Math.sin(a) * 9, 1.4)
          }
        },
        (g) => {
          for (let i = 0; i < 5; i++) {
            const x = 6 + i * 5
            drop(g, x, 20 + (i % 2) * 5, 1.6)
          }
        },
      ],
    ],
    // あくび：頭の上で Z が 3 つ浮かぶ
    505: [
      'sleep',
      [
        (g) => Z(g, 8, 22, 0.8),
        (g) => {
          Z(g, 8, 18, 1)
          Z(g, 16, 22, 0.7)
        },
        (g) => {
          Z(g, 6, 13, 1.1)
          Z(g, 16, 17, 0.9)
          Z(g, 23, 22, 0.6)
        },
        (g) => {
          Z(g, 6, 7, 1.2)
          Z(g, 16, 12, 1)
          Z(g, 23, 17, 0.7)
        },
        (g) => {
          Z(g, 7, 3, 1.2)
          Z(g, 17, 8, 1)
          Z(g, 24, 13, 0.7)
        },
      ],
    ],
    // 毒針：細い針が刺さる → 毒のしずく
    506: [
      'poison',
      [
        (g) => line(g, 30, 4, 22, 12, 1.8),
        (g) => {
          line(g, 26, 6, 14, 18, 2)
          spark(g, 13, 19, true)
        },
        (g) => {
          line(g, 22, 10, 15, 17, 1.6)
          ring(g, 15, 18, 4, 1.4, 6)
        },
        (g) => {
          drop(g, 12, 22, 2.4)
          drop(g, 19, 25, 2)
          bubble(g, 15, 14, 2)
        },
        (g) => {
          bubble(g, 11, 12, 2.5)
          bubble(g, 20, 8, 2)
          drop(g, 16, 27, 1.6)
        },
      ],
    ],
    // 氷胞子：冷たい胞子が舞い落ちて眠らせる
    507: [
      'spore',
      [0, 1, 2, 3, 4].map((f) => (g, r) => {
        const sp = [
          [6, 2],
          [14, -2],
          [22, 3],
          [27, -4],
          [10, -8],
          [19, -10],
        ]
        sp.forEach(([x, y], i) => {
          const yy = y + f * 6 + (i % 2) * 2
          if (yy > 0 && yy < 31) {
            disc(g, x + Math.sin(f + i) * 2, yy, 1.8)
            set(g, x + Math.sin(f + i) * 2, yy, 3)
          }
        })
        if (f >= 3) Z(g, 18, 4 - (f - 3) * 2, 0.8)
      }),
    ],
    // でんじショック：電気の輪が体を締めつける
    508: [
      'zap',
      [
        (g) => ring(g, 16, 16, 13, 1.4, 10),
        (g) => {
          ring(g, 16, 16, 10, 1.8, 8, 0.4)
          bolt(g, () => 0.3, 16, 4, 14)
        },
        (g, r) => {
          ring(g, 16, 16, 7, 2.2, 6)
          rays(g, 16, 16, 6, 8, 14, 1, 15)
          disc(g, 16, 16, 2)
        },
        (g, r) => {
          ring(g, 16, 16, 9, 1.6, 8, 1.1)
          sparks(g, r, 6, 6, 12)
        },
        (g, r) => sparks(g, r, 6, 9, 15),
      ],
    ],
    // オープンザドア：黒い扉が開いて吸い込む
    509: [
      'dark',
      [
        (g) => {
          rect(g, 9, 4, 23, 28, 2)
          rect(g, 10, 5, 22, 27, 1)
          set(g, 20, 17, 3)
        },
        (g) => {
          rect(g, 9, 4, 23, 28, 2)
          rect(g, 10, 5, 22, 27, 1)
          voidFill(g, 13, 5, 18, 27)
          rect(g, 19, 5, 22, 27, 1)
        },
        (g) => {
          rect(g, 9, 4, 23, 28, 2)
          voidFill(g, 10, 5, 22, 27)
          ring(g, 16, 16, 4, 1.4, 4)
        },
        (g, r) => {
          rect(g, 9, 4, 23, 28, 2)
          voidFill(g, 10, 5, 22, 27)
          ring(g, 16, 16, 9, 1.2, 6, 0.5)
          sparks(g, r, 5, 2, 6)
        },
        (g) => {
          rect(g, 9, 4, 23, 28, 1)
          rect(g, 10, 5, 22, 27, 1)
          set(g, 12, 17, 3)
        },
      ],
    ],
    // ヤク：紫の呪いの炎が燃え上がる
    510: [
      'curse',
      [
        (g, r) => flames(g, r, 5),
        (g, r) => {
          flames(g, r, 11)
          ring(g, 16, 22, 3, 1.2)
        },
        (g, r) => {
          flames(g, r, 18)
          skull(g, 16, 14, 0.6)
        },
        (g, r) => {
          flames(g, r, 12)
          boxSparks(g, r, 6, 8, 24, 2, 14)
        },
        (g, r) => {
          flames(g, r, 4)
          boxSparks(g, r, 5, 8, 24, 2, 20)
        },
      ],
    ],
    // イカル：呪いの紋が閉じる → 黒い十字
    511: [
      'dark',
      [
        (g) => ring(g, 16, 16, 13, 1.6, 8),
        (g) => {
          ring(g, 16, 16, 11, 2, 8, 0.6)
          hex(g, 16, 16, 6, 1.4, 6)
        },
        (g) => {
          ring(g, 16, 16, 8, 2.2)
          hex(g, 16, 16, 5, 1.4)
          star(g, 16, 16, 4)
        },
        (g, r) => {
          line(g, 16, 2, 16, 30, 3.5)
          line(g, 6, 12, 26, 12, 3.5)
          sparks(g, r, 4, 9, 14)
        },
        (g, r) => {
          line(g, 16, 4, 16, 28, 1.6)
          sparks(g, r, 7, 9, 15)
        },
      ],
    ],
    // バリバリ：上から稲妻がいくつも落ちる
    512: [
      'zap',
      [
        (g, r) => bolt(g, r, 8, 0, 14),
        (g, r) => {
          bolt(g, r, 10, 0, 30)
          bolt(g, r, 23, 0, 16)
        },
        (g, r) => {
          bolt(g, r, 22, 0, 30)
          bolt(g, r, 14, 0, 24)
          disc(g, 12, 28, 2.5)
        },
        (g, r) => {
          rays(g, 16, 26, 7, 2, 10, 2, 200)
          bolt(g, r, 6, 2, 20)
          sparks(g, r, 4, 8, 13)
        },
        (g, r) => sparks(g, r, 7, 8, 15, 16, 22),
      ],
    ],
    // バグ：画像がずれる四角いノイズが広がる
    601: [
      'glitch',
      [0, 1, 2, 3, 4, 5].map((f) => (g, r) => {
        const n = [3, 6, 10, 14, 9, 4][f]
        for (let i = 0; i < n; i++) {
          const w = 2 + Math.floor(r() * 7),
            h = 1 + Math.floor(r() * 3),
            x = Math.floor(r() * (30 - w)),
            y = Math.floor(r() * 30)
          rect(g, x, y, x + w, y + h, 1 + Math.floor(r() * 3))
        }
        if (f === 3) rect(g, 0, 14, 31, 16, 3)
      }),
    ],
    // 冥王のちょうはつ：頭上にドクロと闇の光条 ＋ 体の前に闇の盾
    603: [
      'nether',
      [0, 1, 2, 3, 4, 5].map((f) => (g) => {
        if (f === 0) {
          rays(g, 16, 16, 8, 10, 13, 2, 22.5)
          return
        }
        skull(g, 16, 15, 1.25)
        if (f < 4) rays(g, 16, 16, 8, 11 + f, 15, 2, 22.5)
      }),
    ],
    '603s': [
      'nether',
      [0, 1, 2, 3, 4, 5].map((f) => (g) => {
        shieldAt(g, 16, 16, f === 0 ? 0.6 : 1)
        skull(g, 16, 14, 0.45 * (f === 0 ? 0.6 : 1))
      }),
    ],
    // 冥府の息吹：青緑のもやが立ちこめ、＋印がのぼる
    604: [
      'nether',
      [0, 1, 2, 3, 4, 5].map((f) => (g, r) => {
        for (let i = 0; i < 4; i++) {
          const x = 6 + i * 7,
            y = 28 - f * 2 - (i % 2) * 3
          if (f < 5) ell(g, x, y, 5, 2.6, 0)
        }
        if (f >= 2) plus(g, 16, 22 - (f - 2) * 5, f === 5 ? 3 : 5)
        if (f >= 3) boxSparks(g, r, 4, 4, 28, 2, 16)
      }),
    ],
    // よみがえり：青い魂の火が体に戻る
    605: [
      'soul',
      [
        (g) => flameUp(g, 16, 6, 2),
        (g) => flameUp(g, 16, 12, 3),
        (g) => {
          flameUp(g, 16, 18, 3.6)
          ring(g, 16, 20, 7, 1.2, 8)
        },
        (g, r) => {
          ring(g, 16, 20, 10, 1.6, 10)
          disc(g, 16, 20, 4)
          boxSparks(g, r, 4, 4, 28, 4, 28)
        },
        (g, r) => {
          rays(g, 16, 20, 8, 4, 12, 1)
          boxSparks(g, r, 6, 4, 28, 2, 28)
        },
        (g, r) => boxSparks(g, r, 6, 4, 28, 0, 20),
      ],
    ],
    // ほしよみのまい：星がめぐって上向きの矢じるし
    606: [
      'starry',
      [0, 1, 2, 3, 4, 5].map((f) => (g, r) => {
        for (let i = 0; i < 3; i++) {
          const a = f * 0.9 + i * 2.09
          star(g, 16 + Math.cos(a) * 10, 16 + Math.sin(a) * 6, f === 5 ? 2 : 3.2)
        }
        if (f >= 2 && f <= 4) {
          chevron(g, 16, 16 - (f - 2) * 4, 1.1)
          chevron(g, 16, 23 - (f - 2) * 4, 0.9)
        }
      }),
    ],
    // 宣告：黒い鐘のような輪 → ドクロが刻まれる
    607: [
      'dark',
      [0, 1, 2, 3, 4, 5].map((f) => (g, r) => {
        if (f < 3) {
          ring(g, 16, 16, 14 - f * 3, 1.6, 12, f * 0.3)
          ring(g, 16, 16, 10 - f * 2.5, 1, 8)
        } else if (f < 5) {
          skull(g, 16, 15, 1.2)
          if (f === 3) ring(g, 16, 16, 13, 1.2, 12)
        } else {
          skull(g, 16, 15, 1.2)
          sparks(g, r, 6, 12, 15)
        }
      }),
    ],
    // ダークスター：黒い星が一点に縮んで爆ぜる
    608: [
      'dark',
      [
        (g) => star(g, 16, 16, 14, -90),
        (g) => {
          star(g, 16, 16, 10, -60)
          ring(g, 16, 16, 13, 1.2, 10)
        },
        (g) => {
          star(g, 16, 16, 6, -30)
          ring(g, 16, 16, 9, 1.4, 8)
        },
        (g) => disc(g, 16, 16, 3),
        (g, r) => {
          rays(g, 16, 16, 10, 3, 15, 2)
          disc(g, 16, 16, 4)
          ring(g, 16, 16, 9, 2)
        },
        (g, r) => {
          ring(g, 16, 16, 13, 1.6, 12)
          sparks(g, r, 8, 8, 15)
        },
      ],
    ],
    // 王の審判：王冠の上から剣が振り下ろされる
    612: [
      'royal',
      [
        (g) => crown(g, 16, 6, 0.8),
        (g) => {
          crown(g, 16, 6, 0.8)
          sword(g, 16, 11, 16)
        },
        (g) => {
          crown(g, 16, 5, 0.8)
          sword(g, 16, 13, 27)
        },
        (g, r) => {
          line(g, 4, 26, 28, 26, 2)
          rays(g, 16, 26, 7, 3, 12, 2, 190)
          disc(g, 16, 26, 3)
        },
        (g, r) => {
          crown(g, 16, 12, 0.7)
          sparks(g, r, 6, 10, 15)
        },
        (g, r) => sparks(g, r, 6, 10, 15),
      ],
    ],
    // ゴッドクライ：金の「！」と咆哮の波 ＋ 体の前に英雄の盾
    616: [
      'hero',
      [0, 1, 2, 3, 4, 5].map((f) => (g) => {
        bang(g)
        if (f < 4) {
          ring(g, 16, 14, 9 + f * 1.5, 1.4, 6, 0.26)
        }
        if (f >= 1 && f < 5) rays(g, 16, 14, 8, 12, 15, 1, 22.5)
      }),
    ],
    '616s': [
      'hero',
      [0, 1, 2, 3, 4, 5].map((f) => (g) => {
        shieldAt(g, 16, 16, f === 0 ? 0.6 : 1)
        if (f) {
          crown(g, 16, 10, 0.4)
        }
      }),
    ],
    // キングシールド：王冠のついた大きな六角の盾が包む
    617: [
      'hero',
      [
        (g) => hex(g, 16, 18, 6, 1.5, 6),
        (g) => {
          hex(g, 16, 18, 11, 2.5)
          crown(g, 16, 5, 0.5)
        },
        (g) => {
          hex(g, 16, 18, 13, 3)
          hex(g, 16, 18, 8, 1)
          crown(g, 16, 3, 0.6)
        },
        (g, r) => {
          hex(g, 16, 18, 13, 1.6)
          crown(g, 16, 3, 0.6)
          boxSparks(g, r, 5, 9, 23, 11, 25)
        },
        (g, r) => {
          hex(g, 16, 18, 13, 1.2, 9)
          boxSparks(g, r, 4, 7, 25, 9, 27)
        },
        (g, r) => boxSparks(g, r, 5, 5, 27, 5, 27),
      ],
    ],
    // ヒーロースマッシュ：盾ごと叩きつける → 十字の閃光
    618: [
      'hero',
      [
        (g) => shieldAt(g, 26, 16, 0.5),
        (g) => {
          shieldAt(g, 20, 16, 0.8)
          line(g, 31, 16, 26, 16, 2)
        },
        (g) => {
          shieldAt(g, 16, 16, 1)
          ring(g, 16, 16, 13, 2, 10)
        },
        (g) => {
          plus(g, 16, 16, 13)
          disc(g, 16, 16, 3)
        },
        (g, r) => {
          plus(g, 16, 16, 8)
          ring(g, 16, 16, 13, 1.4, 12)
          sparks(g, r, 5, 10, 14)
        },
        (g, r) => sparks(g, r, 8, 10, 15),
      ],
    ],
  }
  const out = {}
  Object.keys(defs).forEach((id) => {
    const [pk, fns] = defs[id],
      pal = P[pk]
    out[id] = fns.map((fn, fi) => {
      const g = G()
      fn(g, rng(Number(id) * 31 + fi * 7))
      const all = new Map(g)
      g.forEach((c, k) => {
        const [x, y] = k.split(',').map(Number)
        ;[
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].forEach(([dx, dy]) => {
          const nx = x + dx,
            ny = y + dy
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) return
          const nk = nx + ',' + ny
          if (!all.has(nk)) all.set(nk, 0)
        })
      })
      return { pal, pixels: all }
    })
  })
  return out
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
const encodePng = (width, height, rgba) => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync(outDir, { recursive: true })
const sheets = buildFrames()
for (const [id, frames] of Object.entries(sheets)) {
  const width = FRAME * frames.length
  const rgba = Buffer.alloc(width * FRAME * 4)
  frames.forEach(({ pal, pixels }, fi) => {
    pixels.forEach((c, key) => {
      const [x, y] = key.split(',').map(Number)
      const hex = pal[c]
      const o = (y * width + fi * FRAME + x) * 4
      rgba[o] = parseInt(hex.slice(1, 3), 16)
      rgba[o + 1] = parseInt(hex.slice(3, 5), 16)
      rgba[o + 2] = parseInt(hex.slice(5, 7), 16)
      rgba[o + 3] = 255
    })
  })
  const file = join(outDir, `${id.replace('s', '-shield')}.png`)
  writeFileSync(file, encodePng(width, FRAME, rgba))
  console.log(file)
}

// ---- 2〜4次職 ----
// 値：0 = 縁、1〜3 = 主の色、5〜7 = 差し色、9〜11 = 3 つ目の色（higherJobs.mjs の PAL）
const renderHigher = (fn, palKey, frameCount, seed) => {
  const [main, accent, third] = PAL[palKey]
  const extra = third ?? accent
  const pal = [
    main[0],
    main[1],
    main[2],
    main[3],
    null,
    accent[0],
    accent[1],
    accent[2],
    null,
    extra[0],
    extra[1],
    extra[2],
  ]
  return Array.from({ length: frameCount }, (_, frameIndex) => {
    const g = new Map()
    fn(g, frameIndex / (frameCount - 1), higherRng(seed * 31 + frameIndex * 7), frameIndex)
    const all = new Map(g)
    g.forEach((c, key) => {
      if (c === 0) return
      const [x, y] = key.split(',').map(Number)
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx,
          ny = y + dy
        if (nx < 0 || ny < 0 || nx >= HIGHER_N || ny >= HIGHER_N) continue
        if (!all.has(nx + ',' + ny)) all.set(nx + ',' + ny, 0)
      }
    })
    const pixels = new Map()
    all.forEach((c, key) => pixels.set(key, pal[c] ?? pal[0]))
    return pixels
  })
}

const writeSheet = (name, frames) => {
  const width = FRAME * frames.length
  const rgba = Buffer.alloc(width * FRAME * 4)
  frames.forEach((pixels, fi) => {
    pixels.forEach((hex, key) => {
      const [x, y] = key.split(',').map(Number)
      const o = (y * width + fi * FRAME + x) * 4
      rgba[o] = parseInt(hex.slice(1, 3), 16)
      rgba[o + 1] = parseInt(hex.slice(3, 5), 16)
      rgba[o + 2] = parseInt(hex.slice(5, 7), 16)
      rgba[o + 3] = 255
    })
  })
  const file = join(outDir, name)
  writeFileSync(file, encodePng(width, FRAME, rgba))
  console.log(file)
}

for (const move of MOVES) {
  const frameCount = FRAMES_BY_TIER[move.tier]
  writeSheet(`${move.id}.png`, renderHigher(move.fn, move.pal, frameCount, move.id))
  if (move.second) {
    writeSheet(`${move.id}-2.png`, renderHigher(move.second.fn, move.second.pal, frameCount, move.id + 999))
  }
  // 4 次職の攻撃・回復などは、技の前に使用者の足元に「ため」を出す（自分にかける技は出さない）
  if (move.theme != null && move.range !== '自分') {
    writeSheet(`${move.id}-charge.png`, renderHigher(CHARGE[move.theme], move.theme, frameCount, move.id + 999))
  }
}
