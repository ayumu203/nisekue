// 32×32 ドットの描画部品（generate.mjs の部品を土台に、2〜4次職向けに追加）
// 値：0 = 縁、1〜3 = 主の色（暗・明・芯）、5〜7 = 差し色（暗・明・芯）
export const N = 32
export const rng = (seed) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pri = (c) => (c & 3) + (c >= 4 ? 0.1 : 0)
export const set = (g, x, y, c) => {
  x = Math.round(x)
  y = Math.round(y)
  if (x < 0 || y < 0 || x >= N || y >= N) return
  const k = x + ',' + y
  const cur = g.get(k)
  if (cur == null || pri(cur) <= pri(c)) g.set(k, c)
}
const A = (c, acc) => (acc === 2 ? c + 8 : acc ? c + 4 : c)
export const each = (fn) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) fn(x, y)
}
export const disc = (g, cx, cy, r, acc) =>
  each((x, y) => {
    const d = Math.hypot(x - cx, y - cy)
    if (d <= r) set(g, x, y, A(d < r * 0.45 ? 3 : d < r * 0.8 ? 2 : 1, acc))
  })
export const ring = (g, cx, cy, r, w, segs, off, acc) =>
  each((x, y) => {
    const d = Math.hypot(x - cx, y - cy)
    const e = Math.abs(d - r)
    if (e > w / 2) return
    if (segs) {
      const a = (Math.atan2(y - cy, x - cx) + Math.PI + (off || 0)) / (Math.PI * 2)
      if (Math.floor(a * segs * 2) % 2) return
    }
    set(g, x, y, A(w >= 2.5 && e < 0.6 ? 3 : d < r ? 2 : 1, acc))
  })
export const hex = (g, cx, cy, r, w, segs, acc) =>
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
    set(g, x, y, A(w >= 2.5 && e < 0.6 ? 3 : q < r ? 2 : 1, acc))
  })
export const ray = (g, cx, cy, deg, r0, r1, w, acc) => {
  const a = (deg * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a)
  for (let t = r0; t <= r1; t += 0.4) {
    const f = (t - r0) / (r1 - r0 || 1)
    const col = f < 0.35 ? 3 : f < 0.7 ? 2 : 1
    set(g, cx + c * t, cy + s * t, A(col, acc))
    if (w > 1 && f < 0.6) set(g, cx + c * t - s, cy + s * t + c, A(Math.max(1, col - 1), acc))
  }
}
export const rays = (g, cx, cy, n, r0, r1, w, off, acc) => {
  for (let i = 0; i < n; i++) ray(g, cx, cy, (360 / n) * i + (off || 0), r0, r1, w, acc)
}
export const line = (g, x0, y0, x1, y1, wmax, tEnd, acc, flat) => {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1,
    nx = -(y1 - y0) / L,
    ny = (x1 - x0) / L
  const end = tEnd == null ? 1 : tEnd
  for (let t = 0; t <= end; t += 0.5 / L) {
    const w = flat ? wmax : Math.max(0.6, wmax * Math.sin(Math.PI * t))
    const px = x0 + (x1 - x0) * t,
      py = y0 + (y1 - y0) * t
    for (let o = -w / 2; o <= w / 2; o += 0.5)
      set(g, px + nx * o, py + ny * o, A(Math.abs(o) < w * 0.2 ? 3 : Math.abs(o) < w * 0.38 ? 2 : 1, acc))
  }
}
export const arc = (g, cx, cy, r, a0, a1, wmax, acc) =>
  each((x, y) => {
    let ang = ((Math.atan2(y - cy, x - cx) * 180) / Math.PI + 360) % 360
    if (a1 > 360 && ang < a0) ang += 360
    if (ang < a0 || ang > a1) return
    const t = (ang - a0) / (a1 - a0)
    const w = wmax * Math.sin(Math.PI * Math.min(1, t * 1.15))
    const d = Math.hypot(x - cx, y - cy) - r
    if (Math.abs(d) > w / 2) return
    set(g, x, y, A(d > w * 0.12 ? 3 : d > -w * 0.2 ? 2 : 1, acc))
  })
export const spark = (g, x, y, big, acc) => {
  set(g, x, y, A(3, acc))
  if (big) {
    set(g, x + 1, y, A(2, acc))
    set(g, x - 1, y, A(2, acc))
    set(g, x, y + 1, A(2, acc))
    set(g, x, y - 1, A(2, acc))
  }
}
export const sparks = (g, rand, n, r0, r1, cx, cy, acc) => {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2,
      r = r0 + rand() * (r1 - r0)
    spark(g, (cx ?? 16) + Math.cos(a) * r, (cy ?? 16) + Math.sin(a) * r, rand() < 0.5, acc)
  }
}
export const boxSparks = (g, rand, n, x0, x1, y0, y1, acc) => {
  for (let i = 0; i < n; i++) spark(g, x0 + rand() * (x1 - x0), y0 + rand() * (y1 - y0), rand() < 0.5, acc)
}
export const poly = (g, pts, cx, cy, s, c) => {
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
const SHIELD = [
  [-10, -12],
  [10, -12],
  [10, 0],
  [0, 13],
  [-10, 0],
]
// 盾（十字模様）。acc で十字を差し色にする
export const shield = (g, s, cx = 16, cy = 16, acc) => {
  poly(g, SHIELD, cx, cy, s, 1)
  poly(g, SHIELD, cx, cy - 1, s * 0.72, 2)
  for (let k = -6; k <= 6; k++)
    for (let o = 0; o <= 1; o++) {
      set(g, cx - 0.5 + o, cy - 2 + k * s, A(3, acc))
      set(g, cx + k * s, cy - 5 + o, A(3, acc))
    }
}
export const flames = (g, rand, h, x0 = 6, x1 = 26, base = N - 3, acc) => {
  const mid = (x0 + x1) / 2,
    half = (x1 - x0) / 2 + 2
  for (let x = x0; x <= x1; x++) {
    const env = 1 - Math.abs(x - mid) / half
    const sp = 0.55 + 0.45 * Math.abs(((x * 0.4) % 2) - 1)
    const hh = Math.max(1, h * env * sp * (0.8 + rand() * 0.4))
    for (let k = 0; k <= hh; k++) {
      const f = k / hh
      set(g, x, base - k, A(f < 0.4 ? 3 : f < 0.72 ? 2 : 1, acc))
    }
  }
}
// 「！」：幅 2・高さ 12 ドット。中心は (15.5, 14.5)
export const bang = (g, acc, dx = 0) => {
  for (let y = 9; y <= 16; y++)
    for (let x = 15; x <= 16; x++) set(g, x + dx, y, A(y === 16 ? 1 : x === 15 ? 3 : 2, acc))
  for (let y = 19; y <= 20; y++) for (let x = 15; x <= 16; x++) set(g, x + dx, y, A(x === 15 && y === 19 ? 3 : 2, acc))
}
export const plus = (g, cx, cy, L, acc) => {
  for (let k = -L; k <= L; k++)
    for (let o = -1; o <= 1; o++) {
      const c = o === 0 ? (Math.abs(k) < L * 0.5 ? 3 : 2) : Math.abs(k) < L * 0.6 ? 2 : 1
      set(g, cx + k, cy + o, A(c, acc))
      set(g, cx + o, cy + k, A(c, acc))
    }
}
export const bolt = (g, rand, x0, y0, y1, w = 2.6, acc) => {
  let x = x0,
    y = y0
  while (y < y1) {
    const nx = x + (rand() - 0.5) * 9,
      ny = y + 3 + rand() * 3
    line(g, x, y, nx, ny, w, null, acc)
    x = nx
    y = ny
  }
}
export const bubble = (g, cx, cy, r, acc) => {
  each((x, y) => {
    const d = Math.hypot(x - cx, y - cy)
    if (d <= r) set(g, x, y, A(d > r - 1.1 ? 2 : 1, acc))
  })
  set(g, cx - r * 0.4, cy - r * 0.4, A(3, acc))
  if (r > 3) set(g, cx - r * 0.4 + 1, cy - r * 0.4, A(3, acc))
}
// ---- ここから追加 ----
// 4 方向の光（キラッ）
export const star4 = (g, cx, cy, r, acc) => {
  for (let k = -r; k <= r; k++) {
    const c = Math.abs(k) <= r * 0.35 ? 3 : Math.abs(k) <= r * 0.7 ? 2 : 1
    set(g, cx + k, cy, A(c, acc))
    set(g, cx, cy + k, A(c, acc))
  }
  if (r >= 3) {
    set(g, cx + 1, cy + 1, A(2, acc))
    set(g, cx - 1, cy - 1, A(2, acc))
    set(g, cx + 1, cy - 1, A(2, acc))
    set(g, cx - 1, cy + 1, A(2, acc))
  }
}
// 5 角の星（塗り）
export const star5 = (g, cx, cy, r, acc) => {
  const pts = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr])
  }
  poly(g, pts, cx, cy, 1, A(2, acc))
  poly(g, pts, cx, cy, 0.5, A(3, acc))
}
// しずく
export const drop = (g, cx, cy, s, acc) => {
  for (let k = 0; k < s * 3; k++) {
    const w = k < s ? (k / s) * s * 0.7 : s * 0.9 * Math.sqrt(1 - ((k - s * 2) / s) ** 2 || 0)
    for (let o = -w; o <= w; o += 0.5) set(g, cx + o, cy - s * 2 + k, A(o < -w * 0.3 && k > s ? 3 : 2, acc))
  }
}
// 矢
export const arrow = (g, x0, y0, x1, y1, acc) => {
  line(g, x0, y0, x1, y1, 2, null, acc, true)
  const L = Math.hypot(x1 - x0, y1 - y0),
    ux = (x1 - x0) / L,
    uy = (y1 - y0) / L
  for (let k = 0; k <= 5; k++) {
    set(g, x1 - ux * k - uy * k * 0.8, y1 - uy * k + ux * k * 0.8, A(3, acc))
    set(g, x1 - ux * k + uy * k * 0.8, y1 - uy * k - ux * k * 0.8, A(3, acc))
  }
  set(g, x0 - uy * 2, y0 + ux * 2, A(2, acc))
  set(g, x0 + uy * 2, y0 - ux * 2, A(2, acc))
}
// 照準
export const crosshair = (g, cx, cy, r, acc) => {
  ring(g, cx, cy, r, 1.4, null, null, acc)
  for (let k = r - 3; k <= r + 3; k++) {
    set(g, cx + k, cy, A(3, acc))
    set(g, cx - k, cy, A(3, acc))
    set(g, cx, cy + k, A(3, acc))
    set(g, cx, cy - k, A(3, acc))
  }
  set(g, cx, cy, A(3, acc))
}
// もくもくの雲（煙・霧）
export const cloud = (g, cx, cy, r, acc) => {
  disc(g, cx, cy, r, acc)
  disc(g, cx - r * 0.8, cy + r * 0.3, r * 0.75, acc)
  disc(g, cx + r * 0.8, cy + r * 0.25, r * 0.7, acc)
}
// うず（風）
export const swirl = (g, cx, cy, r, phase, arms = 3, w = 2, acc) => {
  for (let a = 0; a < arms; a++)
    for (let t = 0; t <= 1; t += 0.02) {
      const ang = phase + (a * Math.PI * 2) / arms + t * Math.PI * 1.6
      const rr = r * t
      const c = t > 0.7 ? 3 : t > 0.35 ? 2 : 1
      set(g, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.55, A(c, acc))
      if (w > 1) set(g, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.55 + 1, A(Math.max(1, c - 1), acc))
    }
}
// 竜巻
export const tornado = (g, rand, t, acc) => {
  for (let y = 4; y <= 29; y++) {
    const f = (29 - y) / 25
    const w = 2 + f * 9
    const sh = Math.sin(y * 0.5 + t * 9) * 2
    const ph = y * 0.9 + t * 14
    for (let k = 0; k < 3; k++) {
      const x = 16 + sh + Math.cos(ph + k * 2.1) * w
      set(g, x, y, A(Math.sin(ph + k * 2.1) > 0 ? 3 : 2, acc))
      set(g, x + 1, y, A(1, acc))
    }
  }
}
// 目（心眼）
export const eye = (g, cx, cy, s, open, acc) => {
  for (let x = -s; x <= s; x++) {
    const h = Math.round(open * s * 0.55 * Math.sqrt(1 - (x / s) ** 2))
    set(g, cx + x, cy - h, A(2, acc))
    set(g, cx + x, cy + h, A(2, acc))
  }
  if (open > 0.5) {
    disc(g, cx, cy, s * 0.35 * open, true)
    set(g, cx - 1, cy - 1, 3)
  }
}
// 体のまわりから立ちのぼる気（オーラ）：下が太く上が細い炎の舌。t：0〜1
export const aura = (g, rand, t, h, acc, cols = [6, 11, 16, 21, 26]) => {
  cols.forEach((x, i) => {
    const ph = (t * 1.6 + i * 0.37) % 1
    const len = Math.max(5, h * 1.6 * (0.75 + 0.25 * Math.sin(i * 1.7)))
    const base = 30 - ph * 10
    const sway = Math.sin(t * 6 + i) * 1.2
    for (let k = 0; k < len; k++) {
      const f = k / len
      const w = (1 - f) * 1.6 + 0.4
      const cx = x + sway * f
      for (let o = -w; o <= w; o += 0.5)
        set(g, cx + o, base - k, A(Math.abs(o) < w * 0.35 && f < 0.6 ? 3 : f < 0.7 ? 2 : 1, acc))
    }
  })
}
// 骸骨（小）
export const skull = (g, cx, cy, s, acc) => {
  disc(g, cx, cy, 5 * s, acc)
  for (let x = -3; x <= 3; x++) set(g, cx + x * s, cy + 5 * s, A(2, acc))
  set(g, cx - 2 * s, cy, 0)
  set(g, cx - 2 * s + 1, cy, 0)
  set(g, cx + 2 * s, cy, 0)
  set(g, cx + 2 * s - 1, cy, 0)
  set(g, cx - 2 * s, cy + 1, 0)
  set(g, cx + 2 * s, cy + 1, 0)
  set(g, cx, cy + 3 * s, 0)
}
// 幽霊（死霊）
export const ghost = (g, cx, cy, s, t, acc) => {
  disc(g, cx, cy, 5 * s, acc)
  for (let y = 0; y <= 7 * s; y++) {
    const w = 5 * s * (1 - y / (8 * s))
    for (let x = -w; x <= w; x += 0.5)
      set(g, cx + x + Math.sin(y * 0.8 + t * 8) * 1.2, cy + y, A(y > 4 * s ? 1 : 2, acc))
  }
  set(g, cx - 2, cy - 1, 0)
  set(g, cx + 2, cy - 1, 0)
  set(g, cx - 2, cy, 0)
  set(g, cx + 2, cy, 0)
}
// トラバサミ（横から見た形）。open：1 で開、0 で閉
export const trap = (g, cx, cy, w, open, acc) => {
  for (let x = -w - 2; x <= w + 2; x++) set(g, cx + x, cy + 2, A(1, acc))
  const lift = open * w * 0.9
  for (let x = -w; x <= w; x++) {
    const f = x / w
    const yl = cy + Math.round(Math.sqrt(1 - f * f) * 1.5)
    const yu =
      cy -
      1 -
      Math.round(lift * (1 - Math.abs(f) * 0.3)) -
      Math.round(Math.sqrt(1 - f * f) * 1.5 * (open > 0.5 ? -1 : 1))
    set(g, cx + x, yl, A(2, acc))
    set(g, cx + x, yu, A(2, acc))
    if ((x + w) % 3 === 1) {
      set(g, cx + x, yl - 1, A(3, acc))
      set(g, cx + x, yu + 1, A(3, acc))
    }
  }
  set(g, cx - w - 1, cy, A(3, acc))
  set(g, cx + w + 1, cy, A(3, acc))
}
// 音符
export const note = (g, cx, cy, acc) => {
  disc(g, cx, cy, 2.2, acc)
  for (let k = 0; k <= 7; k++) set(g, cx + 2, cy - k, A(3, acc))
  set(g, cx + 3, cy - 7, A(3, acc))
  set(g, cx + 4, cy - 6, A(2, acc))
  set(g, cx + 4, cy - 5, A(2, acc))
}
// 鎖の輪
export const chain = (g, x0, y0, x1, y1, acc) => {
  const L = Math.hypot(x1 - x0, y1 - y0)
  for (let d = 0; d < L; d += 4) {
    const f = d / L
    ring(g, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, 1.6, 1.2, null, null, acc)
  }
}
// 足元の楕円（地面の波紋・魔法陣）
export const ellipse = (g, cx, cy, rx, ry, w, segs, off, acc) =>
  each((x, y) => {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
    const e = Math.abs(d - 1) * Math.min(rx, ry * 2)
    if (e > w / 2) return
    if (segs) {
      const a = (Math.atan2((y - cy) / ry, (x - cx) / rx) + Math.PI + (off || 0)) / (Math.PI * 2)
      if (Math.floor(a * segs * 2) % 2) return
    }
    set(g, x, y, A(y > cy ? 3 : 2, acc))
  })
// ---- 4次職（禍々しい／神々しい）用 ----
// 天使の輪
export const halo = (g, cx, cy, rx, acc) => ellipse(g, cx, cy, rx, rx * 0.32, 1.6, null, null, acc)
// 光の柱（上から差す）
export const pillar = (g, cx, w, y1 = 31, acc) => {
  for (let x = -w; x <= w; x++)
    for (let y = 0; y <= y1; y++) {
      const ax = Math.abs(x)
      set(g, cx + x, y, A(ax <= w * 0.25 ? 3 : ax <= w * 0.6 ? 2 : 1, acc))
    }
}
// 細い光条をたくさん（後光）
export const radiance = (g, cx, cy, n, r0, r1, off, acc) => {
  for (let i = 0; i < n; i++) {
    const a = (((360 / n) * i + (off || 0)) * Math.PI) / 180
    const long = i % 2 === 0
    for (let t = r0; t <= (long ? r1 : r1 * 0.7); t += 0.5) {
      const f = (t - r0) / (r1 - r0)
      set(g, cx + Math.cos(a) * t, cy + Math.sin(a) * t, A(f < 0.3 ? 3 : f < 0.65 ? 2 : 1, acc))
    }
  }
}
// 翼（左右対称）。open：0〜1
export const wings = (g, cx, cy, span, open, acc) => {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const ang = (-55 + i * 20) * open + (1 - open) * -88
      const len = span * (1 - i * 0.14)
      const a = (ang * Math.PI) / 180
      const x1 = cx + side * (3 + Math.cos(a) * len),
        y1 = cy + Math.sin(a) * len
      line(g, cx + side * 3, cy + i * 0.6, x1, y1, 2.8 - i * 0.3, null, acc)
    }
  }
}
// 空間のひび（黒い亀裂）
const force = (g, x, y) => {
  x = Math.round(x)
  y = Math.round(y)
  if (x >= 0 && y >= 0 && x < N && y < N) g.set(x + ',' + y, 0)
}
export const crack = (g, rand, cx, cy, len, dir, acc) => {
  let x = cx,
    y = cy,
    a = dir
  for (let k = 0; k < len; k++) {
    a += (rand() - 0.5) * 1.1
    const nx = x + Math.cos(a) * 2,
      ny = y + Math.sin(a) * 2
    for (let q = 0; q <= 1; q += 0.25) force(g, x + (nx - x) * q, y + (ny - y) * q)
    if (rand() < 0.25) {
      const b = a + (rand() < 0.5 ? 1 : -1) * 0.9
      for (let q = 0; q <= 3; q += 0.5) force(g, nx + Math.cos(b) * q, ny + Math.sin(b) * q)
    }
    x = nx
    y = ny
  }
}
// 光る赤い目
export const redEyes = (g, cx, cy, acc = true) => {
  for (const dx of [-2, 2]) {
    set(g, cx + dx, cy, A(3, acc))
    set(g, cx + dx + (dx < 0 ? -1 : 1), cy, A(3, acc))
    set(g, cx + dx, cy - 1, A(2, acc))
    set(g, cx + dx + (dx < 0 ? -1 : 1), cy - 1, A(2, acc))
  }
}
// 十字の聖なる光
export const holyCross = (g, cx, cy, L, acc) => {
  for (let k = -L; k <= L; k++)
    for (let o = -1; o <= 1; o++) {
      const lv = Math.abs(o) === 0 ? 3 : Math.abs(k) < L * 0.6 ? 2 : 1
      set(g, cx + o, cy + k, A(lv, acc))
      if (Math.abs(k) <= L * 0.6) set(g, cx + k, cy - L * 0.25 + o, A(lv, acc))
    }
}
