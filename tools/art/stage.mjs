// Draws the platform backdrop. World is 1600x900; art spans x -200..1800 so the camera can drift.
import sharp from 'sharp'
import { Resvg } from '@resvg/resvg-js'
import { mkdirSync, statSync } from 'node:fs'
import { INK, hash, lerp, rr, ell, poly, curve, g, fill, line, solid, glow, grad, resetIds } from './lib.mjs'

const root = new URL('../../', import.meta.url).pathname
mkdirSync(root + 'public/stage', { recursive: true })
resetIds()
const X0 = -200, W = 2000, H = 900, FLOOR = 672
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('')

// --- glazed brick wall
let wall = fill(rr(X0, 0, W, FLOOR + 10, 0), '#1c4a42')
for (let r = 0; r * 28 < FLOOR; r++) for (let c = -1; c < 33; c++) {
  const x = X0 + c * 66 + (r % 2 ? 33 : 0), y = r * 28, n = hash(r * 41 + c * 7.3)
  const depth = y / FLOOR
  let col = mix('#3f8b79', '#2b6658', depth * 0.9 + (n - 0.5) * 0.35)
  if (r === 5) col = mix('#ece0bd', '#cdbb8b', n)
  if (r === 6) col = mix('#8c2f38', '#702430', n)
  if (r >= 21) col = mix('#24564b', '#1b443c', n)
  if (n > 0.985 && r > 7) col = '#1f4e45'
  wall += fill(rr(x + 1.5, y + 1.5, 63, 25, 3), col) + line(`M${x + 6} ${y + 5}H${x + 44 + n * 14}`, '#ffffff', 2.2, r === 5 ? 0.4 : 0.13) + line(`M${x + 5} ${y + 25}H${x + 61}`, '#08231f', 2, 0.28)
}
// --- vault and pipework
let vault = fill(`M${X0} 0H${X0 + W}V58H${X0}Z`, '#152a2c')
for (let i = 0; i < 11; i++) { const x = X0 + i * 200; vault += solid(`M${x - 26} 0H${x + 26}L${x + 16} 70H${x - 16}Z`, '#22393a', { sw: 4, inside: fill(`M${x + 4} 0H${x + 40}V80H${x + 4}Z`, '#182c2e') }) + fill(ell(x, 18, 4), '#4a6260') + fill(ell(x, 44, 4), '#4a6260') }
vault += line(`M${X0} 84H${X0 + W}`, INK, 20) + line(`M${X0} 84H${X0 + W}`, '#a8552f', 12) + line(`M${X0} 80H${X0 + W}`, '#d98a58', 3) + line(`M${X0} 108H${X0 + W}`, INK, 13) + line(`M${X0} 108H${X0 + W}`, '#5b7a78', 6)
for (let i = 0; i < 9; i++) vault += solid(rr(X0 + 110 + i * 240, 72, 22, 44, 4), '#7d8a88', { sw: 4 })

// --- columns
const column = (x) => solid(rr(x - 34, 150, 68, 24, 5), '#d8c48e', { sw: 5 }) + solid(rr(x - 22, 174, 44, 446, 0), '#b8442f', { sw: 5, inside: fill(rr(x + 4, 160, 30, 500, 0), '#7e2a22') + line(`M${x - 13} 190V610`, '#e8795c', 5) }) + solid(rr(x - 32, 612, 64, 26, 4), '#d8c48e', { sw: 5 }) + solid(rr(x - 40, 636, 80, 44, 5), '#8c2f26', { sw: 5, inside: fill(rr(x, 630, 50, 60, 0), '#64201b') }) +
  [230, 330, 430, 530].map((y) => solid(ell(x, y, 5), '#d8c48e', { sw: 3 })).join('')

// --- lost property hatch: shelves of things nobody came back for
const item = (x, y, k) => {
  const c = ['#b8404a', '#3f7cb0', '#e3b05c', '#7d3b96', '#8fbf7a', '#e88a4a', '#cdd7de'][Math.floor(hash(k) * 7)]
  const t = k % 7
  if (t === 0) return solid(rr(x, y - 34, 46, 34, 5), c, { sw: 3.5 }) + line(`M${x + 14} ${y - 34}v-7h18v7`, INK, 4)
  if (t === 1) return solid(curve([[x + 4, y], [x, y - 22], [x + 18, y - 40], [x + 36, y - 22], [x + 32, y]], true), c, { sw: 3.5 })
  if (t === 2) return line(`M${x + 10} ${y - 2}L${x + 30} ${y - 46}`, INK, 11) + line(`M${x + 10} ${y - 2}L${x + 30} ${y - 46}`, c, 5)
  if (t === 3) return solid(rr(x + 4, y - 22, 34, 22, 2), c, { sw: 3.5 }) + solid(rr(x + 8, y - 38, 28, 16, 2), '#f0e2bf', { sw: 3.5 })
  if (t === 4) return solid(ell(x + 20, y - 18, 18), c, { sw: 3.5 }) + solid(ell(x + 20, y - 18, 8), '#f0e2bf', { sw: 3 })
  if (t === 5) return solid(`M${x} ${y}C${x} ${y - 18} ${x + 12} ${y - 30} ${x + 22} ${y - 30}C${x + 34} ${y - 30} ${x + 44} ${y - 18} ${x + 44} ${y}Z`, c, { sw: 3.5 })
  return solid(rr(x + 12, y - 44, 18, 44, 6), c, { sw: 3.5 })
}
const hx = 590, hw = 420, hy = 250, hh = 290
let hatch = solid(rr(hx - 22, hy - 22, hw + 44, hh + 34, 8), '#5c3a22', { sw: 6, inside: line(`M${hx - 12} ${hy - 12}H${hx + hw + 12}`, '#8d6036', 6) })
const lit = grad('#ffd98f', '#b8743a')
hatch += lit.def + solid(rr(hx, hy, hw, hh, 0), '#c98d4a', { sw: 5, inside: fill(rr(hx, hy, hw, hh, 0), lit.ref) })
for (const [i, sy] of [hy + 92, hy + 176, hy + 260].entries()) {
  for (let k = 0; k < 7; k++) hatch += item(hx + 12 + k * 58, sy - 3, i * 9 + k + 3)
  hatch += solid(rr(hx, sy - 3, hw, 12, 0), '#6b4426', { sw: 4 })
}
// grille
for (let i = 1; i < 12; i++) hatch += line(`M${hx + i * 35} ${hy}V${hy + hh}`, '#2a1c1a', 2.6, 0.55)
hatch += solid(rr(hx - 4, hy, hw + 8, 40, 0), '#7d8a88', { sw: 5, inside: [0, 1, 2, 3].map((i) => fill(rr(hx - 10, hy + i * 11, hw + 20, 4, 0), '#57645f')).join('') })
hatch += solid(rr(hx - 44, hy + hh, hw + 88, 26, 4), '#8d5c34', { sw: 6, inside: fill(rr(hx - 50, hy + hh + 14, hw + 100, 20, 0), '#5c3a22') + line(`M${hx - 34} ${hy + hh + 7}H${hx + 200}`, '#c08a52', 4) })
hatch += solid(`M${hx + hw - 60} ${hy + hh}C${hx + hw - 62} ${hy + hh - 24} ${hx + hw - 14} ${hy + hh - 24} ${hx + hw - 16} ${hy + hh}Z`, '#e6ad3c', { sw: 4 }) + solid(ell(hx + hw - 38, hy + hh - 23, 4.5), '#e6ad3c', { sw: 3 })

// --- posters, invented
const frame = (x, y, w, h, inner, bg) => solid(rr(x - 10, y - 10, w + 20, h + 20, 3), '#3a2a24', { sw: 5 }) + solid(rr(x, y, w, h, 0), bg, { sw: 3, inside: inner })
const posters =
  frame(268, 262, 150, 214, fill(`M268 420Q343 372 418 420V480H268Z`, '#2c4f7c') + fill(ell(343, 372, 40), '#f0bd2c') + fill('M268 440Q330 408 418 448V480H268Z', '#1b3557') + line('M290 284H396M290 298H370', '#f7efda', 7), '#d9663e') +
  frame(1556, 262, 150, 214, [0, 1, 2, 3].map((i) => line(ell(1631, 380, 18 + i * 18), i % 2 ? '#c73a4e' : '#f7efda', 9)).join(''), '#f0bd2c') +
  frame(-96, 262, 150, 214, [0, 1, 2, 3, 4].map((i) => fill(rr(-96 + i * 30, 300 + (i % 2) * 34, 22, 190, 0), i % 2 ? '#1b3557' : '#c73a4e')).join('') + line('M-76 282H30', '#1b3557', 7), '#ece0bd')

// --- bench and bin
const bench = (x) => solid(rr(x + 14, 606, 12, 66, 0), '#2c3436', { sw: 4 }) + solid(rr(x + 184, 606, 12, 66, 0), '#2c3436', { sw: 4 }) + [528, 552].map((y) => solid(rr(x, y, 210, 17, 4), '#b9713a', { sw: 4.5, inside: fill(rr(x, y + 10, 210, 10, 0), '#86491f') })).join('') + solid(rr(x - 6, 590, 222, 18, 4), '#cf8548', { sw: 4.5, inside: fill(rr(x - 6, 600, 222, 10, 0), '#86491f') })
// --- floor
const fl = grad('#a79c86', '#7c7364')
let floor = fl.def + fill(rr(X0, FLOOR, W, 160, 0), fl.ref) + line(`M${X0} ${FLOOR}H${X0 + W}`, INK, 6)
for (let i = -14; i <= 14; i++) floor += line(`M${800 + i * 92} ${FLOOR + 3}L${800 + i * 152} ${FLOOR + 130}`, '#5f5749', 2.6, 0.55)
for (const y of [694, 724, 764]) floor += line(`M${X0} ${y}H${X0 + W}`, '#5f5749', 2.6, 0.5)
for (let i = 0; i < 60; i++) floor += fill(ell(X0 + hash(i) * W, FLOOR + 12 + hash(i + 99) * 110, 4 + hash(i + 7) * 22, 1.6 + hash(i + 3) * 2.6), hash(i + 5) > 0.5 ? '#6d6455' : '#c2b79f', 0.35)
for (const x of [130, 480, 800, 1120, 1470]) floor += `<g transform="translate(${x} 738) scale(1 .22)">${glow(0, 0, 250, '#ffe9b0', 0.5)}</g>`
floor += solid(rr(X0 - 10, 796, W + 20, 22, 0), '#f0bd2c', { sw: 4 }) + Array.from({ length: 52 }, (_, i) => fill(poly([[X0 + i * 40, 798], [X0 + i * 40 + 18, 798], [X0 + i * 40 + 6, 816], [X0 + i * 40 - 12, 816]]), INK)).join('') +
  solid(rr(X0 - 10, 818, W + 20, 26, 0), '#d9cfb8', { sw: 4, inside: fill(rr(X0, 832, W, 20, 0), '#9b917c') }) +
  fill(rr(X0, 844, W, 60, 0), '#130f18') + Array.from({ length: 30 }, (_, i) => fill(rr(X0 + i * 72, 876, 46, 12, 1), '#33262a')).join('') + line(`M${X0} 872H${X0 + W}`, '#8894a0', 7) + line(`M${X0} 869H${X0 + W}`, '#dfe7ec', 2)

// --- lamps
const lamp = (x) => glow(x, 172, 330, '#ffe3a0', 0.5) + line(`M${x} 60V136`, INK, 8) + solid(`M${x - 44} 170C${x - 40} 138 ${x - 14} 132 ${x} 132C${x + 14} 132 ${x + 40} 138 ${x + 44} 170Z`, '#2f6b5e', { sw: 5, inside: line(`M${x - 30} 160C${x - 26} 148 ${x - 16} 143 ${x - 6} 142`, '#7fc4b0', 4) }) + solid(`M${x - 24} 172H${x + 24}C${x + 20} 190 ${x - 20} 190 ${x - 24} 172Z`, '#fff3c9', { sw: 4 })
const shade = grad('#081a1a', '#081a1a')
const vign = `<linearGradient id="vg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06151a" stop-opacity=".55"/><stop offset=".3" stop-color="#06151a" stop-opacity="0"/><stop offset="1" stop-color="#06151a" stop-opacity="0"/></linearGradient>`
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="1350" viewBox="${X0} 0 ${W} ${H}">${inner}</svg>`
const save = async (name, s, q) => {
  const r = new Resvg(s).render(), d = Buffer.from(r.pixels)
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a && a < 255) for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, Math.round((d[i + k] * 255) / a)) }
  await sharp(d, { raw: { width: r.width, height: r.height, channels: 4 } }).webp({ quality: q }).toFile(root + `public/stage/${name}.webp`)
  console.log(name, (statSync(root + `public/stage/${name}.webp`).size / 1024).toFixed(0), 'KB')
}
await save('platform', svg(wall + posters + hatch + bench(310) + bench(1090) + column(150) + column(1450) + vault + `<defs>${vign}</defs>` + fill(rr(X0, 0, W, FLOOR, 0), 'url(#vg)') + lamp(480) + lamp(1120) + lamp(130 - 280) + lamp(1750) + floor), 78)

// the roof, only seen in tall frames: continues upward from y = 0
const UP = 700
const night = grad('#16324a', '#2a5a78'), dim = grad('#0a1618', '#152a2c')
let roof = dim.def + night.def + fill(rr(X0, -UP, W, UP + 4, 0), dim.ref)
for (let i = 0; i < 10; i++) {
  const x = X0 + i * 200
  const arch = `M${x + 34} -96V-470C${x + 34} -580 ${x + 166} -580 ${x + 166} -470V-96Z`
  let stars = ''
  for (let k = 0; k < 9; k++) stars += fill(ell(x + 40 + hash(i * 31 + k) * 120, -540 + hash(i * 17 + k + 50) * 420, 1.4 + hash(k + i) * 1.8), '#dfeef5', 0.35 + hash(k * 3 + i) * 0.5)
  if (i === 6) stars += glow(x + 92, -420, 90, '#f7efda', 0.5) + fill(ell(x + 92, -420, 30), '#f7efda') + fill(ell(x + 104, -428, 26), '#1d3f59')
  roof += solid(arch, '#1d3f59', { sw: 8, ink: '#22393a', inside: fill(arch, night.ref) + stars }) + line(`M${x + 100} -552V-96M${x + 34} -226H${x + 166}M${x + 34} -356H${x + 166}M${x + 34} -476H${x + 166}`, '#22393a', 6)
}
for (let i = 0; i < 11; i++) { const x = X0 + i * 200; roof += solid(rr(x - 22, -UP - 10, 44, UP + 20, 0), '#22393a', { sw: 4, inside: fill(rr(x + 4, -UP - 10, 30, UP + 20, 0), '#182c2e') }) + [-60, -180, -300, -420, -540, -660].map((y) => fill(ell(x, y, 4), '#4a6260')).join('') }
roof += solid(rr(X0 - 10, -66, W + 20, 34, 0), '#2a4546', { sw: 5 }) + Array.from({ length: 41 }, (_, i) => fill(ell(X0 + i * 50, -49, 4), '#4a6260')).join('')
const upper = `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="840" viewBox="${X0} ${-UP} ${W} ${UP}">${roof}</svg>`

await save('roof', upper, 72)

// foreground silhouettes, only in the bottom corners
const front = g(solid(rr(-190, 800, 210, 130, 14), '#1a1622', { sw: 0 }) + fill(rr(-120, 742, 120, 70, 10), '#1a1622') + line('M-90 742v-22h60v22', '#1a1622', 10) + line('M30 900L64 760', '#1a1622', 12) + fill(ell(72, 890, 26), '#1a1622')) +
  g(fill(rr(1590, 780, 230, 140, 14), '#1a1622') + fill(ell(1660, 770, 44, 34), '#1a1622') + line('M1570 900V700C1570 676 1604 676 1604 700', '#1a1622', 10))
await save('front', `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="675" viewBox="${X0} 0 ${W} ${H}"><filter id="b"><feGaussianBlur stdDeviation="3"/></filter><g filter="url(#b)">${front}</g></svg>`, 60)
