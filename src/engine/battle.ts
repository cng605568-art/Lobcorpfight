import clips from '../data/clips.json'
import { MITTEN } from './fighters'
import { makeRng } from './rng'
import type { BattleEvent, Clip, DamageType, Fighter, Form, LogTone, Modifiers, Move, Projectile, Unit } from './types'

export const ARENA = { left: 110, right: 1490, width: 1600 }
export const STEP = 1 / 60
/** After this many seconds the station starts closing, so no fight runs forever. */
export const CLOSING_TIME = 75

const CLIPS = clips as Record<string, Partial<Record<Clip, { dur: number; hits: number[] }>>>
const ALARM_DAMAGE = [1, 1.2, 1.45] as const
const ALARM_PACE = [1, 1.12, 1.28] as const
const MAX_MITTENS = 6

export interface Entrant { fighter: Fighter; team: string }

/** Each Abnormality's own transformation sound. */
const MORPH_SFX: Record<string, string> = { overpacked: 'grow', 'second-chair': 'hatch', 'last-slide': 'transform' }

export class Battle {
  readonly units: Unit[] = []
  readonly projectiles: Projectile[] = []
  mods: Modifiers
  time = 0
  over = false
  winner: string | null = null
  private events: BattleEvent[] = []
  private rng
  private nextId = 1
  private mittenTimer = 1.2
  private closing = false
  private endTimer = -1
  /** Crowds get more health each, or a twelve-way fight is over in seconds. */
  private hpScale = 1

  constructor(entrants: Entrant[], seed: number, mods: Modifiers) {
    this.rng = makeRng(seed)
    this.mods = { ...mods }
    const n = entrants.length
    this.hpScale = n > 2 ? 1 + n * 0.07 : 1
    // crowds line up in a different order every time
    const places = entrants.map((_, i) => i)
    if (n > 2) for (let i = n - 1; i > 0; i--) { const j = Math.floor(this.rng.next() * (i + 1)); [places[i], places[j]] = [places[j], places[i]] }
    entrants.forEach((e, i) => {
      const x = n === 2 ? (i ? 1180 : 420) : ARENA.left + 40 + ((ARENA.right - ARENA.left - 80) * places[i]) / Math.max(1, n - 1)
      const u = this.makeUnit(e.fighter, e.team, x)
      u.facing = x < ARENA.width / 2 ? 1 : -1
      u.lane = n === 2 ? 0 : [0, 22, -14, 10, -22, 16][i % 6]
      // stagger first moves a little so mirrored fights do not march in step
      for (const m of u.def.forms[0].moves) u.cooldowns[m.id] = this.rng.range(0, 0.5)
      this.units.push(u)
    })
  }

  // ------------------------------------------------------------ public
  step(dt = STEP) {
    if (this.over) return
    this.time += dt
    if (!this.closing && this.time > CLOSING_TIME) {
      this.closing = true
      this.log('The station is closing. Everything hurts more from here.', 'station')
      this.emit({ kind: 'sfx', name: 'start' })
    }
    this.spawnMittens(dt)
    for (const u of this.units) this.updateUnit(u, dt)
    this.separate(dt)
    for (const p of this.projectiles) this.updateProjectile(p, dt)
    for (let i = this.projectiles.length - 1; i >= 0; i--) if (this.projectiles[i].life <= 0) this.projectiles.splice(i, 1)
    for (let i = this.units.length - 1; i >= 0; i--) if (this.units[i].fodder && this.units[i].deadFor > 1.6) this.units.splice(i, 1)
    this.checkEnd(dt)
  }

  /** Runs to the end without a view. Used by the tests and the balance table. */
  runToEnd(limit = 400) { while (!this.over && this.time < limit) { this.step(); this.events.length = 0 } return this.winner }

  drain(): BattleEvent[] { const e = this.events; this.events = []; return e }
  form(u: Unit): Form { return u.def.forms[u.form] }
  fighters() { return this.units.filter((u) => !u.fodder) }
  unit(uid: number) { return this.units.find((u) => u.uid === uid) }
  get crowd() { return this.hpScale > 1 }

  // ------------------------------------------------------------ setup
  private makeUnit(def: Fighter, team: string, x: number): Unit {
    const f = def.forms[0], hp = f.hp * (def === MITTEN ? 1 : this.hpScale)
    return {
      uid: this.nextId++, def, team, fodder: def === MITTEN, tint: 0, x, lane: 0, facing: 1, hp, maxHp: hp, form: 0, alive: true, clip: 'idle', clipSeq: 0,
      action: null, cooldowns: {}, sleep: 0, stun: 0, haste: 0, rage: false, morph: 0, morphTo: 0, angry: 0, marks: 0, counter: 0, gulps: 0, bites: 0, fare: 0, age: 0, deadFor: 0, push: 0, beam: null, dealt: 0,
    }
  }
  private emit(e: BattleEvent) { this.events.push(e) }
  private log(text: string, tone: LogTone = 'plain', type?: DamageType) { this.emit({ kind: 'log', t: this.time, text, tone, type }) }
  private setClip(u: Unit, clip: Clip) { if (u.clip !== clip || clip === 'attack' || clip === 'special' || clip === 'dead') { u.clip = clip; u.clipSeq++ } }
  private label(u: Unit) { return u.def.name }

  private spawnMittens(dt: number) {
    if (!this.mods.mittens) return
    this.mittenTimer -= dt
    const alive = this.units.filter((u) => u.fodder && u.alive).length
    if (this.mittenTimer > 0 || alive >= MAX_MITTENS) return
    this.mittenTimer = 7
    for (let i = 0; i < Math.min(3, MAX_MITTENS - alive); i++) {
      const left = this.rng.next() < 0.5
      const m = this.makeUnit(MITTEN, 'stray', left ? ARENA.left - 60 - i * 46 : ARENA.right + 60 + i * 46)
      m.lane = this.rng.range(-20, 24); m.tint = Math.floor(this.rng.range(0, 5)); m.facing = left ? 1 : -1
      this.units.push(m)
    }
    if (alive === 0) this.log('Stray mittens wander onto the platform.', 'station')
  }

  // ------------------------------------------------------------ per-unit
  private updateUnit(u: Unit, dt: number) {
    if (!u.alive) { u.deadFor += dt; return }
    const f = this.form(u)
    u.age += dt
    const pace = ALARM_PACE[this.mods.alarm] * (u.haste > 0 ? 1.45 : 1)
    for (const k in u.cooldowns) u.cooldowns[k] = Math.max(0, u.cooldowns[k] - dt * pace)
    u.haste = Math.max(0, u.haste - dt); u.angry = Math.max(0, u.angry - dt); u.counter = Math.max(0, u.counter - dt)
    if (Math.abs(u.push) > 1) { u.x = this.clampX(u.x + u.push * dt * 6); u.push *= Math.exp(-6 * dt) }

    if (u.morph > 0) {
      u.morph -= dt
      if (u.morph <= 0) this.finishMorph(u)
      return
    }
    // a case left alone long enough opens by itself
    if (u.def.id === 'second-chair' && u.form === 0 && u.age > 15) { this.startMorph(u, 1, 'Nobody came back for Second Chair. It stands up.'); return }

    if (u.sleep > 0 || u.stun > 0) {
      u.sleep = Math.max(0, u.sleep - dt); u.stun = Math.max(0, u.stun - dt)
      if (u.clip !== 'idle') this.setClip(u, 'idle')
      return
    }
    if (u.action) { this.updateAction(u, dt); return }

    const target = this.pickTarget(u)
    if (!target) { if (u.clip !== 'idle') this.setClip(u, 'idle'); return }
    this.updateRage(u)
    const dx = target.x - u.x, dist = Math.abs(dx)
    u.facing = dx >= 0 ? 1 : -1

    if (u.def.id === 'last-slide' && u.form === 0 && dist < 210 && !u.cooldowns.blink) { this.blink(u); return }

    const move = this.chooseMove(u, f, target, dist)
    if (move) { this.startMove(u, move, target); return }

    // walk to the preferred distance, with slack so it does not jitter
    const reach = this.pad(target)
    const want = u.def.id === 'overpacked' && target.fodder ? 70 : f.stance + reach * 0.9
    const speed = f.speed * pace * (u.rage ? 1.5 : 1) * (u.angry > 0 ? 2.6 : 1)
    const backing = f.stance > 350
    if (dist > want + 14) { u.x = this.clampX(u.x + u.facing * speed * dt, u.fodder); if (u.clip !== 'walk') this.setClip(u, 'walk') }
    else if (backing && dist < want * 0.55 && this.roomBehind(u) > 60) { u.x = this.clampX(u.x - u.facing * speed * 0.8 * dt); if (u.clip !== 'walk') this.setClip(u, 'walk') }
    else if (u.clip !== 'idle') this.setClip(u, 'idle')
  }

  private clampX(x: number, loose = false) { return Math.max(ARENA.left - (loose ? 160 : 0), Math.min(ARENA.right + (loose ? 160 : 0), x)) }
  private roomBehind(u: Unit) { return u.facing > 0 ? u.x - ARENA.left : ARENA.right - u.x }
  /** Extra reach granted by how wide the target is. */
  private pad(t: Unit) { return this.form(t).radius * 0.85 }
  private enemies(u: Unit) { return this.units.filter((o) => o.alive && o.team !== u.team) }

  private pickTarget(u: Unit): Unit | null {
    const foes = this.enemies(u)
    const nearest = (xs: Unit[]) => xs.reduce<Unit | null>((b, o) => (!b || Math.abs(o.x - u.x) < Math.abs(b.x - u.x) ? o : b), null)
    const rivals = foes.filter((o) => !o.fodder), mitts = foes.filter((o) => o.fodder)
    if (u.fodder) return nearest(rivals)
    if (u.def.id === 'overpacked' && mitts.length && (u.form < 2 || u.hp < u.maxHp * 0.6)) return nearest(mitts)
    // rivals go straight for each other, even in a crowd
    const grudge = u.def.id === 'padlock-nine' ? 'spare-key' : u.def.id === 'spare-key' ? 'padlock-nine' : null
    const g = grudge && rivals.find((o) => o.def.id === grudge)
    if (g) return g
    const main = nearest(rivals), pest = nearest(mitts)
    if (main && pest && Math.abs(main.x - u.x) > 420 && Math.abs(pest.x - u.x) < 110) return pest
    return main ?? pest
  }

  private updateRage(u: Unit) {
    if (u.def.id !== 'padlock-nine') return
    const on = this.enemies(u).some((o) => o.def.id === 'spare-key')
    if (on && !u.rage) {
      u.rage = true
      this.log('Padlock Nine sees Spare Key. It has been waiting for this.', 'bad')
      this.emit({ kind: 'fx', name: 'rage', x: u.x, y: 120, dir: u.facing }); this.emit({ kind: 'sfx', name: 'rage' })
    }
    u.rage = on
  }

  private chooseMove(u: Unit, f: Form, target: Unit, dist: number): Move | null {
    const ready = f.moves.filter((m) => !u.cooldowns[m.id] && dist >= m.range[0] && dist <= m.range[1] + (m.kind === 'melee' || m.kind === 'ring' ? this.pad(target) : 0))
    if (u.def.id === 'clasp') {
      const snap = ready.find((m) => m.id === 'snap')
      if (u.angry > 0) return snap ?? null
      return ready.find((m) => m.id === 'nibble') ?? null
    }
    if (u.def.id === 'lullaby-box') {
      // do not sing to someone who is already asleep, or to a mitten
      const sing = ready.find((m) => m.id === 'sing')
      if (sing && target.sleep <= 0 && !target.fodder) return sing
      return ready.find((m) => m.id === 'lid') ?? null
    }
    if (u.def.id === 'spare-key') return ready.find((m) => m.id === 'jingle' && u.haste <= 0) ?? ready.find((m) => m.id === 'stab') ?? null
    return ready.filter((m) => !m.triggered).sort((a, b) => b.cooldown - a.cooldown)[0] ?? null
  }

  // ------------------------------------------------------------ moves
  private startMove(u: Unit, move: Move, target: Unit) {
    const spec = CLIPS[this.form(u).sprite]?.[move.clip]
    if (!spec) throw new Error(`No ${move.clip} clip for ${this.form(u).sprite}`)
    u.facing = target.x >= u.x ? 1 : -1
    u.action = { move, t: 0, dur: spec.dur, hits: spec.hits, next: 0, target: target.uid }
    u.cooldowns[move.id] = move.cooldown + spec.dur
    this.setClip(u, move.clip)
    if (move.windupSfx) this.emit({ kind: 'sfx', name: move.windupSfx })
    if (move.heavy && !u.fodder && move.kind !== 'ring') this.log(`${this.label(u)} winds up ${move.name}.`)
  }

  private updateAction(u: Unit, dt: number) {
    const a = u.action!
    a.t += dt
    while (a.next < a.hits.length && a.t >= a.hits[a.next]) { const n = a.next++; this.fire(u, a.move, a.target, n); if (!u.alive || u.action !== a) return }
    if (u.beam) this.updateBeam(u, a.move, dt)
    if (a.t >= a.dur) { u.action = null; u.beam = null; this.setClip(u, 'idle') }
  }

  /** Most hits land near the listed damage. One in nine is a clean hit and does much more. */
  private roll(m: Move) {
    const base = this.rng.range(m.damage[0], m.damage[1]) * this.rng.range(0.78, 1.16)
    return m.kind !== 'ring' && this.rng.next() < 0.11 ? base * 1.7 : base
  }

  private fire(u: Unit, m: Move, targetId: number, n: number) {
    const target = this.unit(targetId), f = this.form(u)
    const hand = { x: u.x + u.facing * f.radius, y: f.height * 0.55 }
    const multi = f.moves.length && u.action!.hits.length > 1
    if (!(m.kind === 'volley') && !(multi && n > 0 && m.kind !== 'melee')) this.emit({ kind: 'sfx', name: m.sfx })
    switch (m.kind) {
      case 'melee': {
        const inReach = (o: Unit) => (o.x - u.x) * u.facing > -f.radius * 0.5 && Math.abs(o.x - u.x) <= m.range[1] + this.pad(o) + 24
        if (u.def.id === 'overpacked' && target?.fodder && target.alive && inReach(target)) { this.gulp(u, target); if (!m.cleave) return }
        const hits = m.cleave ? this.enemies(u).filter(inReach) : target?.alive && inReach(target) ? [target] : []
        if (m.heavy) { this.emit({ kind: 'shake', power: hits.length ? 1 : 0.4 }); this.emit({ kind: 'fx', name: u.def.id === 'clasp' ? 'snap' : 'slash', x: u.x + u.facing * m.range[1] * 0.6, y: f.height * 0.45, dir: u.facing, type: m.type }) }
        for (const o of hits) {
          let dmg = this.roll(m), resistFloor: number | undefined
          if (u.def.id === 'lullaby-box' && o.sleep > 0) { dmg *= 2.3; o.sleep = 0; this.emit({ kind: 'shake', power: 0.9 }); this.log(`The lid comes down on ${this.label(o)}, fast asleep.`, 'bad', m.type) }
          if (u.def.id === 'running-fare') { dmg += this.form(o).hp * (0.034 + u.fare * 0.006); if (u.fare < 10) u.fare++; if (u.fare === 5 || u.fare === 10) this.log(`The fare is now ${(3.4 + u.fare * 0.6).toFixed(1)}% of full health per hit.`, 'plain', 'toll') }
          if (u.def.id === 'spare-key' && o.def.id === 'padlock-nine') resistFloor = 0.9
          this.hurt(o, dmg, m, u, resistFloor)
          if (u.def.id === 'overpacked' && u.alive && ++u.bites % 5 === 0) this.swallow(u, 'a mouthful')
        }
        return
      }
      case 'ring': {
        this.emit({ kind: 'fx', name: 'boom', x: u.x, y: 80, dir: u.facing, type: m.type }); this.emit({ kind: 'shake', power: 1.6 })
        const foes = this.enemies(u).filter((o) => Math.abs(o.x - u.x) < 235 + this.pad(o))
        this.log(`Ten-Past goes off. ${foes.length ? `${foes.length === 1 ? this.label(foes[0]) + ' is' : foes.length + ' are'} caught in it.` : 'It hits nothing.'}`, 'bad', m.type)
        for (const o of foes) this.hurt(o, this.roll(m), m, u)
        if (u.alive) { u.hp -= u.maxHp / 3 + 0.5; if (u.hp <= 1) this.die(u, null) }
        return
      }
      case 'bolt': {
        const fast = u.def.id === 'ferrule'
        const kind = fast ? 'bolt' : u.def.id === 'second-chair' ? 'note' : 'slide'
        this.emit({ kind: 'fx', name: 'muzzle', x: hand.x + u.facing * 60, y: fast ? 124 : hand.y, dir: u.facing, type: m.type })
        if (fast) this.emit({ kind: 'shake', power: 0.5 })
        this.projectiles.push({ uid: this.nextId++, kind, owner: u.uid, team: u.team, x: hand.x, y: fast ? 124 : hand.y, dir: u.facing, t: 0, life: 2.5, x0: hand.x, y0: hand.y, x1: 0, y1: 0, arc: 0, speed: fast ? 2100 : 1150, target: targetId, move: m, hit: [], mult: 1 })
        return
      }
      case 'volley': {
        if (n === 0 || n === 2 || n === 4) this.emit({ kind: 'sfx', name: m.sfx })
        const aim = target?.alive ? target : this.pickTarget(u)
        if (!aim) return
        const x0 = u.x + u.facing * 84, d = Math.abs(aim.x - x0)
        this.projectiles.push({ uid: this.nextId++, kind: 'letter', owner: u.uid, team: u.team, x: x0, y: 130, dir: u.facing, t: 0, life: 0.34 + d / 1500, x0, y0: 130, x1: aim.x, y1: this.form(aim).height * 0.45, arc: 40 + n * 26 + d * 0.06, speed: 0.34 + d / 1500, target: aim.uid, move: m, hit: [], mult: 1 })
        return
      }
      case 'beam':
        u.beam = { t: 1.35, tick: 0 }
        this.emit({ kind: 'shake', power: 1 }); this.log('Last Slide burns White screen down the whole platform.', 'bad', m.type)
        return
      case 'pulse':
        this.emit({ kind: 'fx', name: 'pulse', x: u.x, y: f.height * 0.6, dir: u.facing, type: m.type }); this.emit({ kind: 'shake', power: 1.2 })
        this.log('Dead Air broadcasts. Everyone hears it.', 'bad', m.type)
        for (const o of this.enemies(u)) this.hurt(o, this.roll(m) * (this.crowd ? 0.6 : 1), m, u)
        return
      case 'lull':
        if (target?.alive && Math.abs(target.x - u.x) <= m.range[1] + 60 && target.morph <= 0) {
          this.emit({ kind: 'fx', name: 'lull', x: target.x, y: this.form(target).height * 0.7, dir: u.facing, type: m.type })
          this.hurt(target, this.roll(m), m, u)
          if (target.alive && target.morph <= 0) { target.sleep = m.stun ?? 2; this.interrupt(target); this.log(`${this.label(target)} falls asleep.`, 'plain', m.type) }
        }
        return
      case 'buff':
        u.haste = 6.5
        this.emit({ kind: 'fx', name: 'rage', x: u.x, y: 110, dir: u.facing }); this.log('Spare Key jingles and picks up speed.')
        return
    }
  }

  private updateBeam(u: Unit, m: Move, dt: number) {
    const b = u.beam!
    b.t -= dt; b.tick -= dt
    if (b.t <= 0) { u.beam = null; return }
    if (b.tick > 0) return
    b.tick += 0.12
    for (const o of this.enemies(u)) if ((o.x - u.x) * u.facing > 0) this.hurt(o, this.roll(m), { ...m, heavy: false }, u)
  }

  private interrupt(u: Unit) { u.action = null; u.beam = null; this.setClip(u, 'idle') }

  private blink(u: Unit) {
    u.cooldowns.blink = 4.5
    this.emit({ kind: 'fx', name: 'blink', x: u.x, y: 100, dir: u.facing }); this.emit({ kind: 'sfx', name: 'blink' })
    u.x = u.x < ARENA.width / 2 ? this.rng.range(1180, 1420) : this.rng.range(180, 420)
    this.emit({ kind: 'fx', name: 'blink', x: u.x, y: 100, dir: u.facing })
    this.setClip(u, 'idle')
  }

  private gulp(u: Unit, m: Unit) {
    m.alive = false; m.deadFor = 9; m.hp = 0
    this.emit({ kind: 'fx', name: 'gulp', x: m.x, y: 50, dir: u.facing }); this.emit({ kind: 'sfx', name: 'gulp' })
    this.heal(u, u.maxHp * 0.14)
    this.swallow(u, 'a stray mitten')
  }
  private swallow(u: Unit, what: string) {
    if (u.form >= 2) { this.log(`Overpacked swallows ${what}.`, 'good'); return }
    u.gulps++
    this.log(`Overpacked swallows ${what}. ${3 - u.gulps > 0 ? `${3 - u.gulps} more and it grows.` : 'It is full.'}`, 'good')
    if (u.gulps >= 3) { u.gulps = 0; this.startMorph(u, u.form + 1, u.form === 0 ? 'Overpacked has found more room. It stands up.' : 'Overpacked is at full size. Do not stand near it.') }
  }

  // ------------------------------------------------------------ changing form
  private startMorph(u: Unit, to: number, text: string) {
    this.interrupt(u)
    u.morph = 1; u.morphTo = to; u.sleep = 0; u.stun = 0; u.angry = 0
    this.log(text, 'bad'); this.emit({ kind: 'sfx', name: MORPH_SFX[u.def.id] ?? 'grow' }); this.emit({ kind: 'fx', name: 'morph', x: u.x, y: 100, dir: u.facing })
  }
  private finishMorph(u: Unit) {
    const keep = u.def.id === 'overpacked' ? Math.min(1, u.hp / u.maxHp + 0.3) : 1
    u.form = u.morphTo; u.morph = 0
    const f = this.form(u)
    u.maxHp = f.hp * this.hpScale; u.hp = u.maxHp * keep; u.cooldowns = {}
    this.setClip(u, 'idle'); this.emit({ kind: 'shake', power: 1.3 })
  }

  // ------------------------------------------------------------ damage
  private heal(u: Unit, n: number) {
    const got = Math.min(u.maxHp - u.hp, n)
    if (got < 1) return
    u.hp += got
    this.emit({ kind: 'heal', uid: u.uid, x: u.x, y: this.form(u).height, amount: Math.round(got) })
  }

  /** Works out what a hit is worth after resistance, rage, alarm and closing time. */
  multiplier(o: Unit, type: DamageType, by: Unit | null, floor?: number) {
    let res = this.form(o).resist[type]
    if (floor !== undefined) res = Math.max(res, floor)
    if (this.closing) res = Math.max(res, 0.5)
    const late = this.closing ? 1 + (this.time - CLOSING_TIME) * 0.07 : 1
    return { res, total: res * late * ALARM_DAMAGE[this.mods.alarm] * (by?.rage ? 1.35 : 1) * (by && by.haste > 0 ? 1.2 : 1) }
  }

  private hurt(o: Unit, raw: number, m: Move, by: Unit, floor?: number) {
    if (!o.alive || o.morph > 0) return
    const { res, total } = this.multiplier(o, m.type, by, floor)
    const amount = Math.round(raw * total)
    const y = this.form(o).height
    if (amount < 0) { this.heal(o, -amount); if (!o.fodder) this.log(`${this.label(o)} soaks up the ${m.type === 'static' ? 'noise' : m.type} and heals.`, 'good', m.type); return }
    if (!amount) return
    o.hp -= amount; by.dealt += amount
    this.emit({ kind: 'damage', uid: o.uid, x: o.x, y, amount, type: m.type, mult: res, heavy: !!m.heavy || amount >= 130, fodder: o.fodder })
    this.emit({ kind: 'fx', name: 'spark', x: o.x, y: y * 0.5, dir: by.facing, type: m.type })
    if (m.knock && !o.beam) o.push = by.facing * m.knock * (m.kind === 'ring' ? (o.x >= by.x ? by.facing : -by.facing) : 1) * (1 - Math.min(0.6, this.form(o).radius / 180))
    if (m.stun && m.kind === 'melee') { o.stun = Math.max(o.stun, m.stun); this.interrupt(o) }
    if (!o.fodder && !by.fodder && amount >= 60 && m.kind !== 'beam') this.log(`${this.label(by)} hits ${this.label(o)} with ${m.name} for ${amount}.`, 'plain', m.type)
    if (o.hp <= 0) { this.die(o, by); return }
    // reactions
    if (o.def.id === 'clasp' && !by.fodder && o.counter <= 0 && o.angry <= 0) {
      o.angry = 3.2; o.counter = 1.5; delete o.cooldowns.snap
      if (o.action?.move.id === 'nibble') this.interrupt(o)
      this.log('Clasp felt that.', 'bad')
    }
    if (o.def.id === 'last-slide' && o.form === 0 && o.hp < o.maxHp * 0.3) this.startMorph(o, 1, 'Last Slide overheats. The casing splits.')
  }

  private die(u: Unit, by: Unit | null) {
    if (u.def.id === 'second-chair' && u.form === 0) { u.hp = 1; this.startMorph(u, 1, 'The case breaks open. Second Chair was inside it all along.'); return }
    if (u.def.id === 'last-slide' && u.form === 0) { u.hp = 1; this.startMorph(u, 1, 'Last Slide overheats. The casing splits.'); return }
    u.alive = false; u.hp = 0; u.action = null; u.beam = null; u.sleep = 0; u.stun = 0; u.haste = 0; u.rage = false
    this.setClip(u, 'dead')
    if (u.fodder) { this.emit({ kind: 'sfx', name: 'squeak' }); return }
    this.emit({ kind: 'ko', uid: u.uid }); this.emit({ kind: 'sfx', name: 'fall' }); this.emit({ kind: 'shake', power: 1.1 })
    this.log(by && !by.fodder ? `${this.label(u)} is claimed by ${this.label(by)}.` : by ? `${this.label(u)} is claimed by a stray mitten.` : `${this.label(u)} has rung itself out.`, 'station')
  }

  // ------------------------------------------------------------ projectiles, spacing, result
  private updateProjectile(p: Projectile, dt: number) {
    p.t += dt; p.life -= dt
    const by = this.unit(p.owner)
    if (!by) { p.life = 0; return }
    if (p.kind === 'letter') {
      const aim = this.unit(p.target)
      if (aim?.alive) p.x1 = aim.x
      const k = Math.min(1, p.t / p.speed)
      p.x = p.x0 + (p.x1 - p.x0) * k; p.y = p.y0 + (p.y1 - p.y0) * k + Math.sin(k * Math.PI) * p.arc
      if (k >= 1) {
        p.life = 0
        const o = aim?.alive ? aim : this.units.find((x) => x.alive && x.team !== p.team && Math.abs(x.x - p.x) < 60)
        if (o) { this.hurt(o, this.roll(p.move) * (1 + Math.min(10, o.marks) * 0.06), p.move, by); o.marks++ }
      }
      return
    }
    const from = p.x
    p.x += p.dir * p.speed * dt
    for (const o of this.units) {
      if (!o.alive || o.team === p.team || p.hit.includes(o.uid) || o.morph > 0) continue
      const rad = this.form(o).radius * 0.6
      if ((o.x + rad - Math.min(from, p.x)) * (Math.max(from, p.x) - (o.x - rad)) < 0 || Math.max(from, p.x) < o.x - rad || Math.min(from, p.x) > o.x + rad) continue
      p.hit.push(o.uid)
      this.hurt(o, this.roll(p.move), p.move, by)
      // Ferrule's tip goes through everyone, other shots pass mittens only
      if (p.kind !== 'bolt' && !o.fodder) { p.life = 0; return }
    }
    if (p.x < -120 || p.x > ARENA.width + 120) p.life = 0
  }

  private separate(dt: number) {
    const us = this.units.filter((u) => u.alive)
    for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) {
      const a = us[i], b = us[j]
      if (a.fodder && b.fodder) continue
      const min = (this.form(a).radius + this.form(b).radius) * (a.fodder || b.fodder ? 0.5 : 0.98), d = b.x - a.x
      if (Math.abs(d) >= min) continue
      const s = (d === 0 ? (a.uid < b.uid ? 1 : -1) : Math.sign(d)) * Math.min(min - Math.abs(d), 260 * dt)
      if (a.fodder) a.x -= s; else if (b.fodder) b.x += s
      else {
        const ax = this.clampX(a.x - s / 2), bx = this.clampX(b.x + s / 2)
        a.x = ax; b.x = bx
      }
    }
  }

  private checkEnd(dt: number) {
    const left = this.fighters().filter((u) => u.alive)
    const teams = new Set(left.map((u) => u.team))
    if (teams.size > 1) return
    if (this.endTimer < 0) { this.endTimer = 1.1; return }
    this.endTimer -= dt
    if (this.endTimer > 0) return
    this.over = true
    const w = left[0] ?? null
    this.winner = w?.team ?? null
    const text = w ? `${w.def.name} stays unclaimed.` : 'Nobody is left standing.'
    this.log(text, 'station')
    this.emit({ kind: 'sfx', name: 'win' }); this.emit({ kind: 'end', winner: this.winner, text })
    for (const u of left) { u.action = null; u.beam = null; u.rage = false; u.haste = 0; u.angry = 0; if (u.morph <= 0) this.setClip(u, 'idle') }
  }
}
