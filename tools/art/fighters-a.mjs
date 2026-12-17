import { INK, MANILA, clamp, lerp, smooth, outCubic, outBack, sin, rotp, poly, rr, ell, curve, g, fill, line, solid, limb, leg, glow, tag, step, hash, clipTo } from './lib.mjs'

// ------------------------------------------------------------------ Clasp
// A velvet coin purse. The frame is the jaw.
export const clasp = {
  w: 340, h: 230, num: 1,
  draw(s) {
    const V = '#7d3b96', V2 = '#5a2672', V3 = '#a863bf', B = '#e6ad3c', B2 = '#a86d1c'
    const breathe = s.idle * sin(s.u) * 2
    const hop = s.walk ? -Math.abs(sin(s.u)) * 14 : 0
    const big = s.state === 'special'
    let open = 10 + s.idle * (4 + sin(s.u) * 3) + s.walk * 6
    open += s.ant * (big ? 58 : 30); open = lerp(open, big ? -2 : 2, s.str)
    if (s.state === 'dead') open = lerp(12, 3, s.settle)
    const lunge = s.str * (big ? 34 : 20) - s.ant * (big ? 18 : 10)
    const scale = big ? 1 + s.ant * 0.12 + s.str * 0.3 : 1
    const lean = s.walk * sin(s.u) * 5 - s.ant * 12 + s.str * 10 + s.settle * 0
    const drop = s.fall * 15 - (s.bounce || 0) * 12
    const tilt = s.settle * -14
    const teeth = (dir) => [-26, -10, 6, 22, 38].map((x, i) => solid(poly([[x - 7, 0], [x + 7, 0], [x, dir * (i % 2 ? 13 : 17)]]), '#f7ebc9', { sw: 2.6 })).join('')
    const lowerD = 'M-50 0C-66 22 -58 58 -22 62C6 65 40 64 52 46C62 30 60 14 54 0Z'
    const lower = solid(lowerD, V, { inside:
      fill('M-60 40C-30 60 30 58 66 22V80H-70Z', V2) +
      line('M-34 8C-40 24 -34 44 -22 54M-8 8C-12 26 -8 46 0 56M20 8C22 26 24 42 24 54M42 8C46 20 46 32 44 42', V2, 3.4, 0.9) +
      line('M-46 14C-48 26 -44 36 -38 44', V3, 5, 0.9) })
    const upperD = 'M-50 0C-60 -18 -42 -42 -8 -46C28 -50 58 -32 54 0Z'
    const look = s.ant * 2
    const blink = s.idle && s.u > 0.86 && s.u < 0.95 ? 0.15 : 1
    const eye = (x, y, r) => solid(ell(x, y, r), '#fdf3d8', { sw: 3.4 }) +
      (s.live > 0.3 ? fill(ell(x + 3 + look, y + 1, r * 0.5, r * 0.5 * blink), INK) + fill(ell(x + 1 + look, y - 2, r * 0.16), '#fff') : line(`M${x - 5} ${y}h10`, INK, 3.4))
    const upper = solid(upperD, V, { inside:
      fill('M-60 4V-14C-30 -8 30 -8 70 -18V10Z', V2, 0.75) +
      line('M-30 -8C-32 -20 -24 -34 -12 -40M10 -8C12 -22 10 -34 6 -42M34 -8C36 -18 34 -28 28 -38', V2, 3.2, 0.8) +
      line('M-40 -18C-34 -32 -18 -40 -2 -41', V3, 5) }) +
      solid(rr(-54, -7, 112, 10, 5), B, { sw: 4, inside: fill('M-60 -1h130v10h-130Z', B2) }) + eye(18, -27, 11) + eye(40, -22, 8.5)
    // gusset: the dark fold of lining between the two jaws
    const fan = (r) => { const pts = [[-50, 0]]; for (let i = 0; i <= 6; i++) pts.push(rotp(-50 + r * (i % 2 ? 0.86 : 1), 0, -open * i / 6, -50, 0)); return poly(pts) }
    const mouth = solid(fan(88), '#2b1030', { sw: 4, inside: fill(fan(62), '#140816') + (open > 25 ? g(solid(ell(30, -4, 13, 11), '#ffd76a', { sw: 3 }) + solid(ell(8, -5, 10, 9), '#f0b840', { sw: 3 }), { r: -open * 0.3, ox: -50 }) : '') })
    const body = g(
      (open > 6 ? mouth : '') +
      g(upper + g(teeth(1), { y: 3 }), { r: -open, ox: -50, oy: 0 }) +
      lower + g(teeth(-1), { y: -2 }) + solid(rr(-54, -4, 112, 11, 5.5), B, { sw: 4, inside: fill('M-60 2h130v10h-130Z', B2) }) +
      solid(ell(-52, 0, 8), B, { sw: 4 }) + tag(-46, 22, 12 + sin(s.u) * 8 - lean, 1, 0.8),
      { y: -76 + breathe + hop + drop, x: lunge, r: lean + tilt, sx: scale * (1 - s.idle * sin(s.u) * 0.012), sy: scale * (1 + s.idle * sin(s.u) * 0.016), oy: 60 })
    const coin = (x, off) => {
      const [dx, dy] = s.walk ? step(s.u, off, 40, 12) : [0, 0]
      const lay = s.settle
      return g(solid(ell(0, 0, 14, 14 * lerp(1, 0.35, lay)), B, { sw: 4, inside: fill('M-20 3h40v20h-40Z', B2, 0.8) }) + line(ell(0, 0, 7.5, 7.5 * lerp(1, 0.35, lay)), B2, 2.4), { x: x + dx + lunge * 0.4 + lay * (x < 0 ? -18 : 22), y: -13 + dy + lay * 8, r: s.walk ? (s.u + off) * 360 : 0 })
    }
    return coin(-24, 0.5) + body + coin(24, 0)
  },
}

// ------------------------------------------------------------------ Ten-Past
// Wind-up alarm clock. Three rings and it is done.
export const tenPast = {
  w: 260, h: 220, num: 2,
  draw(s) {
    const R = '#d63f2e', R2 = '#97241f', R3 = '#f47a5c', B = '#e6ad3c', B2 = '#a56a1c', F = '#f7edd2'
    const ringing = s.state === 'attack'
    const shake = ringing ? (s.before ** 2) * 9 * (s.since > 0.12 ? Math.max(0, 1 - s.after * 2) : 1) : 0
    const jx = (hash(Math.floor(s.t * 28)) - 0.5) * 2 * shake, jy = (hash(Math.floor(s.t * 28) + 50) - 0.5) * 2 * shake
    const bob = s.idle * sin(s.u) * 1.6 + (s.walk ? -Math.abs(sin(s.u)) * 7 : 0)
    const lean = s.walk * (sin(s.u) * 7) + (ringing ? jx * 0.8 : 0)
    const swell = 1 + (ringing ? s.before ** 3 * 0.16 * (1 - outCubic(s.after * 2.5)) + s.str * 0.18 : 0)
    const drop = s.fall * 14 - s.settle * 20 - (s.bounce || 0) * 14
    const tilt = s.settle * 74
    const bell = (x, r) => g(
      line('M0 24V6', INK, 12) + line('M0 24V6', B2, 5) +
      solid('M-26 8C-26 -16 -12 -24 0 -24C12 -24 26 -16 26 8Z', B, { inside: fill('M4 -30C22 -20 30 0 20 14H40V-30Z', B2) + line('M-17 2C-16 -8 -10 -15 -4 -17', '#ffe39a', 4.5) }) +
      solid(ell(0, -26, 4.5), B, { sw: 3.5 }), { x, y: -62, r })
    const hammer = g(line('M0 0V-34', INK, 10) + line('M0 0V-34', '#cfd6da', 4) + solid(rr(-9, -46, 18, 13, 4), '#cfd6da', { sw: 4 }), { x: 0, y: -50, r: ringing ? sin(s.t * 9) * 26 * clamp(s.before * 3) * (1 - s.after) : s.idle * sin(s.u) * 3 })
    const hot = ringing ? s.before ** 2 * (1 - s.after) : 0
    const hour = lerp(-60, -60, 0)
    const minute = ringing ? 60 + s.t * 900 * s.before : 60 + (s.idle ? Math.floor(s.u * 4) * 0 : 0)
    const hand = (a, len, w) => g(line(`M0 5V${-len}`, INK, w), { r: a })
    const dead = s.live < 0.3
    const eyes = dead
      ? line('M-19 -3l10 8M-9 -3l-10 8M9 -3l10 8M19 -3l-10 8', INK, 3.6)
      : fill(ell(-15, 3, 6, 7.5 * (s.idle && s.u > 0.8 && s.u < 0.9 ? 0.15 : 1)), INK) + fill(ell(15, 3, 6, 7.5 * (s.idle && s.u > 0.8 && s.u < 0.9 ? 0.15 : 1)), INK) + fill(ell(-13, 0, 2), '#fff') + fill(ell(17, 0, 2), '#fff')
    const mouthOpen = ringing ? clamp(s.before * 1.4) : s.walk ? 0.25 : 0.1
    const ticks = Array.from({ length: 12 }, (_, i) => { const [x1, y1] = rotp(0, -35, i * 30), [x2, y2] = rotp(0, i % 3 ? -31 : -28, i * 30); return line(`M${x1} ${y1}L${x2} ${y2}`, INK, i % 3 ? 2 : 3.6) }).join('')
    const face = solid(ell(0, 0, 40), F, { sw: 4.5, inside: fill('M-50 14C-10 36 30 30 50 -8V60H-50Z', '#d9c49a', 0.75) + (hot ? fill(ell(0, 0, 44), '#ff7a3c', hot * 0.55) : '') }) + ticks + eyes +
      (dead ? line('M-8 20q8 -6 16 0', INK, 3.6) : solid(ell(0, 20, 10, 2.5 + mouthOpen * 9), '#3a0f16', { sw: 3 })) +
      (dead ? '' : g(hand(hour, 20, 6) + hand(minute, 29, 4.5) + solid(ell(0, 0, 4), B, { sw: 2.5 }), { y: -7 }))
    const body = g(
      line('M0 -56V-50', INK, 14) + bell(-30, -24 + (ringing ? jx * 1.6 : 0)) + bell(30, 24 + (ringing ? jy * 1.6 : 0)) + hammer +
      solid(ell(0, 0, 54), R, { inside: fill('M-70 18C-20 60 40 44 60 -20V80H-70Z', R2) + line('M-44 -12C-40 -30 -26 -42 -12 -46', R3, 6) + (hot ? fill(ell(0, 0, 60), '#ffcc4d', hot * 0.4) : '') }) +
      face + tag(-48, 14, 16 - lean + sin(s.u) * 7, 2, 0.8),
      { y: -78 + bob + drop + jy, x: jx - s.settle * 36, r: lean + tilt, sx: swell, sy: swell, oy: 40 })
    const peg = (x, off) => {
      const [dx, dy] = s.walk ? step(s.u, off, 34, 12) : [0, 0]
      const spl = s.settle
      return g(line('M0 -34L0 -6', INK, 15) + line('M0 -34L0 -6', B, 7) + solid(ell(0, -5, 11, 7), B, { sw: 4, inside: fill('M-14 -4h28v10h-28Z', B2) }), { x: x + dx, y: dy + spl * 0, r: (x < 0 ? 14 : -14) + (x < 0 ? 60 : -70) * spl, oy: -2, o: 1 })
    }
    const flash = ringing && s.str > 0.2 ? glow(0, -80, 110 * s.str, '#ffd977', 0.95 * s.str) : ''
    return peg(-26, 0.5) + peg(26, 0) + flash + body
  },
}

// ------------------------------------------------------------------ Ferrule
// A rolled umbrella that aims itself. Stands on three of its own ribs.
export const ferrule = {
  w: 440, h: 310, num: 3,
  draw(s) {
    const C = '#34406f', C2 = '#222a4e', C3 = '#5a6aa6', L = '#e88a4a', S = '#cdd7de', S2 = '#8894a0', H = '#dba25a', H2 = '#97632a'
    const shot = s.state === 'attack', shove = s.state === 'special'
    const b = s.idle * sin(s.u) * 2.5
    let ang = -58 + s.idle * sin(s.u, 0.2) * 2 + s.walk * (8 + sin(s.u * 2) * 3)
    if (shot) { const aim = smooth(s.before * 2.2) * (1 - smooth((s.after - 0.35) / 0.6)); ang = lerp(-58, -4, aim) }
    if (shove) ang = lerp(lerp(-58, -30, s.ant), -8, s.str)
    ang = lerp(ang, 8, s.settle)
    const kick = shot ? s.str * 26 * (s.since > -0.02 ? 1 : 0) : 0
    const thrust = shove ? s.str * 30 - s.ant * 14 : 0
    const openAmt = shove ? s.str : 0
    const hipY = -118 + b + (s.walk ? -Math.abs(sin(s.u * 2)) * 4 : 0) + s.ant * (shot ? 10 : 4) + s.fall * 90 - (s.bounce || 0) * 12
    const px = thrust - kick * 0.6
    // canopy drawn along +x from pivot
    const w = 1 + openAmt * 3.2
    const can = `M-6 -8C20 ${-24 * w} 70 ${-26 * w} 128 ${-5 - openAmt * 46}L134 0L128 ${5 + openAmt * 46}C70 ${26 * w} 20 ${24 * w} -6 8Z`
    const folds = openAmt > 0.3
      ? line(`M0 0C40 ${-30 * openAmt} 90 ${-34 * openAmt} 130 ${-24 * openAmt}M0 0C50 ${-4} 90 ${-4} 132 0M0 0C40 ${30 * openAmt} 90 ${34 * openAmt} 130 ${24 * openAmt}`, S, 3)
      : line('M4 -6C40 -14 80 -12 126 -3M4 4C40 10 80 8 126 2', C2, 3.6) + line('M16 -13C44 -20 76 -19 104 -12', C3, 5)
    const eyeOn = s.live
    const charge = shot ? clamp(s.before * 1.3) * (s.since > 0 ? 0 : 1) : 0
    const gun = g(
      // shaft + handle behind
      line('M-64 0H-4', INK, 14) + line('M-64 0H-4', S, 6) +
      line('M-58 0H-88C-118 0 -122 36 -98 40C-88 41 -82 34 -82 27', INK, 22) + line('M-58 0H-88C-118 0 -122 36 -98 40C-88 41 -82 34 -82 27', H, 13) +
      line('M-60 -3H-88C-108 -2 -112 14 -108 26', '#f3cf92', 3.4) + solid(rr(-64, -9, 12, 18, 3), L, { sw: 3.5 }) +
      solid(can, C, { inside: fill(`M-10 2C40 6 90 4 140 0V${60 + openAmt * 60}H-10Z`, C2) + folds + (openAmt < 0.3 ? fill('M78 -30h14l-4 60h-14Z', L) + line('M86 0h1', INK, 5) : '') }) +
      // ferrule spike
      (s.since > 0.0 && shot && s.after < 0.45 ? '' : solid('M130 -5L172 -2.5L180 0L172 2.5L130 5Z', S, { sw: 4, inside: fill('M130 1h60v6h-60Z', S2) })) +
      (charge ? glow(178, 0, 12 + charge * 26, '#ffb35c', charge) : '') +
      (shot && s.since >= 0 && s.since < 0.12 ? glow(150, 0, 70, '#ffe0a0', 1) + solid(poly([[134, -10], [196, -26], [172, -5], [214, 0], [172, 5], [196, 26], [134, 10]]), '#ffe9a8', { sw: 3 }) : '') +
      // sight
      (eyeOn > 0.2 ? glow(14, -24, 24, '#ffb13d', 0.6) : '') + solid(ell(14, -24, 13), '#20182c', { sw: 4.5 }) +
      (eyeOn > 0.3 ? fill(ell(16, -24, 7.5, s.idle && s.u > 0.5 && s.u < 0.58 ? 1 : 7.5 - charge * 3), '#ffb13d') + fill(ell(18, -26, 2.2), '#fff6d6') : line('M8 -24h12', '#5a5068', 3)),
      { r: ang, x: px, y: 0 })
    const hip = [px * 0.5, hipY]
    const rib = (restX, off, far) => {
      const [dx, dy] = s.walk ? step(s.u, off, 54, 20) : [0, 0]
      const fx = restX + dx + s.settle * restX * 0.7, fy = -3 + dy
      return leg(hip, [fx, fy], 74, 74, 5, far ? S2 : S, { dir: restX < 0 ? -1 : 1 }) + solid(ell(fx, fy, 5.5), L, { sw: 3.4 })
    }
    return rib(8, 0.33, true) + g(gun, { x: 0, y: hipY - 6 }) + rib(-52, 0.66) + rib(58, 0) + solid(ell(hip[0], hip[1], 10), S, { sw: 4.5 }) + tag(hip[0] - 4, hip[1] + 6, sin(s.u) * 9 + kick * 0.8, 3, 0.85)
  },
}

// ------------------------------------------------------------------ No Such Address
// A postbag that still wants to deliver. Feet are two rubber stamps.
const envelope = (x, y, r, sc = 1, seed = 0) => g(
  solid(rr(-22, -14, 44, 28, 2), '#f7efda', { sw: 3.4, inside: fill('M-22 8h44v8h-44Z', '#d8c7a0', 0.8) + [0, 1, 2, 3, 4].map((i) => fill(`M${-24 + i * 12} 10h5l-2 5h-5Z`, i % 2 ? '#d8432e' : '#3b62a8')).join('') + line('M-22 -14L0 3L22 -14', '#a08a60', 2.6) }) +
  solid(ell(seed % 2 ? 6 : 0, 2, 4.5), '#c73a30', { sw: 2 }), { x, y, r, sx: sc, sy: sc })
export const noSuchAddress = {
  w: 340, h: 290, num: 4,
  draw(s) {
    const L = '#b9682f', L2 = '#7f411b', L3 = '#dd9454', B = '#e6ad3c'
    const atk = s.state === 'attack'
    const b = s.idle * sin(s.u) * 2 + (s.walk ? -Math.abs(sin(s.u)) * 8 : 0)
    const lean = s.walk * sin(s.u) * 5 - s.ant * 13 + s.str * 11
    const flap = clamp(s.idle * (0.1 + 0.06 * sin(s.u)) + s.walk * (0.14 + 0.1 * Math.abs(sin(s.u))) + (atk ? smooth(s.before * 2) * (1 - smooth(s.after * 1.4)) : 0) + s.settle * 0.35)
    const drop = s.fall * 34 - (s.bounce || 0) * 14
    const sq = 1 + s.idle * sin(s.u) * 0.015 + s.str * 0.05
    const body = curve([[-58, -96], [-70, -40], [-62, -4], [0, 4], [62, -4], [72, -40], [58, -96], [0, -104]], true)
    const strapArm = (side) => {
      const front = side > 0
      const sx = front ? 58 : -58, sy = -78
      const sw = s.walk ? sin(s.u, front ? 0.5 : 0) * 18 : s.idle * sin(s.u, front ? 0.1 : 0.3) * 4
      let hx = sx + (front ? 40 : -34) + sw, hy = -26
      if (atk && front) { hx = lerp(hx, sx - 10, s.ant); hy = lerp(hy, -128, s.ant); hx = lerp(hx, sx + 66, s.str); hy = lerp(hy, -84, s.str) }
      if (atk && !front) { hx = lerp(hx, sx - 46, Math.max(s.ant, s.str) * 0.8); hy = lerp(hy, -96, Math.max(s.ant, s.str) * 0.8) }
      hx = lerp(hx, sx + (front ? 50 : -44), s.settle); hy = lerp(hy, 5, s.settle)
      const mid = [(sx + hx) / 2 + (front ? 16 : -16), (sy + hy) / 2 + 6]
      return limb([[sx, sy], mid, [hx, hy]], 11, front ? L : L2, { hi: front ? L3 : undefined }) + solid(rr(hx - 9, hy - 8, 18, 16, 3), B, { sw: 4, inside: fill(rr(hx - 4, hy - 4, 8, 8, 1), INK) }) +
        (atk && front && s.ant > 0.3 ? envelope(hx + 6, hy - 14, -30, 0.9, 1) : '')
    }
    const eyes = s.live > 0.2 ? [[-26, -72, 5.5], [-8, -79, 7.5], [14, -74, 6], [33, -80, 5], [2, -66, 4]].map(([x, y, r], i) => {
      const bl = s.idle && Math.abs(s.u - (0.15 + i * 0.17)) < 0.05 ? 0.15 : 1
      return glow(x, y, r * 3, '#ffe27a', 0.55 * s.live) + fill(ell(x, y, r, r * bl), '#ffe88f') + fill(ell(x + 1.8, y, r * 0.42, r * 0.5 * bl), INK)
    }).join('') : ''
    const mailSpill = [[-30, -104, -22], [4, -110, 8], [32, -104, 26]].map(([x, y, r], i) => envelope(x, y - flap * 12 - (atk ? s.str * 6 : 0), r + sin(s.u, i * 0.3) * 4, 0.95, i)).join('')
    const bag = g(
      strapArm(-1) + mailSpill +
      solid(body, L, { inside:
        fill(curve([[-80, -10], [-20, -22], [40, -30], [80, -64], [90, 20], [-80, 20]], true), L2, 0.8) +
        fill(curve([[-62, -96], [0, -100], [62, -96], [56, -56], [0, -52], [-56, -56]], true), '#1b0f16') +
        line('M-60 -34C-58 -20 -56 -14 -52 -8', L3, 6) +
        line('M-50 -6C-20 0 20 0 50 -6', '#f0c893', 2.6, 0.9, 'stroke-dasharray="7 7"') }) + eyes +
      // flap
      g(solid(curve([[-64, -102], [0, -108], [64, -102], [66, -70], [40, -42], [0, -36], [-40, -42], [-66, -70]], true, 0.17), '#cc7a3a', { inside: fill('M-80 -62C-20 -34 40 -40 80 -80V0H-80Z', L2, 0.55) + line('M-54 -92C-30 -98 -10 -99 10 -98', L3, 5) + line('M-56 -70C-36 -50 -10 -44 0 -44C10 -44 36 -50 56 -70', '#f0c893', 2.6, 0.9, 'stroke-dasharray="7 7"') }) +
        solid(rr(-13, -58, 26, 24, 4), B, { sw: 4, inside: fill(rr(-6, -52, 12, 12, 2), L2) }),
        { sy: lerp(1, -0.62, flap), oy: -103 }) +
      strapArm(1) + tag(-56, -60, 8 - lean + sin(s.u) * 7, 4, 0.9),
      { x: s.str * 8 - s.ant * 6, y: -44 + b + drop, r: lean + s.settle * -7, sy: sq, sx: 2 - sq, oy: 0 })
    const stamp = (x, off) => {
      const [dx, dy] = s.walk ? step(s.u, off, 46, 16) : [0, 0]
      const sp = s.settle
      return g(line('M0 -46V-20', INK, 17) + line('M0 -46V-20', '#e2c28c', 9) + solid(ell(0, -24, 10, 9), '#e2c28c', { sw: 4 }) + solid(rr(-19, -18, 38, 11, 2), '#8c5a2b', { sw: 4 }) + solid(rr(-19, -8, 38, 7, 1), '#b5312f', { sw: 3.4 }),
        { x: x + dx + sp * (x < 0 ? -20 : 18), y: dy, r: sp * (x < 0 ? -82 : 82), oy: -8 })
    }
    return stamp(-28, 0.5) + stamp(30, 0) + bag
  },
}

// ------------------------------------------------------------------ Padlock Nine
// Shackle for shoulders, chain for arms. Will not let go of anything.
const chain = (pts, n, c = '#7d8792', c2 = '#b8c2ca') => {
  // sample a polyline evenly and lay links along it
  const segs = []; let tot = 0
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); tot += l }
  const at = (d) => { let i = 0; while (i < segs.length - 1 && d > segs[i]) { d -= segs[i]; i++ } const k = clamp(d / (segs[i] || 1)); return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k), (Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) * 180) / Math.PI] }
  let o = ''
  for (let i = 0; i < n; i++) { const [x, y, a] = at((tot * (i + 0.5)) / n); const L = tot / n; o += g(i % 2 ? line(`M${-L * 0.42} 0H${L * 0.42}`, INK, 12) + line(`M${-L * 0.42} 0H${L * 0.42}`, c2, 5) : line(rr(-L * 0.62, -8, L * 1.24, 16, 8), INK, 12) + line(rr(-L * 0.62, -8, L * 1.24, 16, 8), c, 5.5), { x, y, r: a }) }
  return o
}
const bez = (a, b, c, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = 1 - t; return [q * q * a[0] + 2 * q * t * b[0] + t * t * c[0], q * q * a[1] + 2 * q * t * b[1] + t * t * c[1]] })
export const padlockNine = {
  w: 560, h: 320, num: 5,
  draw(s) {
    const B = '#cf8d2e', B2 = '#8a5317', B3 = '#f3c068', S = '#93a0ab', S2 = '#5d6872'
    const slam = s.state === 'special', swing = s.state === 'attack'
    const b = s.idle * sin(s.u) * 2.4 + (s.walk ? -Math.abs(sin(s.u)) * 6 : 0)
    const jump = slam ? -Math.sin(clamp(s.t / s.hits[0]) * Math.PI) * 46 * (s.t < s.hits[0] ? 1 : 0) : 0
    const lean = s.walk * sin(s.u) * 4 + (swing ? -s.ant * 16 + s.str * 15 : 0) + (slam ? -s.ant * 18 + s.str * 20 : 0)
    const drop = s.fall * 34 - (s.bounce || 0) * 10
    const lift = slam ? s.ant * 30 - s.str * 4 : s.idle * (2 + sin(s.u) * 2)
    const eye = s.live
    const shackle = `M-44 ${-104 - lift}V${-142 - lift}C-44 ${-206 - lift} 44 ${-206 - lift} 44 ${-142 - lift}V${-104 - lift}`
    const body = rr(-70, -118, 140, 122, 22)
    const shoulderF = [60, -70], shoulderB = [-58, -70]
    // weight end of the front chain
    let w = [96 + s.walk * sin(s.u) * 12, -6 - Math.max(0, s.walk * sin(s.u, 0.2)) * 6], ctrl = [104, -70]
    if (swing) {
      const a = [-70, -190], c = [196, -44]
      w = [lerp(w[0], a[0], s.ant), lerp(w[1], a[1], s.ant)]; ctrl = [lerp(104, 10, s.ant), lerp(-70, -200, s.ant)]
      if (s.str > 0) { w = [lerp(w[0], c[0], s.str), lerp(w[1], c[1], s.str)]; ctrl = [lerp(ctrl[0], 140, s.str), lerp(ctrl[1], -120, s.str)] }
    }
    if (slam) { const k = Math.max(s.ant, s.str); w = [lerp(w[0], 110, k), lerp(w[1], s.ant > s.str ? -150 : -8, k)]; ctrl = [130, -100] }
    const by = -44 + b + drop + jump
    w[1] = Math.min(w[1], -by - 16)
    const weight = (x, y) => g(solid(ell(0, 0, 25), S2, { inside: fill('M-30 6C0 20 20 10 30 -8V40H-30Z', '#3e4750') + line('M-15 -8C-12 -15 -6 -18 0 -19', '#c6d0d7', 5) }) + [0, 60, 120, 180, 240, 300].map((a) => { const [px, py] = rotp(0, -25, a + 15); return solid(ell(px, py, 4.5), S, { sw: 3 }) }).join(''), { x, y })
    const smear = swing && s.str > 0.55 && s.since < 0.07 ? fill('M-60 -200C60 -260 190 -190 214 -40L176 -36C160 -150 60 -206 -52 -178Z', '#fff3cf', 0.55) : ''
    const frontArm = chain(bez(shoulderF, ctrl, w), 7) + weight(w[0], w[1])
    const backW = [-92 - s.walk * sin(s.u) * 12 - (swing ? s.str * 24 : 0) - s.settle * 14, -8]
    const backArm = chain(bez(shoulderB, [-112, -60], [backW[0], Math.min(backW[1], -by - 8)]), 5, S2, '#8c98a2')
    const brow = s.ant * 8 + s.str * 4
    const lock = g(
      backArm +
      line(shackle, INK, 32) + line(shackle, S, 22) + line(`M-48 ${-104 - lift}V${-142 - lift}C-48 ${-176 - lift} -28 ${-194 - lift} -6 ${-196 - lift}`, '#dce4ea', 5) + line(`M46 ${-104 - lift}V${-142 - lift}C46 ${-158 - lift} 42 ${-172 - lift} 34 ${-180 - lift}`, S2, 6) +
      solid(body, B, { inside:
        fill('M-80 -40C-20 -6 50 -30 80 -90V20H-80Z', B2, 0.85) + fill(rr(-70, -118, 140, 20, 0), B2, 0.65) + line('M-56 -88V-40', B3, 7) + line('M-56 -28V-24', B3, 7) +
        line(rr(-58, -92, 116, 84, 12), B2, 3.4) }) +
      [[-52, -84], [52, -84], [-52, -14], [52, -14]].map(([x, y]) => solid(ell(x, y, 6), S, { sw: 3 })).join('') +
      // keyhole face
      (eye > 0.1 ? glow(8, -58, 52, '#ff6a3d', (0.55 + s.ant * 0.4) * eye) : '') +
      solid('M8 -84A19 19 0 0 1 20 -50L27 -20H-11L-4 -50A19 19 0 0 1 8 -84Z', '#1a0d14', { sw: 4.5 }) +
      (eye > 0.3 ? fill(ell(10, -65, 10, s.idle && s.u > 0.62 && s.u < 0.7 ? 1.5 : 10), '#ff6a3d') + fill(ell(13, -65, 4, 5), '#ffe9a8') : '') +
      line(`M-16 ${-92 + brow}L10 ${-88 + brow * 0.2}M34 ${-92 + brow * 0.6}L16 ${-88 + brow * 0.2}`, INK, 7) +
      tag(-42, -110, 14 - lean + sin(s.u) * 5, 5, 1) + smear + frontArm,
      { y: by, r: lean + s.settle * 5, x: swing ? s.str * 22 - s.ant * 10 : slam ? s.str * 30 : 0, sy: slam ? 1 - s.str * 0.08 : 1 })
    const foot = (x, off) => {
      const [dx, dy] = s.walk ? step(s.u, off, 46, 14) : [0, 0]
      const j = jump * 0.9
      return g(line('M0 -48V-16', INK, 30) + line('M0 -48V-16', S2, 20) + solid('M-22 0V-16C-22 -24 22 -26 26 -12V0Z', S, { inside: fill('M-30 -6h70v10h-70Z', S2) }), { x: x + dx + (slam ? s.str * 22 : 0), y: dy + j, sy: lerp(1, 0.35, s.settle), oy: 0 })
    }
    return foot(-34, 0.5) + foot(36, 0) + lock
  },
}

// ------------------------------------------------------------------ Spare Key
// Opens the one lock it ran away from. Fast, sharp, jangling.
export const spareKey = {
  w: 480, h: 320, num: 6,
  draw(s) {
    const N = '#bccad1', N2 = '#7c8d97', N3 = '#f2f8fa', O = '#ef7f3a', O2 = '#b04f1a', T = '#58d8b8'
    const stab = s.state === 'attack', jing = s.state === 'special'
    const b = s.idle * sin(s.u) * 3 + (s.walk ? -Math.abs(sin(s.u)) * 12 : 0)
    const lean = 6 + s.walk * 16 - s.ant * 16 + s.str * 20 * (stab ? 1 : 0) + s.idle * sin(s.u, 0.15) * 2
    const hip = [s.str * 26 * (stab ? 1 : 0) - s.ant * 10, -92 + b + s.ant * 10 + s.fall * 66 - (s.bounce || 0) * 12]
    const spin = jing ? smooth(s.u) * 360 : 0
    const eye = s.live
    // a flat office-key bow with a loose split ring through the top hole
    const split = g(line(ell(0, -20, 19, 22), INK, 11) + line(ell(0, -20, 19, 22), O, 4.6), { x: 0, y: -34, r: sin(s.u, 0.3) * 8 - s.walk * 24 - s.str * 18 + s.ant * 16 })
    const bow = split + solid('M-30 -40H30Q40 -40 45 -31L54 -8Q57 0 53 8L40 30Q36 37 27 37H-27Q-36 37 -40 30L-53 8Q-57 0 -54 -8L-45 -31Q-40 -40 -30 -40Z', N, { inside: fill('M-70 16C-20 34 30 20 70 -20V50H-70Z', N2) + line('M-44 -8L-36 -28Q-34 -32 -28 -32H-10', N3, 5.5) }) +
      solid(ell(0, -32, 5), INK, { sw: 2 }) + solid(ell(0, 0, 23), '#16323a', { sw: 4.5 })
    const eyeball = eye > 0.2
      ? glow(0, 0, 34, T, 0.5 * eye) + fill(ell(0, 0, 13, s.idle && s.u > 0.3 && s.u < 0.38 ? 1.5 : 13), '#eafff8') + fill(ell(4 + s.str * 2, 0, 6.5, s.idle && s.u > 0.3 && s.u < 0.38 ? 1 : 7.5), '#0f3d3a') + fill(ell(6, -3, 2), '#fff')
      : ''
    const ribbon = (k) => { const f1 = sin(s.u, k), f2 = sin(s.u, k + 0.2); const back = s.walk * 22 + s.str * 20; return curve([[-4, -64 + k * 8], [-26 - back * 0.5, -58 + f1 * 6 + k * 18], [-48 - back, -46 + f2 * 10 + k * 22]], false) }
    const scarf = s.settle < 0.9 ? [0, 0.5].map((k) => line(ribbon(k), INK, 19) + line(ribbon(k), k ? O2 : O, 11)).join('') : ''
    const shaft = rr(-11, -70, 22, 96, 5)
    const bits = 'M8 -6H34V4H24V12H36V24H8Z'
    const torso = g(
      scarf +
      solid(bits, N, { inside: fill('M8 14h30v12h-30Z', N2) }) +
      solid(shaft, N, { inside: fill('M2 -80h14v120h-14Z', N2) + line('M-6 -60V14', N3, 4) }) +
      solid(rr(-16, -76, 32, 12, 4), N, { sw: 4 }) + g(bow + eyeball, { y: -108 }) +
      solid(rr(-18, -70, 36, 15, 7), O, { sw: 4.5, inside: fill('M-20 -62h40v10h-40Z', O2) }) +
      tag(-14, -58, 18 + sin(s.u) * 9 - lean, 6, 0.85),
      { x: hip[0], y: hip[1], r: lean + s.settle * 66, ox: 0, oy: 20 })
    // arm: a ring with two smaller keys used as blades
    const sh = rotp(0, -46, lean, 0, 20).map((v, i) => v + hip[i])
    const arm = (front) => {
      const n = stab ? s.hitN + (s.ant > 0.1 ? 1 : 0) : 0
      const lead = front ? n % 2 === 0 : n % 2 === 1
      let h = front ? [sh[0] + 44, sh[1] + 26 + s.idle * sin(s.u, 0.1) * 4] : [sh[0] - 30, sh[1] + 34]
      let a = front ? -18 : 150
      if (s.walk) { h = front ? [sh[0] + 24 + sin(s.u) * 22, sh[1] + 34] : [sh[0] - 12 - sin(s.u) * 22, sh[1] + 34]; a = front ? 20 : 160 }
      if (stab) { const k = lead ? s.str : 0, an = lead ? s.ant : 0; h = [lerp(h[0], sh[0] - 26, an), lerp(h[1], sh[1] - 6, an)]; a = lerp(a, -20, an); h = [lerp(h[0], sh[0] + 84, k), lerp(h[1], sh[1] + (front ? 10 : -6), k)]; a = lerp(a, 4, k) }
      if (jing) { const q = s.t * 5; h = [sh[0] + Math.cos(q + (front ? 0 : 3.1)) * 50, sh[1] - 12 + Math.sin(q + (front ? 0 : 3.1)) * 34]; a = q * 57 + (front ? 0 : 180) }
      if (s.settle) { h = [lerp(h[0], hip[0] + (front ? 110 : -60), s.settle), lerp(h[1], -10, s.settle)]; a = lerp(a, front ? 10 : 170, s.settle) }
      const blade = g(solid('M6 -6H62L72 0L62 6H52V16H44V6H36V13H28V6H6Z', front ? N3 : N, { sw: 4, inside: fill('M0 1h80v20h-80Z', N2, 0.8) }) + line(ell(0, 0, 11), INK, 12) + line(ell(0, 0, 11), front ? N : N2, 5), { x: h[0], y: h[1], r: a })
      const sm = stab && lead && s.str > 0.7 ? fill(`M${h[0] - 40} ${h[1] - 9}L${h[0] + 88} ${h[1] + 3}L${h[0] - 40} ${h[1] + 12}Z`, '#e8fff7', 0.6) : ''
      return limb([sh, [(sh[0] + h[0]) / 2 + (front ? 4 : -8), (sh[1] + h[1]) / 2 + 12], h], 6, front ? N : N2) + sm + blade
    }
    const lg = (x, off, far) => {
      const [dx, dy] = s.walk ? step(s.u, off, 84, 26) : [0, 0]
      const sp = s.settle
      const ft = [x + dx + (stab ? s.str * (x > 0 ? 34 : 0) : 0) + sp * (x > 0 ? 40 : -50), -6 + dy]
      return leg([hip[0], hip[1] + 14], ft, 46, 46, 7, far ? N2 : N, { dir: s.settle > 0.3 && x > 0 ? 1 : -1 }) + solid(`M${ft[0] - 11} ${ft[1] + 6}C${ft[0] - 12} ${ft[1] - 8} ${ft[0] + 8} ${ft[1] - 8} ${ft[0] + 20} ${ft[1] + 6}Z`, far ? O2 : O, { sw: 4 })
    }
    const ringFx = jing ? line(ell(hip[0], hip[1] - 60, 70 + s.u * 40, 60 + s.u * 34), T, 5 * (1 - s.u) + 1, (1 - s.u) * 0.9) : ''
    return g(arm(false) + lg(-22, 0.5, true) + ringFx + torso + lg(24, 0, false) + arm(true), { sx: 1 })
  },
}
