import { Battle, STEP, type Entrant } from '../engine/battle'
import { FIGHTERS, byId } from '../engine/fighters'
import { randomSeed } from '../engine/rng'
import type { Alarm, LogTone, DamageType, Unit } from '../engine/types'
import { audio } from './audio'
import { sprites } from './sprites'
import { StageView } from './stageView'

export type Mode = 'duel' | 'brawl'
export type Phase = 'loading' | 'ready' | 'fighting' | 'over' | 'failed'
export interface LogLine { id: number; t: number; text: string; tone: LogTone; type?: DamageType }
export interface UnitInfo { uid: number; id: string; name: string; team: string; hp: number; maxHp: number; alive: boolean; form: number; mood: string }
export interface Snapshot {
  mode: Mode; a: string; b: string; crowd: string[]; phase: Phase; progress: number
  mittens: boolean; alarm: Alarm; speed: 1 | 2 | 4; numbers: boolean
  time: number; units: UnitInfo[]; log: LogLine[]; result: string | null; sfx: boolean; music: boolean; canReplay: boolean
}

const MAX_LOG = 140
const MAX_STEPS = 14 // per frame, so a slow phone drops speed instead of freezing

const mood = (u: Unit) => (u.morph > 0 ? 'Changing' : u.sleep > 0 ? 'Asleep' : u.stun > 0 ? 'Stunned' : u.rage ? 'Furious' : u.haste > 0 ? 'Sped up' : '')
const saved = () => { try { return JSON.parse(localStorage.getItem('unclaimed-sound') ?? '{}') as { sfx?: boolean; music?: boolean } } catch { return {} } }

export class Game {
  private view: StageView | null = null
  private battle!: Battle
  private raf = 0
  private last = 0
  private acc = 0
  private hold = 0
  private seed = randomSeed()
  private loadId = 0
  private logId = 0
  private dirty = true
  private sinceNotify = 0
  private listeners = new Set<() => void>()
  private startedWith = { mittens: false, alarm: 0 as Alarm }
  private s: Snapshot

  constructor() {
    const snd = saved()
    audio.sfxOn = snd.sfx ?? true; audio.musicOn = snd.music ?? true
    this.s = { mode: 'duel', a: 'padlock-nine', b: 'spare-key', crowd: FIGHTERS.map((f) => f.id), phase: 'loading', progress: 0, mittens: false, alarm: 0, speed: 1, numbers: true, time: 0, units: [], log: [], result: null, sfx: audio.sfxOn, music: audio.musicOn, canReplay: false }
    this.build()
  }

  // ------------------------------------------------------------ store
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn) } }
  snapshot = () => this.s
  private set(p: Partial<Snapshot>) { this.s = { ...this.s, ...p }; for (const l of this.listeners) l() }

  attach(root: HTMLElement) {
    const view = new StageView(root)
    this.view = view
    view.speed = this.s.speed; view.showBars = this.s.mode === 'brawl'; view.showNumbers = this.s.numbers
    view.setAlarm(this.s.alarm); view.snapCamera(this.battle); this.boardText()
    this.last = performance.now()
    const tick = (now: number) => { this.raf = requestAnimationFrame(tick); this.frame(now) }
    this.raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(this.raf); view.destroy(); this.view = null }
  }

  // ------------------------------------------------------------ setup
  private entrants(): Entrant[] {
    return this.s.mode === 'duel'
      ? [{ fighter: byId(this.s.a), team: 'a' }, { fighter: byId(this.s.b), team: 'b' }]
      : this.s.crowd.map((id) => ({ fighter: byId(id), team: id }))
  }
  /** Puts everyone on the platform, standing still, and fetches what they need. */
  private build() {
    const id = ++this.loadId, list = this.entrants()
    this.battle = new Battle(list, this.seed, { mittens: this.s.mittens, alarm: this.s.alarm })
    this.acc = 0; this.hold = 0
    this.view?.reset(); this.view?.snapCamera(this.battle)
    if (this.view) this.view.showBars = this.s.mode === 'brawl'
    this.set({ phase: 'loading', progress: 0, time: 0, units: this.info(), result: null, log: [], canReplay: false })
    this.boardText(); audio.setTrack(null); audio.setAlarm(0)
    sprites.preload(list.map((e) => e.fighter), (d, t) => { if (id === this.loadId && d % 4 === 0) this.set({ progress: d / t }) })
      .then(() => { if (id === this.loadId && this.s.phase === 'loading') this.set({ phase: 'ready', progress: 1 }) })
      .catch((e) => { console.error(e); if (id === this.loadId) this.set({ phase: 'failed' }) })
  }
  retryLoad() { this.build() }
  setMode(mode: Mode) { if (mode !== this.s.mode) { this.s = { ...this.s, mode }; this.seed = randomSeed(); this.build() } }
  pick(slot: 'a' | 'b', id: string) { if (this.s[slot] !== id || this.s.phase === 'over') { this.s = { ...this.s, [slot]: id }; this.seed = randomSeed(); this.build() } }
  toggleCrowd(id: string) {
    const has = this.s.crowd.includes(id)
    if (has && this.s.crowd.length <= 3) return
    this.s = { ...this.s, crowd: has ? this.s.crowd.filter((x) => x !== id) : FIGHTERS.map((f) => f.id).filter((x) => x === id || this.s.crowd.includes(x)) }
    this.seed = randomSeed(); this.build()
  }
  random() {
    const ids = FIGHTERS.map((f) => f.id).sort(() => Math.random() - 0.5)
    if (this.s.mode === 'duel') this.s = { ...this.s, a: ids[0], b: ids[1] }
    else { const n = 3 + Math.floor(Math.random() * 6); this.s = { ...this.s, crowd: FIGHTERS.map((f) => f.id).filter((x) => ids.slice(0, n).includes(x)) } }
    this.seed = randomSeed(); this.build()
  }

  // ------------------------------------------------------------ fight
  start() {
    audio.unlock()
    if (this.s.phase === 'over') { this.seed = randomSeed(); this.build(); this.startWhenReady(); return }
    if (this.s.phase === 'ready') this.go()
    else if (this.s.phase === 'loading') this.startWhenReady()
  }
  /** Same seed, same switches, same fight. */
  replay() {
    audio.unlock()
    if (!this.s.canReplay) return
    this.s = { ...this.s, ...this.startedWith }
    this.view?.setAlarm(this.s.alarm)
    this.build(); this.startWhenReady()
  }
  private startWhenReady() {
    const id = this.loadId
    const off = this.subscribe(() => {
      if (id !== this.loadId || this.s.phase === 'failed') off()
      else if (this.s.phase === 'ready') { off(); this.go() }
    })
    if (this.s.phase === 'ready') { off(); this.go() }
  }
  private go() {
    this.startedWith = { mittens: this.s.mittens, alarm: this.s.alarm }
    this.battle.mods = { mittens: this.s.mittens, alarm: this.s.alarm }
    this.hold = 0.75
    this.set({ phase: 'fighting', log: [{ id: ++this.logId, t: 0, text: this.s.mode === 'duel' ? `CONTAINMENT INITIATED: ${byId(this.s.a).name} vs ${byId(this.s.b).name}.` : `MASS BREACH INITIATED: ${this.s.crowd.length} Abnormalities released into the arena.`, tone: 'station' }] })
    audio.play('start'); audio.setAlarm(this.s.alarm); this.music(); this.boardText()
  }
  stop() { this.seed = randomSeed(); this.build() }
  private music() { if (this.s.phase === 'fighting') audio.setTrack(this.s.alarm === 2 ? 'evacuate' : 'last-train') }

  setSpeed(speed: 1 | 2 | 4) { if (this.view) this.view.speed = speed; this.set({ speed }) }
  setMittens(on: boolean) { this.battle.mods.mittens = on; this.set({ mittens: on }) }
  setAlarm(alarm: Alarm) {
    audio.unlock()
    this.battle.mods.alarm = alarm; this.view?.setAlarm(alarm)
    this.set({ alarm })
    if (this.s.phase === 'fighting') { audio.setAlarm(alarm); this.music(); this.addLog([{ t: this.battle.time, text: ['Trumpet protocol inactive.', 'SECOND TRUMPET: damage output elevated.', 'THIRD TRUMPET: facility-wide combat escalation enabled.'][alarm], tone: 'station' }]) }
  }
  setNumbers(on: boolean) { if (this.view) this.view.showNumbers = on; this.set({ numbers: on }) }
  setSound(kind: 'sfx' | 'music', on: boolean) {
    audio.unlock()
    if (kind === 'sfx') audio.setSfx(on); else audio.setMusic(on)
    this.set({ [kind]: on } as Partial<Snapshot>)
    try { localStorage.setItem('unclaimed-sound', JSON.stringify({ sfx: audio.sfxOn, music: audio.musicOn })) } catch { /* private window */ }
  }

  // ------------------------------------------------------------ loop
  private frame(now: number) {
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    const view = this.view
    if (!view) return
    if (this.s.phase === 'fighting') {
      if (this.hold > 0) this.hold -= dt * this.s.speed
      else {
        this.acc += dt * this.s.speed
        let n = 0
        while (this.acc >= STEP && n++ < MAX_STEPS) { this.battle.step(); this.acc -= STEP }
        if (n >= MAX_STEPS) this.acc = 0
        const ev = this.battle.drain()
        if (ev.length) {
          view.play(ev, this.battle)
          const lines = ev.flatMap((e) => (e.kind === 'log' ? [{ t: e.t, text: e.text, tone: e.tone, type: e.type }] : []))
          if (lines.length) this.addLog(lines, false)
          if (ev.some((e) => e.kind === 'ko')) this.boardText()
          const end = ev.find((e) => e.kind === 'end')
          if (end?.kind === 'end') { audio.setTrack(null); audio.setAlarm(0); this.set({ phase: 'over', result: end.text, units: this.info(), time: this.battle.time, canReplay: true }); this.boardText() }
        }
      }
      this.sinceNotify += dt
      if (this.dirty || this.sinceNotify > 0.1) { this.sinceNotify = 0; this.dirty = false; this.set({ units: this.info(), time: this.battle.time }) }
    }
    view.render(this.battle, dt * Math.min(2, this.s.speed))
  }
  private info(): UnitInfo[] { return this.battle.fighters().map((u) => ({ uid: u.uid, id: u.def.id, name: u.def.name, team: u.team, hp: Math.max(0, Math.ceil(u.hp)), maxHp: u.maxHp, alive: u.alive, form: u.form, mood: mood(u) })) }
  private addLog(lines: Omit<LogLine, 'id'>[], now = true) {
    this.s = { ...this.s, log: [...this.s.log, ...lines.map((l) => ({ ...l, id: ++this.logId }))].slice(-MAX_LOG) }
    if (now) this.set({}); else this.dirty = true
  }
  private boardText() {
    const { mode, a, b, phase, result } = this.s
    if (mode === 'duel') this.view?.setBoard([byId(a).name, byId(b).name, phase === 'over' ? result ?? '' : phase === 'fighting' ? 'BREACH ACTIVE' : 'STANDBY'])
    else { const left = this.battle.fighters().filter((u) => u.alive); this.view?.setBoard(['MASS BREACH', phase === 'over' ? left[0]?.def.name ?? 'Nobody' : `${left.length} left`, phase === 'over' ? result ?? '' : phase === 'fighting' ? 'BREACH ACTIVE' : 'STANDBY']) }
  }
}
export const game = new Game()
