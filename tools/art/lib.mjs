// Small SVG drawing kit used by every sprite. Origin (0,0) is the floor under the
// fighter's feet, +x is forward, -y is up. 1 unit = 1 sprite pixel.
export const INK = '#1b1322'
export const MANILA = '#e3b05c'
const f = (n) => Math.round(n * 100) / 100
let uid = 0
export const id = () => `i${uid++}`
export const resetIds = () => { uid = 0 }

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t) }
export const outCubic = (t) => 1 - Math.pow(1 - clamp(t), 3)
export const inCubic = (t) => Math.pow(clamp(t), 3)
export const outBack = (t) => { t = clamp(t); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) }
export const sin = (u, off = 0) => Math.sin((u + off) * Math.PI * 2)
export const rad = (d) => (d * Math.PI) / 180
export const rotp = (x, y, deg, ox = 0, oy = 0) => {
  const a = rad(deg), c = Math.cos(a), s = Math.sin(a), dx = x - ox, dy = y - oy
  return [ox + dx * c - dy * s, oy + dx * s + dy * c]
}

// ---- path strings
export const poly = (pts, close = true) => 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + (close ? 'Z' : '')
export const rr = (x, y, w, h, r) => {
  r = Math.min(r, w / 2, h / 2)
  return `M${f(x + r)} ${f(y)}h${f(w - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(r)}v${f(h - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}h${f(-(w - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(-r)}v${f(-(h - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}Z`
}
export const ell = (cx, cy, rx, ry = rx) => `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(rx * 2)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-rx * 2)} 0Z`
export const curve = (pts, close = false, k = 0.18) => {
  const n = pts.length
  const P = (i) => (close ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)])
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)]
    d += `C${f(p1[0] + (p2[0] - p0[0]) * k)} ${f(p1[1] + (p2[1] - p0[1]) * k)} ${f(p2[0] - (p3[0] - p1[0]) * k)} ${f(p2[1] - (p3[1] - p1[1]) * k)} ${f(p2[0])} ${f(p2[1])}`
  }
  return d + (close ? 'Z' : '')
}

// ---- elements
export const g = (inner, { x = 0, y = 0, r = 0, sx = 1, sy = 1, o = 1, ox = 0, oy = 0 } = {}) =>
  `<g transform="translate(${f(x + ox)} ${f(y + oy)}) rotate(${f(r)}) scale(${f(sx)} ${f(sy)}) translate(${f(-ox)} ${f(-oy)})"${o < 1 ? ` opacity="${f(o)}"` : ''}>${inner}</g>`
export const fill = (d, c, o = 1) => `<path d="${d}" fill="${c}"${o < 1 ? ` opacity="${f(o)}"` : ''}/>`
export const line = (d, c, w = 4, o = 1, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${f(o)}"` : ''} ${extra}/>`

/** Inked shape. `inside` is drawn clipped to the shape, under the outline. */
export const solid = (d, color, { sw = 5, inside = '', ink = INK } = {}) => {
  const c = id()
  return `<clipPath id="${c}"><path d="${d}"/></clipPath><path d="${d}" fill="${color}"/>` +
    (inside ? `<g clip-path="url(#${c})">${inside}</g>` : '') +
    (sw ? `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round" stroke-linecap="round"/>` : '')
}
/** Same but clips without inking. */
export const clipTo = (d, inner) => { const c = id(); return `<clipPath id="${c}"><path d="${d}"/></clipPath><g clip-path="url(#${c})">${inner}</g>` }

export const limb = (pts, w, color, { out = 4, hi, k = 0.2 } = {}) => {
  const d = curve(pts, false, k)
  return line(d, INK, w + out * 2) + line(d, color, w) + (hi ? line(d, hi, Math.max(1.5, w * 0.28), 0.8, `transform="translate(${f(-w * 0.18)} ${f(-w * 0.18)})"`) : '')
}
export const ik = (hx, hy, fx, fy, l1, l2, dir = 1) => {
  const dx = fx - hx, dy = fy - hy
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5)
  const a = Math.atan2(dy, dx)
  const b = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d || 1), -1, 1))
  return [hx + Math.cos(a - b * dir) * l1, hy + Math.sin(a - b * dir) * l1]
}
/** Two-bone leg, sharp knee. */
export const leg = (hip, foot, l1, l2, w, color, { dir = 1, hi } = {}) => {
  const k = ik(hip[0], hip[1], foot[0], foot[1], l1, l2, dir)
  const d = poly([hip, k, foot], false)
  return line(d, INK, w + 8) + line(d, color, w) + (hi ? line(d, hi, w * 0.3, 0.8) : '')
}

export const glow = (x, y, r, color, o = 0.8) => {
  const c = id()
  return `<radialGradient id="${c}"><stop offset="0" stop-color="${color}" stop-opacity="${f(o)}"/><stop offset=".45" stop-color="${color}" stop-opacity="${f(o * 0.35)}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${c})"/>`
}
export const grad = (c1, c2, { x1 = 0, y1 = 0, x2 = 0, y2 = 1 } = {}) => {
  const c = id()
  return { def: `<linearGradient id="${c}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`, ref: `url(#${c})` }
}

/** The claim tag every item wears, hanging from (x,y). */
export const tag = (x, y, swing, num, s = 1) => {
  const t = poly([[-11, 20], [-6, 12], [6, 12], [11, 20], [11, 46], [-11, 46]])
  return g(
    line('M0 0Q3 7 0 15', INK, 2.4) +
    solid(t, MANILA, { sw: 3.4, inside: fill('M-11 38h22v10h-22Z', '#b9813a', 0.55) }) +
    fill(ell(0, 18, 2.4), INK) +
    line('M-6 28h12M-6 34h8', '#7a4a1d', 2.4) +
    (num ? '' : ''),
    { x, y, r: swing, sx: s, sy: s })
}

export const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }

/** Turns state + time into the handful of signals every drawing uses. */
export const signals = (state, t, dur, hits) => {
  const u = t / dur
  const s = { state, t, u, dur, hits, ant: 0, str: 0, rec: 0, hitN: -1, fall: 0, settle: 0, idle: state === 'idle' ? 1 : 0, walk: state === 'walk' ? 1 : 0, live: 1 }
  if (state === 'attack' || state === 'special') {
    const first = hits[0], last = hits[hits.length - 1], snap = 0.07
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i], prev = i ? hits[i - 1] : 0, next = i < hits.length - 1 ? hits[i + 1] : dur
      if (t >= prev && t < h) {
        const a = clamp((t - prev) / Math.max(0.01, h - prev - snap))
        s.ant = Math.max(s.ant, i ? smooth(a) * 0.7 : smooth(a))
        if (t > h - snap) { const k = smooth((t - (h - snap)) / snap); s.str = Math.max(s.str, k); s.ant *= 1 - k }
      }
      if (t >= h && t < next) {
        const hold = i === hits.length - 1 ? 0.1 : 0.02
        s.str = Math.max(s.str, 1 - smooth((t - h - hold) / Math.max(0.05, (next - h - hold) * 0.85)))
        s.hitN = i
      }
    }
    s.before = clamp(t / first)
    s.after = clamp((t - last) / Math.max(0.01, dur - last))
    s.since = t - last
  }
  if (state === 'dead') {
    // legs give out, body drops, two small bounces
    const drop = clamp(u / 0.42)
    s.fall = drop * drop
    const b = clamp((u - 0.42) / 0.5)
    s.bounce = b > 0 && b < 1 ? Math.abs(Math.sin(b * Math.PI * 2)) * (1 - b) : 0
    s.settle = smooth((u - 0.2) / 0.5)
    s.live = 1 - smooth((u - 0.15) / 0.3)
  }
  return s
}
/** Foot position on a looping walk. Returns [dx, lift]. */
export const step = (u, off, stride, lift) => {
  const p = (((u + off) % 1) + 1) % 1
  if (p < 0.5) return [lerp(stride / 2, -stride / 2, p * 2), 0]
  const q = (p - 0.5) * 2
  return [lerp(-stride / 2, stride / 2, smooth(q)), -Math.sin(q * Math.PI) * lift]
}
