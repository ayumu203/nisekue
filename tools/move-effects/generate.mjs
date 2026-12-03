// 技エフェクトのスプライトシート（PNG）を作るスクリプト。
// 1 技 = 32×32 ドット × コマ数を横に並べた画像を client/public/image/move-effect/ に書き出す。
// 見習い・1次職（5 コマ）はこのファイル、2〜4次職（6〜8 コマ）は higherJobs.mjs で描く。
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
const FRAMES = 5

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
  const width = FRAME * FRAMES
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
