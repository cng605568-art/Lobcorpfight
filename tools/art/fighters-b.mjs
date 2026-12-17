import { INK, MANILA, clamp, lerp, smooth, outCubic, outBack, sin, rotp, poly, rr, ell, curve, g, fill, line, solid, limb, leg, glow, tag, step, hash, clipTo } from './lib.mjs'

// ------------------------------------------------------------------ Last Slide
// A slide projector stuck on the final picture. When the casing goes, the bulb is all that is left.
export const lastSlide = (hot) => ({
  w: hot ? 360 : 320, h: hot ? 320 : 300, num: 7,
  draw(s) {
    const O = hot ? '#5a3a44' : '#dd6f34', O2 = hot ? '#35212c' : '#9c4218', O3 = hot ? '#8d6670' : '#f6a267', C = hot ? '#e0763a' : '#f0e2bf', C2 = hot ? '#b04a1e' : '#c3ad7d', K = '#2c2734', K2 = '#463f52'
    const atk = s.state === 'attack'
    const beamOn = hot && atk && s.t > 0.74 && s.t < 2.15
    const jit = beamOn ? (hash(Math.floor(s.t * 24)) - 0.5) * 5 : 0
    const b = s.idle * sin(s.u) * 2.5 + (s.walk ? -Math.abs(sin(s.u * 2)) * 4 : 0) + (hot ? s.idle * sin(s.u * 2, 0.1) * 1.4 : 0)
    const hipY = -104 + b + s.fall * 84 - (s.bounce || 0) * 12 + s.ant * 6
    const aim = s.walk * 3 - s.ant * 10 + (hot ? (beamOn ? 2 : 0) : s.str * 5) + s.settle * 9 + s.idle * sin(s.u, 0.2) * 1.5
    const kick = hot ? (beamOn ? -12 : s.ant * -6) : -s.str * 14
    const lit = s.live * (atk ? 0.6 + clamp(s.before) * 0.4 : s.idle && s.u > 0.5 && s.u < 0.57 ? 0.25 : 0.75)
    const carA = s.idle * Math.floor(s.u * 2) * 15 + s.walk * s.u * 30 + (atk ? smooth(s.before * 1.5) * 30 : 0)
    const slide = (x, y, r, c = '#8fc6d8') => g(solid(rr(-11, -11, 22, 22, 2), '#f7f1df', { sw: 3.4 }) + fill(rr(-6, -6, 12, 12, 1), c), { x, y, r })
    const cols = ['#8fc6d8', '#e9a0a8', '#f0c65a', '#9fd08a', '#c7a0e0', '#ef8f5a']
    const carousel = g(
      Array.from({ length: 9 }, (_, i) => { const a = ((i * 40 + carA) * Math.PI) / 180; const x = Math.cos(a) * 50, z = Math.sin(a); return { z, d: solid(rr(x - 5 - Math.abs(z) * 4, -22 + z * 5, 10 + Math.abs(z) * 8, 18, 1.5), z > -0.1 ? '#f7f1df' : C2, { sw: 3 }) } }).sort((p, q) => p.z - q.z).map((o) => o.d).join('') +
      solid(curve([[-60, -6], [0, -14], [60, -6], [60, 8], [0, 17], [-60, 8]], true, 0.2), K, { inside: fill('M-70 6C-20 16 30 14 70 2V30H-70Z', '#17131c') + line('M-48 -4C-20 -9 10 -9 34 -7', K2, 4) }) +
      solid(ell(0, -8, 10, 4), O, { sw: 3 }),
      { y: -78, x: -6, r: hot ? -7 : 0 })
    const lens = g(
      (lit > 0.1 ? `<g opacity="${(lit * (hot ? 0.75 : 0.4)).toFixed(2)}">` + fill(`M6 -15L${hot ? 120 : 76} ${hot ? -52 : -36}V${hot ? 52 : 36}L6 15Z`, '#fff0b8', 0.5) + fill(`M6 -11L${hot ? 80 : 50} -24V24L6 11Z`, '#fff7da', 0.5) + '</g>' : '') +
      solid(rr(-30, -21, 24, 42, 4), K, { sw: 4.5, inside: line('M-24 -14V14', K2, 4) }) + solid(rr(-10, -26, 20, 52, 5), '#b9b3a4', { sw: 4.5, inside: fill('M-12 6h30v30h-30Z', '#7f786a') + line('M-3 -19V-4', '#f3efe2', 4) }) +
      (lit > 0.1 ? glow(12, 0, 34 + (beamOn ? 24 : 0), hot ? '#fffbe6' : '#ffe9a0', lit) : '') + solid(ell(11, 0, 8, 20), lit > 0.1 ? '#fff6cf' : '#57506a', { sw: 4 }) +
      (s.live > 0.3 && !hot ? fill(ell(13, 1, 3.6, (s.idle && s.u > 0.5 && s.u < 0.57 ? 1 : 9) - s.ant * 4), INK) : ''),
      { x: 76, y: -36 })
    const bodyD = hot ? poly([[-72, -66], [-20, -70], [-6, -58], [10, -72], [58, -66], [64, -4], [20, 2], [6, -8], [-10, 4], [-70, 0]]) : rr(-72, -68, 132, 70, 13)
    const casing = solid(bodyD, O, { inside:
      fill('M-80 -18C-30 4 30 -8 70 -40V10H-80Z', O2, 0.9) + fill(rr(-74, -46, 140, 16, 0), C) + fill(rr(-74, -34, 140, 5, 0), C2) + line('M-60 -58H-22', O3, 5) })
    const vents = [0, 1, 2, 3].map((i) => line(`M${-56 + i * 11} -20V-8`, INK, 4)).join('')
    const crack = hot
      ? glow(0, -36, 90, '#fff2b0', 0.85 * s.live) + solid(poly([[-12, -70], [4, -52], [-8, -42], [12, -30], [-6, -20], [4, 2], [18, -2], [12, -18], [30, -30], [12, -44], [22, -56], [12, -72]]), s.live > 0.3 ? '#fffbe0' : '#4a4256', { sw: 4.5 })
      : ''
    const eyesHot = hot && s.live > 0.3 ? line('M-52 -56l18 6', INK, 6) : ''
    const orbit = hot ? Array.from({ length: 6 }, (_, i) => { const a = (i / 6 + (s.walk || s.idle ? s.u / (s.walk ? 1 : 1) / 6 : s.t / 4)) * Math.PI * 2; const R = 112 + s.ant * 14 - s.settle * 40; return { front: Math.sin(a) > 0, d: slide(Math.cos(a) * R - 4, -40 + Math.sin(a) * 34 + s.settle * 26, i * 40 + s.u * 60 * (s.state === 'idle' || s.walk ? 0 : 1), s.live > 0.3 ? '#fff6cf' : cols[i]) } }) : []
    const film = hot && s.live > 0.1 ? '' : ''
    const head = g(
      orbit.filter((o) => !o.front).map((o) => o.d).join('') + carousel + casing + vents + (hot ? '' : solid(ell(34, -14, 7), C, { sw: 3.4 }) + line('M34 -14L38 -18', INK, 3)) + crack + eyesHot + lens + film +
      tag(-58, -4, 6 + sin(s.u) * 8, 7, 0.9) + orbit.filter((o) => o.front).map((o) => o.d).join(''),
      { x: kick + jit, y: hipY + 4, r: aim })
    const lg = (x, off, far) => {
      const [dx, dy] = s.walk ? step(s.u, off, 46, 18) : [0, 0]
      const fx = x + dx + s.settle * x * 0.9
      return leg([x * 0.28, hipY + 2], [fx, -4 + dy], 58, 58, 8, far ? K2 : '#6d667a', { dir: x < 0 ? -1 : 1, hi: far ? undefined : '#a9a2b5' }) + solid(rr(fx - 9, -9 + dy, 18, 9, 3), K, { sw: 4 })
    }
    return lg(4, 0.33, true) + lg(-50, 0.66) + lg(52, 0) + head
  },
})

// ------------------------------------------------------------------ Lullaby Box
// The dancer does the singing. The lid does the rest.
export const lullabyBox = {
  w: 360, h: 320, num: 8,
  draw(s) {
    const N = '#3a4ba6', N2 = '#232d6e', N3 = '#6d80dc', G = '#e8b548', G2 = '#a8731f', P = '#f3a9bb', P2 = '#c9697f', W = '#fdf4ec', W2 = '#d9c3c0'
    const slam = s.state === 'attack', sing = s.state === 'special'
    const b = s.idle * sin(s.u) * 1.6 + (s.walk ? -Math.abs(sin(s.u)) * 7 : 0)
    const lean = s.walk * sin(s.u) * 4 + (slam ? -s.ant * 14 + s.str * 22 : 0)
    let lid = 66 + s.idle * sin(s.u) * 2 + s.walk * sin(s.u * 2) * 3
    if (slam) lid = lerp(lerp(66, 104, s.ant), 0, s.str)
    if (sing) lid = 66 + 26 * smooth(s.before * 2) * (1 - smooth(s.after * 1.5))
    lid = lerp(lid, 0, s.settle)
    const drop = s.fall * 22 - (s.bounce || 0) * 12
    const turn = sing ? s.t * 2.4 : s.idle ? s.u : s.walk ? s.u : 0
    const c = Math.cos(turn * Math.PI * 2)
    const showDancer = lid > 22
    const up = clamp((lid - 22) / 40)
    const dancerY = lerp(40, 0, up) + sin(s.u * 2) * 1.5 * s.idle
    const aura = sing ? smooth(s.before * 1.6) * (1 - smooth(s.after * 1.4)) : 0
    const dancer = showDancer ? g(
      (aura ? glow(0, -66, 96, '#c9b3ff', aura * 0.85) : '') +
      line('M0 4C-7 0 7 -4 0 -8C-7 -12 7 -16 0 -20', INK, 8) + line('M0 4C-7 0 7 -4 0 -8C-7 -12 7 -16 0 -20', '#cdd7de', 3.4) +
      limb([[0, -22], [1, -36], [0, -50]], 5, W, { out: 3.4 }) + limb([[0, -50], [c * 20, -42], [c * 30, -52]], 5, W, { out: 3.4 }) +
      solid(`M${-30 - c * 3} -50C-24 -66 24 -66 ${30 - c * 3} -50C20 -42 10 -48 0 -43C-10 -48 -20 -42 ${-30 - c * 3} -50Z`, P, { sw: 4, inside: fill('M-40 -50C-10 -44 20 -46 40 -54V-30H-40Z', P2, 0.7) }) +
      solid(curve([[-9, -58], [-8, -76], [0, -80], [8, -76], [9, -58]], true, 0.14), P, { sw: 4 }) +
      (() => { const r = lerp(0, 1, aura); return limb([[-7, -76], [-24 * Math.abs(c) - 4, -86 - r * 10], [-8 * c, -108 - r * 6]], 4.6, W, { out: 3.2 }) + limb([[7, -76], [24 * Math.abs(c) + 4, -86 - r * 10], [8 * c + 2, -108 - r * 6]], 4.6, W, { out: 3.2 }) })() +
      solid(ell(0, -90, 11, 12), W, { sw: 4, inside: fill('M-14 -86C-4 -78 8 -80 14 -92V-70H-14Z', W2) }) +
      solid('M-12 -91C-13 -106 13 -106 12 -91C6 -98 -6 -98 -12 -91Z', '#4a2a3a', { sw: 3.4 }) + solid(ell(0, -105, 5.5), '#4a2a3a', { sw: 3.4 }) +
      // no features, only the crack
      line(`M${3 * c} -99L${6 * c - 2} -92L${2 * c + 3} -87L${4 * c} -82`, INK, 2.4),
      { x: -2, y: -96 + dancerY }) : ''
    const bx = rr(-72, -92, 136, 84, 7)
    const rim = rr(-78, -100, 148, 15, 4)
    const lidFace = solid(poly([[-74, 0], [70, 0], [70, -20], [58, -30], [-62, -30], [-74, -20]]), N, { inside: fill('M-80 -8H80V10H-80Z', N2) + line('M-58 -23H30', N3, 4.5) }) + solid(rr(-78, -8, 152, 12, 4), G, { sw: 4, inside: fill('M-80 -2h160v10h-160Z', G2) })
    const lidIn = g(solid(poly([[-74, 2], [70, 2], [66, -24], [-70, -24]]), P, { inside: fill('M-80 -12L80 -16V10H-80Z', P2, 0.6) + line('M-40 -20L-28 -2M0 -20V-2M40 -20L28 -2', P2, 3) }))
    // lid is hinged at the back edge; fake the turn by scaling around the rim
    const k = Math.cos((lid * Math.PI) / 180)
    const lidG = lid < 80
      ? g(g(lidFace, { sy: 1 + Math.sin((lid * Math.PI) / 180) * 0.9 }), { x: -2, y: -100, r: -lid, ox: -74, oy: 0 })
      : g(g(lidFace, { sy: 1.9 }), { x: -2, y: -100, r: -lid, ox: -74, oy: 0 })
    const inner = lid > 12 ? solid(curve([[-68, -98], [0, -106], [62, -98], [62, -90], [-68, -90]], true, 0.12), '#1a0f22', { sw: 4 }) : ''
    const crankA = sing ? s.t * 300 : s.walk ? s.u * 180 : s.idle * s.u * 90
    const crank = g(line('M0 0H20V16', INK, 13) + line('M0 0H20V16', G, 6) + solid(rr(12, 13, 16, 15, 6), P2, { sw: 4 }), { x: 66, y: -50, r: 0, sy: Math.cos((crankA * Math.PI) / 90) || 0.1 })
    const eyeB = s.live > 0.3 ? 1 : 0
    const front = [-38, 30].map((x, i) => eyeB
      ? glow(x, -56, 22, '#ffd76a', 0.4 + aura * 0.5) + solid(ell(x, -56, 12, sing ? 4 + (1 - aura) * 6 : 10), '#1a0f22', { sw: 4 }) + fill(ell(x + 3, -56, 4.4, (s.idle && s.u > 0.4 && s.u < 0.47) ? 0.8 : sing ? 2.4 : 5.4), '#ffd76a')
      : line(`M${x - 9} -56h18`, INK, 4)).join('')
    const jaw = slam || sing ? clamp(Math.max(s.ant, s.str)) : 0
    const keyhole = solid(rr(-12, -40, 16, 18 + jaw * 5, 5), G, { sw: 4, inside: fill(ell(-4, -33, 3.4), INK) + fill(poly([[-5.6, -33], [-2.4, -33], [-1, -24], [-7, -24]]), INK) })
    const box = g(
      inner + (lid >= 30 ? lidG : '') + dancer +
      solid(bx, N, { inside: fill('M-80 -38C-20 -10 40 -26 80 -70V10H-80Z', N2) + line('M-60 -74V-46', N3, 6) + line(rr(-62, -80, 116, 62, 6), G, 3) + line('M-50 -18C-40 -26 -30 -26 -24 -18M40 -18C30 -26 22 -26 14 -18', G, 2.6) }) +
      solid(rim, G, { sw: 4.5, inside: fill('M-80 -92h160v10h-160Z', G2) }) + front + keyhole + crank + (lid < 30 ? lidG : '') +
      tag(-70, -80, 10 - lean + sin(s.u) * 6, 8, 0.9),
      { y: -14 + b + drop + (slam ? -s.ant * 10 : 0), x: slam ? s.str * 42 - s.ant * 14 : 0, r: lean + s.settle * -3, oy: 0 })
    const foot = (x, off) => {
      const [dx, dy] = s.walk ? step(s.u, off, 34, 12) : [0, 0]
      return g(solid(curve([[-14, -26], [12, -26], [8, -14], [16, -2], [-4, 0], [-12, -10]], true, 0.2), G, { inside: fill('M-20 -10h44v14h-44Z', G2) }), { x: x + dx + (slam ? s.str * 24 : 0), y: dy + s.settle * 0, sx: x < 0 ? -1 : 1, sy: lerp(1, 0.5, s.settle) })
    }
    return foot(-52, 0.5) + foot(44, 0) + box
  },
}

// ------------------------------------------------------------------ Running Fare
// The meter never stopped. Legs and arm are printed receipts.
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' }
const digit = (ch, x, y, h, on) => {
  const w = h * 0.52, m = h / 2
  const P = { a: [[0, 0], [w, 0]], b: [[w, 0], [w, m]], c: [[w, m], [w, h]], d: [[0, h], [w, h]], e: [[0, m], [0, h]], f: [[0, 0], [0, m]], g: [[0, m], [w, m]] }
  return Object.entries(P).map(([k, [p, q]]) => { const lit = SEG[ch].includes(k); return line(`M${x + p[0] + (q[0] - p[0]) * 0.16} ${y + p[1] + (q[1] - p[1]) * 0.16}L${x + p[0] + (q[0] - p[0]) * 0.84} ${y + p[1] + (q[1] - p[1]) * 0.84}`, lit ? on : '#4a1a24', 4.6, lit ? 1 : 0.7) }).join('')
}
export const runningFare = {
  w: 420, h: 310, num: 9,
  draw(s) {
    const Y = '#f0bd2c', Y2 = '#b37c12', Y3 = '#ffe38a', K = '#25202c', K2 = '#453d50', PA = '#fbf4e2', PA2 = '#cbbf9f'
    const atk = s.state === 'attack'
    const b = s.idle * sin(s.u) * 3 + (s.walk ? -Math.abs(sin(s.u)) * 9 : 0)
    const lean = s.walk * sin(s.u) * 4 - s.ant * 10 + s.str * 12
    const hipY = -66 + b + s.fall * 62 - (s.bounce || 0) * 12 + s.ant * 8
    const flagA = s.idle * sin(s.u) * 3 + (atk ? lerp(0, -34, s.ant) + s.str * 82 : 0) + s.settle * 100 + s.walk * sin(s.u * 2) * 5
    // accordion-folded paper
    const accordion = (x1, y1, x2, y2, n, w, shade) => {
      const L = [], R = []
      const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a)
      for (let i = 0; i <= n; i++) { const t = i / n, cx = lerp(x1, x2, t), cy = lerp(y1, y2, t), o = (i % 2 ? 5 : -5); L.push([cx + nx * (w / 2 + o), cy + ny * (w / 2 + o)]); R.push([cx - nx * (w / 2 - o), cy - ny * (w / 2 - o)]) }
      const d = poly([...L, ...R.reverse()])
      return solid(d, shade ? PA2 : PA, { sw: 4, inside: L.map((p, i) => (i % 2 ? '' : line(`M${p[0]} ${p[1]}L${R[n - i][0]} ${R[n - i][1]}`, PA2, 5))).join('') }) + L.slice(1, -1).map((p, i) => line(`M${p[0]} ${p[1]}L${R[n - i - 1][0]} ${R[n - i - 1][1]}`, INK, 2)).join('')
    }
    const lg = (x, off, far) => {
      const [dx, dy] = s.walk ? step(s.u, off, 48, 18) : [0, 0]
      const fx = x + dx + (atk ? s.str * (x > 0 ? 18 : 0) : 0) + s.settle * x * 0.8
      return accordion(x * 0.9, hipY - 2, fx, -8 + dy, 6, 17, far) + solid(`M${fx - 16} ${dy}V${-8 + dy}C${fx - 14} ${-17 + dy} ${fx + 16} ${-17 + dy} ${fx + 20} ${dy}Z`, K, { sw: 4 })
    }
    // long receipt whip
    const rx = 74, ry = -44
    let tip = [124 + s.idle * sin(s.u) * 5 + s.walk * sin(s.u) * 8, 34], mid = [110, -20]
    if (atk) { tip = [lerp(tip[0], -40, s.ant), lerp(tip[1], -116, s.ant)]; mid = [lerp(110, 40, s.ant), lerp(-20, -150, s.ant)]; tip = [lerp(tip[0], 196, s.str), lerp(tip[1], -30, s.str)]; mid = [lerp(mid[0], 140, s.str), lerp(mid[1], -84, s.str)] }
    tip[1] = lerp(tip[1], -8, s.settle)
    const pts = []
    for (let i = 0; i <= 12; i++) { const t = i / 12, q = 1 - t; pts.push([q * q * rx + 2 * q * t * mid[0] + t * t * tip[0] + sin(t * 1.5 + s.u) * 3 * (1 - s.str), q * q * ry + 2 * q * t * mid[1] + t * t * tip[1]]) }
    const top = pts.map((p) => [p[0], p[1] - 10]), bot = pts.map((p, i) => [p[0] - (atk ? 6 : 10), p[1] + 10]).reverse()
    const jag = []; const e = pts[12]; for (let i = 0; i < 5; i++) jag.push([e[0] + (i % 2 ? 9 : 2) - i * 1.2, e[1] - 8 + i * 4])
    const receipt = solid(poly([...top, ...jag, ...bot]), PA, { sw: 4, inside: pts.slice(1, -1).map((p, i) => line(`M${p[0] - 5} ${p[1] - 5}l${i % 3 ? 5 : 8} ${3}`, i % 4 === 3 ? '#c73a30' : '#8f8674', 2.6)).join('') })
    const fare = s.settle > 0.5 ? '----' : String(Math.floor(1240 + (atk ? s.t * 5200 : s.walk ? s.u * 8 : s.u * 14)) % 10000).padStart(4, '0')
    const alarm = atk ? Math.max(s.ant, s.str) : 0
    const col = s.live < 0.3 ? '#7a2a34' : '#ff5547'
    const body = g(
      receipt +
      // flag lever
      g(line('M0 0V-44', INK, 15) + line('M0 0V-44', '#b9c3c9', 7) + solid(poly([[-6, -88], [62, -84], [52, -64], [62, -44], [-6, -44]]), '#d8432e', { inside: fill('M-10 -60h80v20h-80Z', '#98261c') + line('M6 -74H44', '#ff8d74', 5) }) + solid(ell(0, 0, 10), '#b9c3c9', { sw: 4 }), { x: -38, y: -112, r: flagA }) +
      solid(rr(-74, -122, 150, 122, 15), Y, { inside:
        fill('M-90 -34C-30 4 40 -12 90 -70V20H-90Z', Y2, 0.8) + line('M-62 -100V-70', Y3, 7) +
        Array.from({ length: 13 }, (_, i) => fill(rr(-76 + i * 12, i % 2 ? -30 : -18, 12, 12, 0), K)).join('') + fill(rr(-80, -32, 170, 2.4, 0), K) + fill(rr(-80, -6, 170, 2.4, 0), K) }) +
      solid(rr(-58, -106, 120, 62, 8), '#1e0d16', { sw: 5 }) + (s.live > 0.3 ? glow(4, -75, 80, '#ff5547', 0.3 + alarm * 0.4) : '') +
      [...fare].map((ch, i) => digit(ch, -46 + i * 27, -94, 37, col)).join('') + (s.live > 0.3 ? fill(ell(6.5, -56, 2.8), col) : '') +
      // visor brow gives the digits a scowl
      solid(poly([[-64, -114], [68, -114], [72, -96 + alarm * 8], [4, -106 + alarm * 14], [-66, -96 - alarm * 2]]), K, { sw: 4.5, inside: line('M-54 -110H50', K2, 3.6) }) +
      tag(-72, -92, 12 - lean + sin(s.u) * 7, 9, 0.9),
      { x: atk ? s.str * 16 - s.ant * 8 : 0, y: hipY + 4, r: lean + s.settle * 4 })
    return lg(-36, 0.5, true) + lg(38, 0) + body
  },
}

// ------------------------------------------------------------------ Overpacked
// A suitcase that keeps fitting one more thing in.
const suitcase = (w, h, open, s, o) => {
  // two hard shells hinged at the back (-x). Mouth opens forward.
  const { c, c2, c3, strap, straps = [], stickers = '', teeth = 5, tongue = true, eyes = true, eyeR = 10 } = o
  const hh = h / 2, X = -w / 2
  const shellTop = solid(`M${X} 0V${-hh * 0.62}Q${X} ${-hh} ${X + hh * 0.42} ${-hh}H${-X - hh * 0.42}Q${-X} ${-hh} ${-X} ${-hh * 0.62}V0Z`, c, { inside: line(`M${X + 14} ${-hh * 0.5}Q${X + 16} ${-hh + 10} ${X + hh * 0.5} ${-hh + 10}H${X + w * 0.5}`, c3, 5.5) + fill(`M${X - 5} ${-hh * 0.26}H${-X + 5}V5H${X - 5}Z`, c2) + straps.map((x) => fill(rr(x * w - 7, -h, 14, h * 2, 0), strap) + fill(rr(x * w + 3, -h, 4, h * 2, 0), INK, 0.25)).join('') + stickers })
  const shellBot = solid(`M${X} 0V${hh * 0.66}Q${X} ${hh} ${X + hh * 0.4} ${hh}H${-X - hh * 0.4}Q${-X} ${hh} ${-X} ${hh * 0.66}V0Z`, c, { inside: fill(`M${X - 5} ${hh * 0.5}C${X * 0.3} ${hh * 0.9} ${-X * 0.4} ${hh * 0.6} ${-X + 5} ${hh * 0.15}V${h}H${X - 5}Z`, c2) + straps.map((x) => fill(rr(x * w - 7, -h, 14, h * 2, 0), strap) + fill(rr(x * w + 3, -h, 4, h * 2, 0), INK, 0.25)).join('') })
  const tooth = (n, dir) => Array.from({ length: n }, (_, i) => { const x = X + w * ((i + 1.1) / (n + 0.6)), q = h * 0.085; return solid(poly([[x - q, 0], [x + q, 0], [x, dir * q * (i % 2 ? 2.1 : 1.6)]]), '#f8eed2', { sw: 3 }) }).join('')
  const fan = []; for (let i = 0; i <= 5; i++) fan.push(rotp(-X * 0.92, 0, (-open * i) / 5, X, 0))
  const mouth = open > 5 ? solid(poly([[X, 0], ...fan]), '#2a0f1c', { sw: 4 }) : ''
  const tl = clamp((open - 8) / 26)
  const tg = tongue && tl > 0 ? (() => { const L = w * 0.36 * tl, wob = sin(s.u) * 5; const base = X + w * 0.5; const pts = [[base, -4], [base + L * 0.7, -10 - tl * 6], [-X + L * 0.5, 4], [-X + L * 0.75 + wob * 0.3, 26 + wob]]; return limb(pts, h * 0.13, '#e9e1cf') + line(curve(pts), '#d8432e', h * 0.13, 1, `stroke-dasharray="7 11"`) })() : ''
  const look = s.ant * 3
  const bl = s.idle && s.u > 0.7 && s.u < 0.78 ? 0.12 : 1
  const ey = eyes ? [[w * 0.2, -hh * 0.6, eyeR], [w * 0.38, -hh * 0.56, eyeR * 0.78]].map(([x, y, r]) => s.live > 0.3 ? solid(ell(x, y, r), '#fff3cf', { sw: 4 }) + fill(ell(x + r * 0.28 + look, y, r * 0.46, r * 0.5 * bl), INK) + line(`M${x - r} ${y - r * 1.15 - s.ant * 2}L${x + r} ${y - r * 0.7 + s.ant * 2}`, INK, 5) : line(`M${x - r * 0.8} ${y}h${r * 1.6}`, INK, 4.5)).join('') : ''
  const lockR = (dir) => solid(rr(X + w * 0.86, dir < 0 ? -13 : 1, 14, 12, 2), '#e6ad3c', { sw: 3.4 })
  return mouth + g(shellTop + g(tooth(teeth, 1)) + lockR(-1) + ey, { r: -open, ox: X }) + tg + shellBot + tooth(teeth, -1) + lockR(1)
}
const handle = (x, y, w, h, r = 0) => g(line(`M${-w / 2} 0V${-h + 6}Q${-w / 2} ${-h} ${-w / 2 + 6} ${-h}H${w / 2 - 6}Q${w / 2} ${-h} ${w / 2} ${-h + 6}V0`, INK, 15) + line(`M${-w / 2} 0V${-h + 6}Q${-w / 2} ${-h} ${-w / 2 + 6} ${-h}H${w / 2 - 6}Q${w / 2} ${-h} ${w / 2} ${-h + 6}V0`, '#7a4a2a', 7), { x, y, r })
const sticker = (x, y, r, kind) => g(kind === 0 ? solid(ell(0, 0, 13), '#f0bd2c', { sw: 2.6, inside: fill('M-14 2h28v6h-28Z', '#d8432e') }) : kind === 1 ? solid(rr(-16, -10, 32, 20, 2), '#f7efda', { sw: 2.6, inside: fill('M-16 -10h11v20h-11Z', '#3b62a8') + line('M0 -3h12M0 4h9', '#8f8674', 2.6) }) : solid(poly([[0, -14], [13, 9], [-13, 9]]), '#ef8fa0', { sw: 2.6 }), { x, y, r })
export const overpacked = (stage) => ({
  w: [300, 400, 500][stage - 1], h: [220, 290, 320][stage - 1], num: 10,
  draw(s) {
    const atk = s.state === 'attack'
    const b = s.idle * sin(s.u) * (1.5 + stage * 0.5)
    const bounce = s.walk ? -Math.abs(sin(s.u)) * (5 + stage * 2) : 0
    let open = 5 + s.idle * (3 + sin(s.u) * 3) + s.walk * (4 + 5 * Math.abs(sin(s.u))) + s.ant * [38, 40, 42][stage - 1]
    if (atk) open = lerp(open, 1, s.str)
    open = lerp(open, 4, s.settle)
    const lean = s.walk * sin(s.u) * 4 - s.ant * 9 + s.str * 9
    const lunge = atk ? s.str * (22 + stage * 12) - s.ant * 14 : 0
    const squash = 1 + s.idle * sin(s.u) * 0.012
    const BL = { c: '#3f7cb0', c2: '#28567e', c3: '#84b9de', strap: '#8c5a2e' }
    const RD = { c: '#b8404a', c2: '#7d2530', c3: '#e8868a', strap: '#e6ad3c' }
    const TN = { c: '#c99a55', c2: '#8d6530', c3: '#f0cd90', strap: '#5c3a22' }
    const wheel = (x, y, r, off = 0) => g(solid(ell(0, 0, r), '#37303f', { sw: 4 }) + fill(ell(0, 0, r * 0.4), '#a9a2b5') + line(`M0 ${-r * 0.7}V${-r * 0.5}`, '#a9a2b5', 2.6), { x, y, r: s.walk ? s.u * 360 + off : 0 })
    if (stage === 1) {
      const dr = s.fall * 0 - (s.bounce || 0) * 12
      return wheel(-38 + lunge, -10, 10) + wheel(40 + lunge, -10, 10, 90) +
        g(handle(-4, -42, 40, 16) + suitcase(122, 86, open, s, { ...BL, straps: [-0.22], stickers: sticker(-6, -22, -12, 1), teeth: 5, eyeR: 9 }) + tag(-58, -8, 14 + sin(s.u) * 8, 10, 0.8), { x: lunge, y: -60 + b + bounce + dr + s.settle * 3, r: lean + s.settle * -5, sy: squash, oy: 40 })
    }
    const sleeve = (sx, sy, hx, hy, w, c, c2, cuff) => limb([[sx, sy], [(sx + hx) / 2, (sy + hy) / 2 + 14], [hx, hy]], w, c) + g(solid(rr(-w * 0.7, -6, w * 1.4, 13, 4), cuff, { sw: 4 }) + solid(curve([[-w * 0.5, 6], [w * 0.5, 6], [w * 0.62, 20], [w * 0.1, 29], [-w * 0.5, 22]], true), '#f3d9b0', { sw: 4, inside: line(`M${-w * 0.1} 18v8M${w * 0.25} 18v7`, '#b98f5c', 3) }), { x: hx, y: hy, r: (Math.atan2(hy - sy, hx - sx) * 180) / Math.PI - 90 })
    if (stage === 2) {
      const dr = s.fall * 30 - (s.bounce || 0) * 12
      const foot = (x, off) => { const [dx, dy] = s.walk ? step(s.u, off, 46, 14) : [0, 0]; return g(line('M0 -44V-12', INK, 25) + line('M0 -44V-12', '#4a5f9c', 16) + solid('M-15 0V-12C-14 -22 14 -20 26 0Z', '#8c5a2e', { sw: 4.5 }), { x: x + dx + lunge * 0.4, y: dy, sy: lerp(1, 0.35, s.settle) }) }
      const swing = s.walk * sin(s.u) * 16
      let h = [104 + swing, -18]; h = [lerp(h[0], 40, s.ant), lerp(h[1], -130, s.ant)]; h = [lerp(h[0], 120, s.str), lerp(h[1], -50, s.str)]; h[1] = lerp(h[1], 34, s.settle)
      const back = [-104 - swing - s.ant * 8, lerp(-14, 30, s.settle)]
      return foot(-42, 0.5) + foot(40, 0) + g(
        sleeve(-72, -14, back[0], back[1], 17, '#8fbf7a', '', '#f7efda') + handle(-10, -64, 54, 20) +
        suitcase(172, 128, open, s, { ...RD, straps: [-0.26, 0.04], stickers: sticker(-18, -38, 10, 0) + sticker(-68, -30, -14, 2), teeth: 6, eyeR: 12 }) +
        sleeve(64, 18, h[0], h[1] + 0, 17, '#a6d48e', '', '#f7efda') + tag(-84, -12, 12 + sin(s.u) * 7, 10, 1), { x: lunge, y: -98 + b + bounce + dr, r: lean, sy: squash, oy: 60 })
    }
    const dr = s.fall * 34 - (s.bounce || 0) * 12
    const foot = (x, off, c) => { const [dx, dy] = s.walk ? step(s.u, off, 50, 14) : [0, 0]; return g(line('M0 -50V-14', INK, 32) + line('M0 -50V-14', c, 22) + solid('M-20 0V-14C-18 -28 18 -24 32 0Z', '#4a3a5a', { sw: 5 }), { x: x + dx + lunge * 0.4, y: dy, sy: lerp(1, 0.3, s.settle) }) }
    const swing = s.walk * sin(s.u) * 16
    let h = [150 + swing, -8]; h = [lerp(h[0], 70, s.ant), lerp(h[1], -176, s.ant)]; h = [lerp(h[0], 172, s.str), lerp(h[1], -40, s.str)]; h[1] = lerp(h[1], 46, s.settle)
    const j = s.idle * sin(s.u, 0.15) * 2.5
    const clothes = [[-60, -78, '#8fbf7a', -30], [-18, -82, '#f0bd2c', 10], [34, -80, '#ef8fa0', 34]].map(([x, y, c, r], i) => g(solid(curve([[-18, 10], [-14, -12], [0, -18 - open * 0.25], [14, -10], [18, 10]], true), c, { sw: 4.5, inside: line('M-6 -10L-2 8M6 -8L4 8', INK, 2.4, 0.4) }), { x, y, r: r + j * 2 })).join('')
    return foot(-62, 0.5, '#4a5f9c') + foot(58, 0, '#c98a4a') + g(
      sleeve(-96, -6, -148 - swing * 0.6 - s.ant * 10, lerp(-4, 44, s.settle), 22, '#7f93c9', '', '#f7efda') +
      sleeve(-84, -54, -132 - s.ant * 14, -86 + j * 3 - s.ant * 20 + s.settle * 90, 16, '#e8868a', '', '#f0bd2c') +
      // smaller cases wedged on top
      g(clothes + handle(-4, -120, 36, 13) + solid(rr(-66, -122, 118, 46, 10), TN.c, { inside: fill(rr(-70, -96, 130, 30, 0), TN.c2) + fill(rr(-38, -130, 12, 80, 0), TN.strap) + fill(rr(18, -130, 12, 80, 0), TN.strap) + line('M-56 -113H10', TN.c3, 4.5) }) + solid(rr(-14, -101, 16, 11, 2), '#e6ad3c', { sw: 3.4 }), { r: -open * 0.62 + j, ox: -96, oy: 0, y: 2 }) +
      suitcase(204, 144, open, s, { c: '#5b4a9c', c2: '#3a2d6c', c3: '#9d8ad8', strap: '#e08a3c', straps: [-0.3, -0.02], stickers: sticker(-34, -44, -10, 0) + sticker(-82, -26, 12, 1), teeth: 7, eyeR: 14 }) +
      sleeve(80, 26, h[0], h[1], 22, '#9fb3e6', '', '#f7efda') + tag(-100, -8, 12 + sin(s.u) * 6, 10, 1.1),
      { x: lunge, y: -106 + b + bounce + dr, r: lean, sy: squash, oy: 70 })
  },
})

// ------------------------------------------------------------------ Second Chair
// The case arrives first. The player has been inside the whole time.
export const secondChair = (opened) => ({
  w: opened ? 700 : 340, h: opened ? 320 : 290, num: 11,
  draw(s) {
    const K = '#3a3048', K2 = '#221a2e', K3 = '#6b5c80', R = '#c23a4e', R2 = '#7e1f33', W = '#c4642a', W2 = '#863a12', W3 = '#eb9a58', ST = '#f4ead0', B = '#e6ad3c'
    const atk = s.state === 'attack', pluck = s.state === 'special'
    const caseD = 'M0 -206C20 -206 24 -190 22 -176C20 -160 24 -150 36 -142C56 -130 58 -108 48 -94C42 -86 44 -78 52 -68C72 -42 62 -4 0 -4C-62 -4 -72 -42 -52 -68C-44 -78 -42 -86 -48 -94C-58 -108 -56 -130 -36 -142C-24 -150 -20 -160 -22 -176C-24 -190 -20 -206 0 -206Z'
    if (!opened) {
      const b = s.idle * sin(s.u) * 2 + (s.walk ? -Math.abs(sin(s.u)) * 15 : 0)
      const lean = s.walk * sin(s.u) * 9 - s.ant * 20 + s.str * 34 + s.idle * sin(s.u, 0.1) * 2 + s.settle * 80
      const gap = s.idle * (0.5 + 0.5 * sin(s.u)) + s.ant * 2 + s.walk
      const eyes = s.live > 0.2 ? [[-9, -128], [13, -126]].map(([x, y]) => glow(x, y, 16, '#ff6f61', 0.6) + fill(ell(x, y, 4.6, s.idle && s.u > 0.55 && s.u < 0.63 ? 0.8 : 5.6), '#ffd0b8')).join('') : ''
      const latch = (y, w) => solid(rr(w - 7, y - 7, 16, 14, 3), B, { sw: 3.6 })
      const stringLegs = [-34, -12, 14, 36].map((x, i) => { const [dx, dy] = s.walk ? step(s.u, i * 0.25, 30, 14) : [0, 0]; const fx = x * 1.35 + dx + (atk ? s.str * 24 : 0) + s.settle * x * 0.6; return line(`M${x * 0.8} ${-34 + b}Q${x * 1.8} ${-20} ${fx} ${-3 + dy}`, INK, 10) + line(`M${x * 0.8} ${-34 + b}Q${x * 1.8} ${-20} ${fx} ${-3 + dy}`, ST, 3.4) }).join('')
      return stringLegs + g(
        solid(caseD, K, { inside: fill('M-80 -60C-30 -20 30 -30 80 -90V10H-80Z', K2) + fill('M-70 -126C-20 -108 30 -112 70 -138V-84C30 -92 -30 -86 -70 -84Z', K2, 0.55) + line('M-46 -116C-46 -128 -36 -134 -28 -140M-12 -180V-192M-54 -46C-50 -56 -46 -60 -42 -64', K3, 6) +
          fill(`M${-30} -142C-24 ${-136 - gap * 5} 30 ${-134 - gap * 5} 34 -140C30 ${-118 + gap * 4} -24 ${-114 + gap * 4} -30 -142Z`, '#12080f') }) +
        eyes + latch(-84, 44) + latch(-46, 54) + latch(-112, 48) + solid(rr(-14, -90, 22, 40, 8), '#7a4a2a', { sw: 4, inside: fill(rr(-7, -82, 8, 24, 4), K2) }) +
        solid(poly([[10, -40], [36, -44], [38, -28], [12, -24]]), '#f0bd2c', { sw: 3 }) + tag(-46, -104, 14 - lean * 0.6 + sin(s.u) * 7, 11, 0.9),
        { x: atk ? s.str * 26 - s.ant * 12 : 0, y: -14 + b + s.fall * 6 - (s.bounce || 0) * 14, r: lean, oy: -8 })
    }
    // open: case worn as a shell, player made of varnish and string
    const b = s.idle * sin(s.u) * 3 + (s.walk ? -Math.abs(sin(s.u)) * 9 : 0)
    const lean = s.walk * 8 + s.idle * sin(s.u, 0.1) * 1.6 + (atk ? -s.ant * 20 + s.str * 26 : 0) + (pluck ? -s.ant * 6 + s.str * 8 : 0)
    const hip = [atk ? s.str * 44 - s.ant * 16 : 0, -92 + b + s.ant * 8 + s.fall * 70 - (s.bounce || 0) * 12]
    const spread = 1 + s.idle * sin(s.u) * 0.03 + s.ant * 0.12
    const R0 = lean + s.settle * 56
    const wing = (side) => g(solid(caseD, side < 0 ? K : K2, { inside: fill('M-80 -60C-30 -20 30 -30 80 -90V10H-80Z', K2) + (side < 0 ? line('M-50 -112C-50 -126 -38 -134 -30 -142', K3, 6) : '') }) + (side > 0 ? g(solid(caseD, R, { sw: 3, inside: fill('M-80 -60C-30 -20 30 -30 80 -90V10H-80Z', R2) }), { sx: 0.82, sy: 0.86, oy: -104 }) : ''), { x: side < 0 ? -34 : -6, y: 26, r: side < 0 ? -20 * spread : -5, sx: 0.8, sy: 0.82, oy: -10 })
    const shF = rotp(20, -74, R0).map((v, i) => v + hip[i]), shB = rotp(-18, -74, R0).map((v, i) => v + hip[i])
    const body = g(
      wing(-1) + wing(1) +
      // cello-waisted torso
      solid('M-4 -100C26 -100 32 -78 20 -62C14 -54 16 -48 24 -38C36 -18 22 12 0 12C-24 12 -36 -16 -26 -38C-18 -48 -18 -54 -24 -62C-34 -80 -28 -100 -4 -100Z', W, { inside: fill('M-40 -14C-10 8 16 -6 40 -50V30H-40Z', W2) + line('M-22 -80C-20 -90 -12 -94 -4 -94', W3, 5) + line('M-14 -50C-20 -40 -12 -34 -18 -24M12 -50C18 -40 10 -34 16 -24', INK, 4) }) +
      [-6, -2, 2, 6].map((x) => line(`M${x * 0.6} -150L${x} -6`, ST, 1.8)).join('') +
      // neck + scroll head
      line('M0 -98V-156', INK, 17) + line('M0 -98V-156', '#2a1c26', 9) + [-3, 0, 3].map((x) => line(`M${x} -100V-154`, ST, 1.6)).join('') +
      g(solid('M-12 6C-16 -12 -14 -34 6 -40C28 -46 40 -24 28 -10C20 0 6 -4 8 -14', W, { inside: fill('M-20 -6C0 4 20 0 40 -20V20H-20Z', W2, 0.7) }) + line('M8 -14C10 -22 20 -22 19 -15', INK, 4.5) + [-1, 1].map((k) => solid(rr(k < 0 ? -30 : 6, k < 0 ? -20 : 2, 18, 8, 4), B, { sw: 3.4 })).join('') +
        (s.live > 0.25 ? glow(8, -26, 26, '#ffd0a0', 0.7) + fill(ell(8, -27, 6, s.idle && s.u > 0.3 && s.u < 0.37 ? 1 : 7), '#fff1d0') + fill(ell(10.5, -27, 2.6, s.idle && s.u > 0.3 && s.u < 0.37 ? 0.8 : 3.6), INK) : line('M2 -27h12', INK, 4)),
        { y: -154, r: -R0 * 0.5 + s.ant * -8 + s.str * 8 }) + tag(-26, -30, 14 - lean + sin(s.u) * 7, 11, 0.9),
      { x: hip[0], y: hip[1], r: R0 })
    const lg = (x, off, far) => { const [dx, dy] = s.walk ? step(s.u, off, 80, 22) : [0, 0]; const ft = [x + dx + (atk ? s.str * (x > 0 ? 70 : 0) : 0) + s.settle * (x > 0 ? 46 : -40), -5 + dy]; return leg([hip[0] + x * 0.2, hip[1] + 8], ft, 50, 50, 8, far ? W2 : W, { dir: s.settle > 0.3 && x > 0 ? 1 : -1, hi: far ? undefined : W3 }) + solid(`M${ft[0] - 10} ${ft[1] + 5}L${ft[0] - 6} ${ft[1] - 8}L${ft[0] + 24} ${ft[1] + 5}Z`, K, { sw: 4 }) }
    // bow arm
    let h = [shF[0] + 44 + s.idle * sin(s.u) * 4, shF[1] + 44], a = 62 + s.idle * sin(s.u) * 3 + s.walk * sin(s.u) * 10
    if (atk) { h = [lerp(h[0], shF[0] - 34, s.ant), lerp(h[1], shF[1] - 46, s.ant)]; a = s.since < -0.001 ? lerp(lerp(a, 205, smooth(s.before * 1.6)), 376, s.str) : lerp(a, 16, s.str); h = [lerp(h[0], shF[0] + 66, s.str), lerp(h[1], shF[1] + 34, s.str)] }
    if (pluck) { const k = Math.max(s.ant, s.str); h = [lerp(h[0], shF[0] + 30, k), lerp(h[1], shF[1] + 24, k)]; a = lerp(a, -70, k) }
    if (s.settle) { h = [lerp(h[0], hip[0] + 90, s.settle), lerp(h[1], -12, s.settle)]; a = lerp(a, 4, s.settle) }
    const bowS = g(line('M-26 3C30 -12 90 -12 146 0', INK, 11) + line('M-26 3C30 -12 90 -12 146 0', '#8a4a20', 4.6) + line('M-22 9H144', INK, 7) + line('M-22 9H144', ST, 3) + solid(rr(-26, -1, 20, 15, 3), '#2a1c26', { sw: 4 }) + solid(ell(146, 4, 5), ST, { sw: 3 }), { x: h[0], y: h[1], r: a })
    let h2 = [shB[0] - 22, shB[1] + 56]; if (atk) h2 = [lerp(h2[0], shB[0] + 46, s.ant), lerp(h2[1], shB[1] + 26, s.ant)]; if (pluck) { const k = s.ant; h2 = [lerp(h2[0], hip[0] + 4, k), lerp(h2[1], hip[1] - 34, k)]; h2 = [lerp(h2[0], hip[0] + 66, s.str), lerp(h2[1], hip[1] - 50, s.str)] }
    h2[1] = lerp(h2[1], -12, s.settle)
    const hand = (p, c) => solid(ell(p[0], p[1], 8), c, { sw: 4 })
    const smear = atk && s.str > 0.6 && s.since < 0.09 ? fill(`M${shF[0] - 70} ${shF[1] - 130}C${shF[0] + 90} ${shF[1] - 170} ${shF[0] + 240} ${shF[1] - 70} ${shF[0] + 214} ${shF[1] + 70}L${shF[0] + 168} ${shF[1] + 66}C${shF[0] + 184} ${shF[1] - 40} ${shF[0] + 70} ${shF[1] - 118} ${shF[0] - 62} ${shF[1] - 98}Z`, '#ffe3c4', 0.75) : ''
    const behind = pluck ? '' : limb([shB, [(shB[0] + h2[0]) / 2 - 14, (shB[1] + h2[1]) / 2], h2], 7, W2) + hand(h2, W2)
    const ahead = pluck ? limb([shB, [(shB[0] + h2[0]) / 2 + 6, (shB[1] + h2[1]) / 2 + 12], h2], 7, W) + hand(h2, W) : ''
    return behind + lg(-26, 0.5, true) + body + lg(26, 0) + ahead + smear + bowS + limb([shF, [(shF[0] + h[0]) / 2 + (atk ? -4 : 10), (shF[1] + h[1]) / 2 + 10], h], 7, W, { hi: W3 }) + hand(h, W)
  },
})

// ------------------------------------------------------------------ Dead Air
// A portable radio up on its own aerials. Still on. Nobody knows the station.
export const deadAir = {
  w: 440, h: 320, num: 12,
  draw(s) {
    const I = '#ece0c2', I2 = '#b7a578', I3 = '#fff9e6', W = '#8d5230', W2 = '#5c3018', S = '#cdd7de', S2 = '#8894a0', C = '#4fdcea', K = '#231c2b'
    const cast = s.state === 'special', stab = s.state === 'attack'
    const b = s.idle * sin(s.u) * 4 + (s.walk ? -Math.abs(sin(s.u * 2)) * 3 : 0)
    const on = s.live
    const power = cast ? smooth(s.before * 1.2) * (1 - smooth(s.after * 1.3)) : 0
    const jit = cast && s.since > -0.06 && s.since < 0.45 ? (hash(Math.floor(s.t * 24)) - 0.5) * 7 : 0
    const y = -128 + b - power * 14 + s.fall * 122 - (s.bounce || 0) * 12 + (stab ? -s.ant * 12 + s.str * 14 : 0)
    const r = s.walk * 3 + (stab ? -s.ant * 8 + s.str * 10 : 0) + s.idle * sin(s.u, 0.2) * 1.4 + jit * 0.3 + s.settle * -4
    const scale = 1 + (cast ? s.str * 0.08 : 0)
    const lg = (x, off, far, fx0) => {
      const [dx, dy] = s.walk ? step(s.u, off, 66, 24) : [0, 0]
      let ft = [fx0 + dx + s.settle * fx0 * 0.35, -3 + dy]
      if (stab && x > 0 && !far) { ft = [lerp(ft[0], 60, s.ant), lerp(ft[1], -104, s.ant)]; ft = [lerp(ft[0], 190, s.str), lerp(ft[1], -56, s.str)] }
      const hp = [x, y - 6]
      const L = 100
      const dir = x < 0 ? -1 : 1
      const dxx = ft[0] - hp[0], dyy = ft[1] - hp[1], d = Math.min(Math.hypot(dxx, dyy), L * 2 - 1), a = Math.atan2(dyy, dxx), bb = Math.acos(clamp(d / 2 / L, -1, 1))
      const k = [hp[0] + Math.cos(a - bb * dir) * L, hp[1] + Math.sin(a - bb * dir) * L]
      // telescopic: each section thinner than the last
      const seg = (p, q, w) => line(`M${p[0]} ${p[1]}L${q[0]} ${q[1]}`, INK, w + 7) + line(`M${p[0]} ${p[1]}L${q[0]} ${q[1]}`, far ? S2 : S, w)
      const m1 = [lerp(hp[0], k[0], 0.55), lerp(hp[1], k[1], 0.55)], m2 = [lerp(k[0], ft[0], 0.5), lerp(k[1], ft[1], 0.5)]
      return seg(m2, ft, 2.6) + seg(k, m2, 4.4) + seg(m1, k, 6.2) + seg(hp, m1, 8.4) + solid(ell(k[0], k[1], 5.5), far ? S2 : S, { sw: 3.4 }) + solid(ell(ft[0], ft[1], 5), far ? S2 : S, { sw: 3.4 })
    }
    const needle = s.idle ? 30 + sin(s.u) * 34 : s.walk ? 30 + sin(s.u) * 20 : cast ? 30 + sin(s.t * 3.2) * 46 : stab ? 70 : 10
    const grille = ell(-34, -44, 33)
    const cone = cast ? power * 5 * sin(s.t * 12) : s.idle * sin(s.u * 4) * 0.8
    const waves = cast && s.since >= 0 ? [0, 0.16, 0.32].map((d) => { const k = clamp((s.since - d) / 0.45); return k > 0 && k < 1 ? line(ell(-34, -44, 30 + k * 110, 30 + k * 96), C, 9 * (1 - k) + 1, 1 - k) : '' }).join('') : ''
    const ant = (x, a, l) => g(line(`M0 0V${-l * 0.5}`, INK, 12) + line(`M0 ${-l * 0.5}V${-l}`, INK, 9) + line(`M0 0V${-l * 0.5}`, S, 5) + line(`M0 ${-l * 0.5}V${-l}`, S, 2.8) + solid(ell(0, -l, 5), on > 0.3 ? C : S2, { sw: 3.4 }) + (on > 0.3 ? glow(0, -l, 18 + power * 24, C, 0.4 + power * 0.5) : ''), { x, y: -98, r: a })
    const body = g(
      ant(-60, -24 + s.idle * sin(s.u) * 4 - s.settle * 40 - power * 10, 64) + ant(58, 20 - s.idle * sin(s.u, 0.2) * 4 + s.settle * 46 + power * 12, 50) +
      line('M-40 -96C-40 -124 40 -124 40 -96', INK, 17) + line('M-40 -96C-40 -124 40 -124 40 -96', W, 9) +
      solid(rr(-88, -100, 176, 104, 20), I, { inside: fill('M-100 -26C-30 8 50 -6 100 -62V20H-100Z', I2, 0.85) + line('M-72 -84C-60 -92 -40 -92 -20 -92', I3, 6) + fill(rr(-90, -8, 180, 14, 0), W) + fill(rr(-90, 0, 180, 8, 0), W2) }) +
      solid(grille, '#3a2c3e', { inside: [0, 1, 2, 3, 4].map((i) => line(ell(-34, -44, 5 + i * 6.4 + (i < 3 ? cone : 0)), i % 2 ? '#5c4a63' : '#1d1420', 3.4)).join('') + (power ? fill(ell(-34, -44, 34), C, power * 0.35) : '') }) +
      // dial = the eye
      (on > 0.2 ? glow(44, -62, 56, C, (0.4 + power * 0.5) * on) : '') + solid(rr(8, -84, 70, 40, 9), on > 0.3 ? '#12404e' : '#2a2433', { sw: 4.5, inside: on > 0.3 ? fill(rr(8, -84, 70, 40, 9), C, 0.28 + power * 0.5) : '' }) +
      [0, 1, 2, 3, 4, 5, 6].map((i) => line(`M${16 + i * 9} ${i % 2 ? -54 : -58}V-49`, on > 0.3 ? '#d8fbff' : '#5a5068', 2.6)).join('') +
      (on > 0.3 ? solid(ell(42 + (needle - 30) * 0.5, -67, 9.5, s.idle && s.u > 0.45 && s.u < 0.52 ? 1.6 : 9.5), '#eafdff', { sw: 3 }) + fill(ell(44 + (needle - 30) * 0.5, -67, 3.6, s.idle && s.u > 0.45 && s.u < 0.52 ? 0.8 : 5), INK) : line('M18 -67H66', '#5a5068', 3)) +
      [22, 44, 66].map((x, i) => g(solid(ell(0, 0, 8.5), i === 1 ? '#d8432e' : W, { sw: 3.6 }) + line('M0 0V-6', I3, 2.6), { x, y: -26, r: i * 50 + (cast ? s.t * 200 : 0) })).join('') +
      tag(-84, -70, 10 + sin(s.u) * 8 - r, 12, 1) + waves,
      { x: jit + (stab ? s.str * 12 : 0), y: y, r, sx: scale, sy: scale, oy: -50 })
    return lg(-46, 0.25, true, -74) + lg(44, 0.75, true, 70) + body + lg(-64, 0.5, false, -126) + lg(64, 0, false, 122)
  },
}

// ------------------------------------------------------------------ Stray Mitten
export const strayMitten = {
  w: 190, h: 124, num: 0,
  draw(s) {
    const M = '#e2574c', M2 = '#9e2f2f', M3 = '#ff9a86', W = '#f7efda'
    const hop = s.walk ? -Math.abs(sin(s.u)) * 16 : s.idle * sin(s.u) * 1.5
    const sq = 1 + s.idle * sin(s.u) * 0.03 + (s.walk ? -0.08 + Math.abs(sin(s.u)) * 0.14 : 0)
    const r = s.walk * 8 - s.ant * 18 + s.str * 26 + s.settle * 84
    const th = -10 + sin(s.u) * 10 * (s.idle + s.walk) + s.ant * -20 + s.str * 20
    return g(
      solid('M-24 -18C-28 -40 -28 -78 -4 -82C22 -84 26 -44 22 -18Z', M, { sw: 4.5, inside: fill('M-30 -34C-10 -22 14 -28 30 -50V0H-30Z', M2, 0.8) + line('M-16 -52C-16 -64 -12 -72 -6 -74', M3, 4.5) + fill('M-30 -40L-22 -46L-14 -40L-6 -46L2 -40L10 -46L18 -40L26 -46V-34H-30Z', W) }) +
      g(solid('M0 6C-4 -10 8 -22 18 -20C28 -16 24 0 12 12Z', M, { sw: 4.5 }), { x: 17, y: -34, r: th }) +
      (s.live > 0.3 ? fill(ell(0, -58, 3.4, s.idle && s.u > 0.5 && s.u < 0.6 ? 0.6 : 4.4), INK) + fill(ell(12, -57, 3, s.idle && s.u > 0.5 && s.u < 0.6 ? 0.6 : 4), INK) : line('M-4 -58h7M9 -57h6', INK, 3)) +
      solid(rr(-28, -20, 54, 20, 7), W, { sw: 4.5, inside: [-18, -8, 2, 12, 22].map((x) => line(`M${x} -20V0`, '#c9b98f', 3)).join('') }),
      { y: hop - (s.bounce || 0) * 8 - s.settle * 24, x: s.str * 12 - s.settle * 34, r, sy: sq, sx: 2 - sq, oy: -4, ox: 0 })
  },
}
