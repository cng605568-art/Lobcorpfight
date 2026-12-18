import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import clips from '../src/data/clips.json'
import sprites from '../src/data/sprites.json'
import sharp from 'sharp'
import { SOUNDS } from '../src/game/audio'
import { retime } from '../src/game/sprites'
import { FIGHTERS, MITTEN } from '../src/engine/fighters'

const pub = join(__dirname, '..', 'public')
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))

describe('assets', () => {
  it('every clip the engine can play exists and is under 300 KB and 320 px', () => {
    for (const f of [...FIGHTERS, MITTEN]) for (const form of f.forms) {
      expect((sprites as Record<string, { h: number }>)[form.sprite].h).toBeLessThanOrEqual(320)
      for (const c of ['idle', 'walk', 'dead', ...form.moves.map((m) => m.clip)]) {
        const size = statSync(join(pub, 'sprites', form.sprite, `${c}.webp`)).size
        expect(size, `${form.sprite}/${c}`).toBeLessThan(300 * 1024)
      }
      for (const m of form.moves) expect((clips as Record<string, object>)[form.sprite]).toHaveProperty(m.clip)
    }
  })
  it('every sound the engine can ask for exists', () => {
    const named = [...FIGHTERS, MITTEN].flatMap((f) => f.forms.flatMap((x) => x.moves.flatMap((m) => [m.sfx, m.windupSfx ?? m.sfx])))
    for (const n of named) expect(SOUNDS as readonly string[]).toContain(n)
    for (const n of SOUNDS) expect(statSync(join(pub, 'audio', `${n}.mp3`)).size).toBeGreaterThan(500)
  })
  it('everything in /public adds up to less than 15 MB', () => {
    expect(walk(pub).reduce((n, f) => n + statSync(f).size, 0)).toBeLessThan(15 * 1024 * 1024)
  })
  it('speeds up a sprite by rewriting its frame times, without touching the original', async () => {
    const file = readFileSync(join(pub, 'sprites', 'padlock-nine', 'attack.webp'))
    const raw = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer
    const delays = async (b: ArrayBuffer) => (await sharp(Buffer.from(b), { animated: true }).metadata()).delay!
    const before = await delays(raw), fast = await delays(retime(raw, 4))
    expect(fast).toHaveLength(before.length)
    // retime never goes under 11 ms, because browsers play 10 ms and under as 100 ms
    fast.forEach((d, i) => expect(d).toBe(Math.max(11, Math.round(before[i] / 4))))
    expect(await delays(raw)).toEqual(before)
  })
})
