import loops from '../data/loops.json'
import { asset } from './assets'

export const SOUNDS = [
  'peck', 'snap', 'ring', 'boom', 'shot', 'shove', 'paper', 'chain', 'slam', 'stab', 'jingle', 'click', 'beam', 'blink', 'transform', 'lullaby', 'lid',
  'fare', 'consume', 'devour', 'mass', 'gulp', 'grow', 'bash', 'bow', 'pluck', 'hatch', 'pulse', 'poke', 'slap', 'squeak', 'fall', 'rage', 'start', 'win',
] as const
type LoopName = keyof typeof loops

/** Quieter for anything that fires a lot. */
const LEVEL: Record<string, number> = { peck: 0.5, paper: 0.45, squeak: 0.35, slap: 0.45, stab: 0.55, click: 0.6, poke: 0.5, fare: 0.6, chain: 0.7, lid: 0.8, beam: 0.55, ring: 0.6, pulse: 0.85, consume: 0.6, shove: 0.6, bash: 0.7 }
const MAX_VOICES = 22

/** Web Audio mixer. Nothing is created or downloaded until unlock() runs inside a click or key press. */
class AudioDesk {
  private ctx: AudioContext | null = null
  private buffers = new Map<string, Promise<AudioBuffer | null>>()
  private sfx!: GainNode
  private music!: GainNode
  private voices = 0
  private lastPlayed = new Map<string, number>()
  private track: { name: LoopName; src: AudioBufferSourceNode; gain: GainNode } | null = null
  private siren: { src: AudioBufferSourceNode; gain: GainNode } | null = null
  private wantTrack: LoopName | null = null
  private wantAlarm = 0
  sfxOn = true
  musicOn = true

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return }
    const ctx = new AudioContext()
    this.ctx = ctx
    const out = ctx.createDynamicsCompressor()
    out.threshold.value = -14; out.ratio.value = 5; out.connect(ctx.destination)
    this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxOn ? 0.8 : 0; this.sfx.connect(out)
    this.music = ctx.createGain(); this.music.gain.value = this.musicOn ? 0.34 : 0; this.music.connect(out)
    void ctx.resume()
    for (const n of SOUNDS) void this.load(n)
    document.addEventListener('visibilitychange', () => { void (document.hidden ? ctx.suspend() : ctx.resume()) })
    if (this.wantTrack) void this.startTrack(this.wantTrack)
    if (this.wantAlarm) void this.startSiren(this.wantAlarm)
  }

  private load(name: string) {
    let p = this.buffers.get(name)
    if (!p) {
      p = fetch(asset(`/audio/${name}.mp3`)).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer() }).then((b) => this.ctx!.decodeAudioData(b)).catch((e) => { console.warn('Sound skipped', e); this.buffers.delete(name); return null })
      this.buffers.set(name, p)
    }
    return p
  }

  play(name: string, speed = 1) {
    const ctx = this.ctx
    if (!ctx || !this.sfxOn || ctx.state !== 'running' || this.voices >= MAX_VOICES) return
    const now = ctx.currentTime
    if (now - (this.lastPlayed.get(name) ?? -1) < 0.045) return
    this.lastPlayed.set(name, now)
    void this.load(name).then((buf) => {
      if (!buf || ctx.currentTime - now > 0.25) return
      const src = ctx.createBufferSource(), g = ctx.createGain()
      src.buffer = buf
      src.playbackRate.value = (0.95 + Math.random() * 0.1) * (speed > 1 ? 1 + (speed - 1) * 0.1 : 1)
      g.gain.value = (LEVEL[name] ?? 0.9) * (speed > 1 ? 0.8 : 1)
      src.connect(g).connect(this.sfx)
      this.voices++
      src.onended = () => { this.voices--; g.disconnect() }
      src.start()
    })
  }

  private loopSource(name: LoopName, buf: AudioBuffer) {
    const src = this.ctx!.createBufferSource()
    src.buffer = buf; src.loop = true
    src.loopStart = loops[name].start; src.loopEnd = loops[name].start + loops[name].length
    return src
  }
  setTrack(name: LoopName | null) {
    if (name === this.wantTrack) return
    this.wantTrack = name
    if (this.ctx) void this.startTrack(name)
  }
  private async startTrack(name: LoopName | null) {
    const ctx = this.ctx!, old = this.track
    if (old && old.name !== name) { old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.25); old.src.stop(ctx.currentTime + 1.2); this.track = null }
    if (!name || this.track) return
    const buf = await this.load(name)
    if (!buf || this.wantTrack !== name || this.track) return
    const src = this.loopSource(name, buf), gain = ctx.createGain()
    gain.gain.value = 0; gain.gain.setTargetAtTime(1, ctx.currentTime, 0.12)
    src.connect(gain).connect(this.music); src.start(0, loops[name].start)
    this.track = { name, src, gain }
  }
  setAlarm(level: number) {
    if (level === this.wantAlarm) return
    this.wantAlarm = level
    if (this.ctx) void this.startSiren(level)
  }
  private async startSiren(level: number) {
    const ctx = this.ctx!
    if (this.siren) { this.siren.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); this.siren.src.stop(ctx.currentTime + 0.6); this.siren = null }
    if (!level) return
    const buf = await this.load('siren')
    if (!buf || this.wantAlarm !== level || this.siren) return
    const src = this.loopSource('siren', buf), gain = ctx.createGain(), t = ctx.currentTime
    src.playbackRate.value = level === 2 ? 1.12 : 0.92
    // loud enough to announce itself, then it sits under the fight
    gain.gain.setValueAtTime(level === 2 ? 0.4 : 0.28, t)
    gain.gain.setTargetAtTime(level === 2 ? 0.12 : 0.035, t + 3.2, 1)
    src.connect(gain).connect(this.sfx); src.start(0, loops.siren.start)
    this.siren = { src, gain }
  }
  setSfx(on: boolean) { this.sfxOn = on; if (this.ctx) this.sfx.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.03) }
  setMusic(on: boolean) { this.musicOn = on; if (this.ctx) this.music.gain.setTargetAtTime(on ? 0.34 : 0, this.ctx.currentTime, 0.08) }
}
export const audio = new AudioDesk()
