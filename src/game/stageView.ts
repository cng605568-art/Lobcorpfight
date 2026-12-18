import { ARENA, type Battle } from '../engine/battle'
import { DAMAGE } from '../engine/fighters'
import type { Alarm, BattleEvent, Clip, DamageType, Projectile, Unit } from '../engine/types'
import { audio } from './audio'
import { clipBox, sprites } from './sprites'

/** World is 1600x900. Feet rest on this line. */
const FLOOR = 742
const BOTTOM = 852
const MAX_NUMBERS = 36
const calm = matchMedia('(prefers-reduced-motion: reduce)')

interface Actor { root: HTMLDivElement; flip: HTMLDivElement; img: HTMLImageElement; bar: HTMLDivElement; fill: HTMLDivElement; aura: HTMLDivElement; zzz: HTMLDivElement; sprite: string; clip: Clip | ''; seq: number; speed: number; once: string | null; beam: HTMLDivElement | null; dir: number }

const el = (cls: string, parent?: HTMLElement) => { const d = document.createElement('div'); d.className = cls; parent?.append(d); return d }
const px = (n: number) => `${n.toFixed(1)}px`

const star = (points: number, inner: number) => {
  const p: string[] = []
  for (let i = 0; i < points * 2; i++) { const r = i % 2 ? inner : 50, a = (i / (points * 2)) * Math.PI * 2; p.push(`${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`) }
  return p.join(' ')
}
const STAR8 = star(8, 22), STAR12 = star(12, 32)
const INK = '#1b1322'

const PROJECTILE: Record<Projectile['kind'], string> = {
  bolt: `<svg viewBox="0 0 190 28" width="190" height="28"><path d="M0 14L120 5V23Z" fill="#ffd9a0" opacity=".75"/><path d="M96 7L164 10L188 14L164 18L96 21Z" fill="#e6eef3" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></svg>`,
  letter: `<svg viewBox="0 0 52 36" width="52" height="36"><path d="M3 3h46v30H3z" fill="#f7efda" stroke="${INK}" stroke-width="4"/><path d="M3 3l23 17L49 3" fill="none" stroke="${INK}" stroke-width="3"/><path d="M8 29h8M22 29h8M36 29h8" stroke="#d8432e" stroke-width="4"/><circle cx="26" cy="20" r="5" fill="#62a88a" stroke="${INK}" stroke-width="2"/></svg>`,
  slide: `<svg viewBox="0 0 92 46" width="92" height="46"><path d="M0 23L54 6V40Z" fill="#ffe169" opacity=".5"/><rect x="46" y="3" width="40" height="40" rx="4" fill="#f7efda" stroke="${INK}" stroke-width="4"/><rect x="55" y="12" width="22" height="22" fill="#ffe169" stroke="${INK}" stroke-width="3"/></svg>`,
  note: `<svg viewBox="0 0 84 40" width="84" height="40"><path d="M2 20q10-16 20 0t20 0 20 0" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M2 20q10-16 20 0t20 0 20 0" fill="none" stroke="#ffe169" stroke-width="4.5" stroke-linecap="round"/><path d="M62 10l18 10-18 10z" fill="#ffe169" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></svg>`,
}

/** Keeps the DOM stage in step with a Battle. All movement is CSS transforms on real <img> elements. */
export class StageView {
  private world: HTMLDivElement
  private actorsEl: HTMLDivElement
  private fxEl: HTMLDivElement
  private front: HTMLImageElement
  private board: HTMLDivElement
  private actors = new Map<number, Actor>()
  private shots = new Map<number, HTMLDivElement>()
  private cam = { x: 800, w: 1500, shake: 0 }
  private size = { w: 1, h: 1 }
  private ro: ResizeObserver
  private numbers = 0
  speed = 1
  showBars = false
  showNumbers = true

  constructor(private root: HTMLElement) {
    this.world = el('world', root)
    const back = new Image(); back.src = '/stage/platform.webp'; back.className = 'backdrop'; back.alt = ''; back.draggable = false
    this.world.append(back)
    const roof = new Image(); roof.src = '/stage/roof.webp'; roof.className = 'roof'; roof.alt = ''; roof.draggable = false; roof.loading = 'lazy'
    this.world.append(roof); el('pit', this.world)
    el('wall-sign', this.world).textContent = 'Lost property'
    this.board = el('board', this.world)
    this.actorsEl = el('layer', this.world)
    this.fxEl = el('layer', this.world)
    this.front = new Image(); this.front.src = '/stage/front.webp'; this.front.className = 'front'; this.front.alt = ''; this.front.draggable = false
    root.append(this.front)
    el('alarm-light', root)
    this.ro = new ResizeObserver(() => { this.size = { w: root.clientWidth || 1, h: root.clientHeight || 1 } })
    this.ro.observe(root)
    this.size = { w: root.clientWidth || 1, h: root.clientHeight || 1 }
  }

  destroy() { this.ro.disconnect(); this.reset(); this.root.replaceChildren() }
  setAlarm(a: Alarm) { this.root.dataset.alarm = String(a) }
  setBoard(lines: [string, string, string]) {
    this.board.replaceChildren(...lines.map((t, i) => { const d = document.createElement('div'); d.className = i === 2 ? 'board-status' : 'board-line'; d.textContent = t; return d }))
  }
  reset() {
    for (const a of this.actors.values()) { if (a.once) URL.revokeObjectURL(a.once); a.root.remove() }
    this.actors.clear(); for (const s of this.shots.values()) s.remove()
    this.shots.clear(); this.fxEl.replaceChildren(); this.numbers = 0; this.cam.shake = 0
  }

  // ---------------------------------------------------------------- per frame
  render(b: Battle, dt: number) {
    const seen = new Set<number>()
    for (const u of b.units) { seen.add(u.uid); this.drawUnit(u, b) }
    for (const [id, a] of this.actors) if (!seen.has(id)) { if (a.once) URL.revokeObjectURL(a.once); a.root.remove(); this.actors.delete(id) }
    const shots = new Set<number>()
    for (const p of b.projectiles) { shots.add(p.uid); this.drawShot(p) }
    for (const [id, s] of this.shots) if (!shots.has(id)) { s.remove(); this.shots.delete(id) }
    this.moveCamera(b, dt)
  }

  private drawUnit(u: Unit, b: Battle) {
    const form = b.form(u)
    let a = this.actors.get(u.uid)
    if (!a) {
      const root = el(`actor${u.fodder ? ' is-mitten' : ''}`, this.actorsEl)
      el('shadow', root)
      const aura = el('aura', root), flip = el('flip', root), img = new Image()
      img.alt = u.fodder ? '' : u.def.name; img.draggable = false; flip.append(img)
      if (u.tint) img.style.filter = `hue-rotate(${u.tint * 68}deg)`
      const zzz = el('zzz', root); zzz.innerHTML = '<i>z</i><i>z</i><i>z</i>'
      const bar = el('bar', root), fill = el('bar-fill', bar)
      a = { root, flip, img, bar, fill, aura, zzz, sprite: '', clip: '', seq: -1, speed: 0, once: null, beam: null, dir: 1 }
      this.actors.set(u.uid, a)
    }
    if (a.sprite !== form.sprite || a.clip !== u.clip || a.seq !== u.clipSeq || a.speed !== this.speed) this.swap(a, u, form.sprite)
    const y = FLOOR + u.lane
    a.root.style.transform = `translate3d(${px(u.x)},${px(y)},0)`
    a.root.style.zIndex = String(100 + Math.round(u.lane) + (u.alive ? 0 : -40))
    a.flip.style.transform = `scaleX(${u.facing * a.dir})`
    if (a.img.dataset.s !== form.sprite) {
      a.img.dataset.s = form.sprite
      a.root.style.setProperty('--r', px(form.radius * 1.5)); a.root.style.setProperty('--h', px(form.height))
    }
    a.aura.dataset.mood = u.rage ? 'rage' : u.haste > 0 ? 'haste' : u.angry > 0 ? 'rage' : ''
    a.zzz.dataset.on = u.sleep > 0 ? 'sleep' : u.stun > 0 ? 'stun' : ''
    a.root.classList.toggle('asleep', u.sleep > 0)
    a.root.classList.toggle('morphing', u.morph > 0)
    a.bar.hidden = !this.showBars || !u.alive || u.fodder
    if (!a.bar.hidden) a.fill.style.transform = `scaleX(${Math.max(0, u.hp / u.maxHp).toFixed(3)})`
    // beam
    if (u.beam && !a.beam) { a.beam = el('beam', this.fxEl); audio.play('beam', this.speed) }
    if (!u.beam && a.beam) { const gone = a.beam; a.beam = null; gone.classList.add('beam-out'); setTimeout(() => gone.remove(), 160) }
    if (u.beam && a.beam) {
      const x = u.x + u.facing * 92, w = u.facing > 0 ? ARENA.width + 300 - x : x + 300
      a.beam.style.transform = `translate3d(${px(u.facing > 0 ? x : x - w)},${px(y - 142)},0)`; a.beam.style.width = px(w); a.beam.dataset.dir = String(u.facing)
    }
  }

  private swap(a: Actor, u: Unit, sprite: string) {
    const s = sprites.url(sprite, u.clip, this.speed)
    if (!s) return
    // a speed change in the middle of a one-shot would restart it; let it finish instead
    if (a.sprite === sprite && a.clip === u.clip && a.seq === u.clipSeq && s.once) { URL.revokeObjectURL(s.url); a.speed = this.speed; return }
    const old = a.once
    a.img.src = s.url
    // Each clip has its own size and foot point, so nothing gets stretched into a shared box.
    const box = clipBox(sprite, u.clip), f = a.flip.style
    a.img.width = box.w; a.img.height = box.h
    f.left = px(-box.ax); f.top = px(-box.ay); f.width = px(box.w); f.height = px(box.h); f.transformOrigin = `${px(box.ax)} 0`
    a.dir = box.flip ? -1 : 1
    if (old) setTimeout(() => URL.revokeObjectURL(old), 400)
    a.once = s.once ? s.url : null
    a.sprite = sprite; a.clip = u.clip; a.seq = u.clipSeq; a.speed = this.speed
  }

  private drawShot(p: Projectile) {
    let s = this.shots.get(p.uid)
    if (!s) { s = el('shot', this.fxEl); s.innerHTML = PROJECTILE[p.kind]; this.shots.set(p.uid, s) }
    const spin = p.kind === 'letter' ? p.t * 620 * p.dir : 0
    s.style.transform = `translate3d(${px(p.x)},${px(FLOOR - p.y)},0) translate(-50%,-50%) scaleX(${p.dir}) rotate(${spin.toFixed(0)}deg)`
  }

  private moveCamera(b: Battle, dt: number) {
    const live = b.fighters().filter((u) => u.alive || u.deadFor < 1)
    const aspect = this.size.w / this.size.h
    let lo = Infinity, hi = -Infinity
    for (const u of live) { const r = b.form(u).radius; lo = Math.min(lo, u.x - r); hi = Math.max(hi, u.x + r) }
    if (!live.length) { lo = 500; hi = 1100 }
    // never show more than the art covers, never push in further than sprites stay sharp
    // tall frames (phones, vertical video) show the roof above and the track below
    const tall = aspect < 0.8
    const maxW = Math.min(1640, (tall ? 1760 : aspect > 1.3 ? 850 : 1060) * aspect), minW = Math.min(maxW, tall ? 640 : Math.max(900, 520 * aspect))
    const wantW = Math.min(maxW, Math.max(minW, hi - lo + (tall ? 300 : 520)))
    const half = wantW / 2, wantX = Math.min(Math.max((lo + hi) / 2, -170 + half), 1770 - half)
    const k = 1 - Math.exp(-dt * 2.6)
    this.cam.w += (wantW - this.cam.w) * k; this.cam.x += (wantX - this.cam.x) * k
    this.cam.w = Math.min(this.cam.w, maxW)
    this.cam.x = Math.min(Math.max(this.cam.x, -180 + this.cam.w / 2), 1780 - this.cam.w / 2)
    this.cam.shake *= Math.exp(-dt * 7)
    const s = this.size.w / this.cam.w, amp = calm.matches ? 0 : this.cam.shake * 13
    const sx = (Math.random() - 0.5) * amp, sy = (Math.random() - 0.5) * amp
    const seen = this.size.h / s, bottom = tall ? BOTTOM + Math.min(300, (seen - 900) * 0.32) : BOTTOM
    const top = bottom - seen
    this.world.style.transform = `translate3d(${px((-(this.cam.x - this.cam.w / 2) + sx) * s)},${px((-top + sy) * s)},0) scale(${s.toFixed(4)})`
    // the foreground slides a little faster than the platform
    const fs = s * 1.12, fx = this.size.w / 2 - (this.cam.x + 200) * fs
    this.front.style.transform = `translate3d(${px(fx + sx * 1.6 * s)},${px(this.size.h - (tall ? 872 + (bottom - BOTTOM) : 872) * fs + sy * 1.6 * s)},0) scale(${fs.toFixed(4)})`
  }
  snapCamera(b: Battle) { for (let i = 0; i < 60; i++) this.moveCamera(b, 0.1) }

  // ---------------------------------------------------------------- events
  play(events: BattleEvent[], b: Battle) {
    for (const e of events) {
      if (e.kind === 'sfx') { if (e.name !== 'beam') audio.play(e.name, this.speed) }
      else if (e.kind === 'shake') this.cam.shake = Math.min(2.4, Math.max(this.cam.shake, e.power))
      else if (e.kind === 'damage') { this.flash(e.uid, e.type, e.heavy); this.number(e.x, e.y, e.amount, DAMAGE[e.type].color, e.heavy, e.fodder, e.mult) }
      else if (e.kind === 'heal') this.number(e.x, e.y, e.amount, '#a5ea7e', false, false, 1, '+')
      else if (e.kind === 'fx') this.effect(e.name, e.x, e.y, e.dir, e.type)
      else if (e.kind === 'ko') this.stamp(e.uid, b)
    }
  }
  private run(node: HTMLElement, frames: Keyframe[], ms: number, easing = 'ease-out') {
    const an = node.animate(frames, { duration: ms / this.speed, easing, fill: 'forwards' })
    const done = () => node.remove()
    an.onfinish = done; an.oncancel = done
  }
  private flash(uid: number, type: DamageType, heavy: boolean) {
    const a = this.actors.get(uid)
    if (!a) return
    a.flip.animate([{ filter: `brightness(${heavy ? 3 : 2.1}) saturate(.25)` }, { filter: 'none' }], { duration: (heavy ? 210 : 130) / this.speed })
    if (heavy && !calm.matches) a.img.animate([{ transform: 'translateX(0) scale(1)' }, { transform: 'translateX(-11px) scale(1.05,.94)' }, { transform: 'translateX(7px) scale(.97,1.03)' }, { transform: 'none' }], { duration: 240 / this.speed })
    void type
  }
  private number(x: number, y: number, n: number, color: string, heavy: boolean, small: boolean, mult: number, sign = '') {
    if (!this.showNumbers || this.numbers >= MAX_NUMBERS) return
    const d = el('dmg', this.fxEl)
    d.textContent = sign + n
    d.style.color = color
    const size = small ? 25 : Math.min(84, 30 + Math.sqrt(n) * 2.5 + (heavy ? 10 : 0)) * (mult < 0.6 ? 0.82 : 1)
    d.style.fontSize = px(size)
    const jx = (Math.random() - 0.5) * 76, top = FLOOR - y - 18 - Math.random() * 34, drift = jx * 0.5
    d.style.left = px(x + jx); d.style.top = px(top)
    this.numbers++
    const an = d.animate([
      { transform: 'translate(-50%,0) scale(.4)', opacity: 0 }, { transform: `translate(-50%,-14px) scale(${heavy ? 1.35 : 1.12})`, opacity: 1, offset: 0.14 },
      { transform: 'translate(-50%,-22px) scale(1)', opacity: 1, offset: 0.3 }, { transform: `translate(calc(-50% + ${px(drift)}),-74px) scale(.94)`, opacity: 1, offset: 0.72 }, { transform: `translate(calc(-50% + ${px(drift * 1.3)}),-96px) scale(.8)`, opacity: 0 },
    ], { duration: (heavy ? 1150 : 850) / this.speed, easing: 'ease-out' })
    const done = () => { if (d.isConnected) { d.remove(); this.numbers-- } }
    an.onfinish = done; an.oncancel = done
  }
  private stamp(uid: number, b: Battle) {
    const a = this.actors.get(uid), u = b.unit(uid)
    if (!a || !u) return
    const s = el('claimed', a.root); s.textContent = 'Claimed'
    if (b.crowd) { // clear the floor in a free-for-all
      s.classList.add('claimed-small')
      a.root.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 4200 / this.speed, fill: 'forwards' })
    }
    s.animate([{ transform: 'translate(-50%,0) rotate(-9deg) scale(2.6)', opacity: 0 }, { opacity: 0, offset: 0.5, transform: 'translate(-50%,0) rotate(-9deg) scale(2.6)' }, { transform: 'translate(-50%,0) rotate(-9deg) scale(1)', opacity: 1 }], { duration: 1150 / this.speed, easing: 'cubic-bezier(.7,0,.9,.4)', fill: 'both' })
  }
  private effect(name: string, x: number, y: number, dir: number, type?: DamageType) {
    const c = type ? DAMAGE[type].color : '#fff3c9', Y = FLOOR - y
    const svg = (size: number, body: string, cls = 'fx') => { const d = el(cls, this.fxEl); d.style.left = px(x); d.style.top = px(Y); d.style.width = d.style.height = px(size); d.innerHTML = `<svg viewBox="0 0 100 100" width="100%" height="100%" overflow="visible">${body}</svg>`; return d }
    const mid = 'translate(-50%,-50%)'
    const tilt = (Math.random() * 60).toFixed(0)
    if (name === 'spark') {
      const d = svg(92, `<polygon points="${STAR8}" fill="${c}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="50" r="13" fill="#fffdf2"/>`)
      d.style.left = px(x + (Math.random() - 0.5) * 60); d.style.top = px(Y + (Math.random() - 0.5) * 60)
      this.run(d, [{ transform: `${mid} rotate(${tilt}deg) scale(.3)` }, { transform: `${mid} rotate(${tilt}deg) scale(1.1)`, offset: 0.4 }, { transform: `${mid} rotate(${tilt}deg) scale(.2)`, opacity: 0.6 }], 230)
    } else if (name === 'boom') {
      this.run(svg(540, `<polygon points="${STAR12}" fill="#ff7a4d" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><g transform="translate(50 50) scale(.66) rotate(15) translate(-50 -50)"><polygon points="${STAR12}" fill="#ffd257"/></g><circle cx="50" cy="50" r="15" fill="#fffdf2"/>`), [{ transform: `${mid} rotate(${tilt}deg) scale(.15)` }, { transform: `${mid} rotate(${tilt}deg) scale(1.08)`, offset: 0.25 }, { transform: `${mid} rotate(${tilt}deg) scale(1)`, opacity: 1, offset: 0.5 }, { transform: `${mid} rotate(${tilt}deg) scale(.7)`, opacity: 0 }], 560)
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const p = svg(120, `<circle cx="50" cy="50" r="44" fill="#e9dcc0" stroke="${INK}" stroke-width="4"/>`); this.run(p, [{ transform: `${mid} scale(.5)`, opacity: 0.95 }, { transform: `translate(calc(-50% + ${(Math.cos(a) * 260).toFixed(0)}px),calc(-50% + ${(Math.sin(a) * 130 - 50).toFixed(0)}px)) scale(.1)`, opacity: 0.8 }], 780) }
    } else if (name === 'pulse') {
      for (let i = 0; i < 3; i++) { const d = svg(300, `<circle cx="50" cy="50" r="46" fill="none" stroke="${c}" stroke-width="${7 - i * 2}" vector-effect="non-scaling-stroke"/>`, 'fx fx-ring'); d.style.setProperty('--c', c); d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1 }); const an = d.animate([{ transform: `${mid} scale(.2)`, opacity: 1 }, { transform: `${mid} scale(12)`, opacity: 0 }], { duration: 900 / this.speed, delay: (i * 110) / this.speed, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' }); an.onfinish = () => d.remove(); an.oncancel = () => d.remove() }
      if (!calm.matches) { const w = el('washout', this.root); w.style.background = c; this.run(w, [{ opacity: 0.26 }, { opacity: 0 }], 420) }
    } else if (name === 'blink') {
      this.run(svg(300, `<path d="M50 0L60 50L50 100L40 50Z" fill="#fffbe0" stroke="${INK}" stroke-width="3"/><path d="M14 50L50 42L86 50L50 58Z" fill="#ffe169"/>`), [{ transform: `${mid} scale(.2,1.2)` }, { transform: `${mid} scale(1.1,1)`, offset: 0.35 }, { transform: `${mid} scale(.05,1.3)` }], 330)
    } else if (name === 'rage' || name === 'morph') {
      const big = name === 'morph'
      for (let i = 0; i < (big ? 12 : 8); i++) { const a = (i / (big ? 12 : 8)) * Math.PI * 2; const p = svg(big ? 78 : 54, `<polygon points="${STAR8}" fill="${big ? '#ffd257' : '#ff7a4d'}" stroke="${INK}" stroke-width="6"/>`); const R = big ? 230 : 150; this.run(p, [{ transform: `${mid} scale(.2)` }, { transform: `translate(calc(-50% + ${(Math.cos(a) * R).toFixed(0)}px),calc(-50% + ${(Math.sin(a) * R).toFixed(0)}px)) rotate(200deg) scale(1)`, offset: 0.7 }, { transform: `translate(calc(-50% + ${(Math.cos(a) * R * 1.15).toFixed(0)}px),calc(-50% + ${(Math.sin(a) * R * 1.15).toFixed(0)}px)) rotate(260deg) scale(0)` }], big ? 1000 : 520) }
    } else if (name === 'gulp') {
      this.run(svg(130, `<circle cx="50" cy="50" r="40" fill="none" stroke="#f7efda" stroke-width="12" stroke-dasharray="20 12"/>`), [{ transform: `${mid} scale(1.3)`, opacity: 1 }, { transform: `${mid} rotate(120deg) scale(.1)`, opacity: 0.8 }], 300)
    } else if (name === 'slash' || name === 'snap') {
      const bite = name === 'snap'
      const d = svg(bite ? 210 : 330, bite ? `<path d="M6 34L22 4L34 32L50 2L64 32L78 4L94 34M6 66L22 96L34 68L50 98L64 68L78 96L94 66" fill="none" stroke="${INK}" stroke-width="13" stroke-linejoin="round"/><path d="M6 34L22 4L34 32L50 2L64 32L78 4L94 34M6 66L22 96L34 68L50 98L64 68L78 96L94 66" fill="none" stroke="#fffdf2" stroke-width="6" stroke-linejoin="round"/>` : `<path d="M16 2C82 4 106 58 78 98C82 60 62 26 16 2Z" fill="${c}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/><path d="M34 10C76 22 90 56 80 84C80 56 66 30 34 10Z" fill="#fffdf2"/>`)
      this.run(d, bite ? [{ transform: `${mid} scale(1.1,1.7)`, opacity: 0.4 }, { transform: `${mid} scale(1,.62)`, opacity: 1, offset: 0.3 }, { transform: `${mid} scale(1.05,.6)`, opacity: 0 }] : [{ transform: `${mid} scaleX(${dir}) rotate(-50deg) scale(.7)`, opacity: 0.9 }, { transform: `${mid} scaleX(${dir}) rotate(14deg) scale(1.08)`, opacity: 1, offset: 0.4 }, { transform: `${mid} scaleX(${dir}) rotate(34deg) scale(1.1)`, opacity: 0 }], 330)
    } else if (name === 'lull') {
      for (let i = 0; i < 5; i++) { const p = svg(58, `<ellipse cx="32" cy="76" rx="22" ry="16" fill="#cdb8ff" stroke="${INK}" stroke-width="7"/><path d="M52 74V12L84 24" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`); this.run(p, [{ transform: `translate(${-120 * dir + i * 34 - 90}px,20px) scale(.4)`, opacity: 0 }, { transform: `translate(${i * 34 - 90}px,${-40 - (i % 2) * 36}px) scale(1)`, opacity: 1, offset: 0.4 }, { transform: `translate(${i * 30 - 80}px,${-130 - (i % 2) * 40}px) scale(.8)`, opacity: 0 }], 1100) }
    } else if (name === 'muzzle') {
      this.run(svg(120, `<polygon points="${STAR8}" fill="#fffdf2" stroke="${c}" stroke-width="9"/>`), [{ transform: `${mid} scale(.3)` }, { transform: `${mid} scale(1.1)`, offset: 0.3 }, { transform: `${mid} scale(.1)` }], 190)
    }
  }
}
