import type { Clip, Fighter } from '../engine/types'
import { MITTEN } from '../engine/fighters'
import sizes from '../data/sprites.json'
import { asset } from './assets'

/**
 * Animated WebP files played through plain <img> tags.
 *
 * Two browser habits get in the way, and both are handled here:
 *  - The same URL shares one animation clock, so setting src to an attack clip a second
 *    time shows its last frame. One-shot clips get a fresh blob URL each time instead.
 *  - <img> has no playback rate. For 2x and 4x the frame durations inside the file are
 *    rewritten before the blob is made.
 */
export const spriteSize = (sprite: string) => (sizes as Record<string, { w: number; h: number }>)[sprite]

/**
 * Where and how big one clip is drawn: w × h stage pixels, with the point (ax, ay) inside
 * the image placed on the unit's feet. flip marks art that faces left.
 * Clips without an entry fall back to the form's box with the feet at its bottom centre.
 */
export type ClipBox = { w: number; h: number; ax: number; ay: number; flip?: boolean }
type SpriteEntry = { w: number; h: number; clips?: Partial<Record<Clip, ClipBox>> }
export const PAD_BOTTOM = 22 // empty pixels under the feet in the older hand-made sprites
export const clipBox = (sprite: string, clip: Clip): ClipBox => {
  const s = (sizes as Record<string, SpriteEntry>)[sprite]
  return s.clips?.[clip] ?? s.clips?.idle ?? { w: s.w, h: s.h, ax: s.w / 2, ay: s.h - PAD_BOTTOM }
}
export const stillUrl = (f: Fighter, form = 0) => asset(`/sprites/${f.forms[form].sprite}/still.webp`)

/** Divides every frame duration in an animated WebP by `speed`. */
export const retime = (file: ArrayBuffer, speed: number): ArrayBuffer => {
  if (speed === 1) return file
  const out = file.slice(0), v = new DataView(out)
  for (let p = 12; p + 8 <= out.byteLength;) {
    const id = v.getUint32(p, false), size = v.getUint32(p + 4, true)
    if (id === 0x414e4d46 /* ANMF */) {
      const at = p + 8 + 12
      const ms = v.getUint8(at) | (v.getUint8(at + 1) << 8) | (v.getUint8(at + 2) << 16)
      const t = Math.max(11, Math.round(ms / speed)) // 10 ms and under is treated as 100 ms
      v.setUint8(at, t & 255); v.setUint8(at + 1, (t >> 8) & 255); v.setUint8(at + 2, (t >> 16) & 255)
    }
    p += 8 + size + (size & 1)
  }
  return out
}

class SpriteStore {
  private files = new Map<string, Promise<ArrayBuffer>>()
  private ready = new Map<string, ArrayBuffer>()
  private loops = new Map<string, string>()

  private load(key: string) {
    let p = this.files.get(key)
    if (!p) {
      p = fetch(asset(`/sprites/${key}.webp`)).then((r) => { if (!r.ok) throw new Error(`Sprite ${key} is missing (${r.status})`); return r.arrayBuffer() })
        .then((b) => { this.ready.set(key, b); return b })
      p.catch(() => this.files.delete(key))
      this.files.set(key, p)
    }
    return p
  }
  /** Everything a list of fighters can show, mittens included. */
  async preload(fighters: Fighter[], onProgress?: (done: number, total: number) => void) {
    const keys = new Set<string>()
    for (const f of [...fighters, MITTEN]) for (const form of f.forms) for (const c of ['idle', 'walk', 'dead', ...form.moves.map((m) => m.clip)]) keys.add(`${form.sprite}/${c}`)
    let done = 0
    await Promise.all([...keys].map((k) => this.load(k).then(() => onProgress?.(++done, keys.size))))
  }
  /** Returns a URL to put in src, or null while the file is still on its way. */
  url(sprite: string, clip: Clip, speed: number): { url: string; once: boolean } | null {
    const key = `${sprite}/${clip}`, file = this.ready.get(key)
    if (!file) { void this.load(key).catch(() => {}); return null }
    const make = () => URL.createObjectURL(new Blob([retime(file, speed)], { type: 'image/webp' }))
    if (clip !== 'idle' && clip !== 'walk') return { url: make(), once: true }
    const k = `${key}@${speed}`
    let url = this.loops.get(k)
    if (!url) { url = make(); this.loops.set(k, url) }
    return { url, once: false }
  }
}
export const sprites = new SpriteStore()
