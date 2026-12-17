import { describe, expect, it } from 'vitest'
import { Battle, CLOSING_TIME } from '../src/engine/battle'
import { DAMAGE_TYPES, FIGHTERS, byId } from '../src/engine/fighters'
import type { BattleEvent, Modifiers } from '../src/engine/types'

const calm: Modifiers = { mittens: false, alarm: 0 }
const duel = (a: string, b: string, seed = 1, mods = calm) => new Battle([{ fighter: byId(a), team: 'a' }, { fighter: byId(b), team: 'b' }], seed, mods)
const play = (b: Battle, until: (b: Battle, e: BattleEvent[]) => boolean, limit = 300) => {
  const all: BattleEvent[] = []
  while (!b.over && b.time < limit) { b.step(); const e = b.drain(); all.push(...e); if (until(b, e)) break }
  return all
}
const never = () => false

describe('roster', () => {
  it('has 12 fighters with unique ids and tags', () => {
    expect(FIGHTERS).toHaveLength(12)
    expect(new Set(FIGHTERS.map((f) => f.id)).size).toBe(12)
    expect(FIGHTERS.map((f) => f.tag)).toEqual([...Array(12)].map((_, i) => i + 1))
  })
  it('keeps every resistance between -1 and 2', () => {
    for (const f of FIGHTERS) for (const form of f.forms) for (const t of DAMAGE_TYPES) { expect(form.resist[t]).toBeGreaterThanOrEqual(-1); expect(form.resist[t]).toBeLessThanOrEqual(2) }
  })
})

describe('battle', () => {
  it('replays exactly from the same seed', () => {
    const a = play(duel('spare-key', 'padlock-nine', 99, { mittens: true, alarm: 1 }), never), b = play(duel('spare-key', 'padlock-nine', 99, { mittens: true, alarm: 1 }), never)
    expect(a).toEqual(b)
  })
  it('always finishes, for every pairing and both alarms', () => {
    for (const a of FIGHTERS) for (const b of FIGHTERS) {
      const t = duel(a.id, b.id, a.tag * 50 + b.tag, { mittens: (a.tag + b.tag) % 2 === 0, alarm: (a.tag % 3) as 0 | 1 | 2 })
      t.runToEnd(200)
      expect(t.over, `${a.id} v ${b.id} at ${t.time}`).toBe(true)
    }
  })
  it('finishes a 12-way free-for-all with one winner at most', () => {
    const t = new Battle(FIGHTERS.map((f) => ({ fighter: f, team: f.id })), 5, { mittens: true, alarm: 2 })
    t.runToEnd(240)
    expect(t.over).toBe(true)
    expect(t.fighters().filter((u) => u.alive).length).toBeLessThanOrEqual(1)
  })
  it('keeps everyone on the platform', () => {
    const t = new Battle(FIGHTERS.map((f) => ({ fighter: f, team: f.id })), 12, calm)
    play(t, (b) => { for (const u of b.fighters()) { expect(u.x).toBeGreaterThanOrEqual(110); expect(u.x).toBeLessThanOrEqual(1490); expect(Number.isFinite(u.hp)).toBe(true) } return false })
  })
})

describe('tricks', () => {
  it('Clasp only snaps after it is hit', () => {
    let hurt = false
    play(duel('clasp', 'padlock-nine', 3), (b, e) => {
      const snap = b.fighters()[0].action?.move.id === 'snap'
      if (snap) expect(hurt).toBe(true)
      if (e.some((x) => x.kind === 'damage' && x.uid === b.fighters()[0].uid)) hurt = true
      return snap
    })
    expect(hurt).toBe(true)
  })
  it('Ten-Past is done after three blasts', () => {
    const ev = play(duel('ten-past', 'dead-air', 4), never)
    expect(ev.filter((e) => e.kind === 'fx' && e.name === 'boom').length).toBeLessThanOrEqual(3)
  })
  it("Ferrule's tip goes through more than one target", () => {
    const t = new Battle([{ fighter: byId('ferrule'), team: 'a' }, { fighter: byId('padlock-nine'), team: 'b' }, { fighter: byId('dead-air'), team: 'b' }], 2, calm)
    t.units[0].x = 150; t.units[1].x = 800; t.units[2].x = 1000
    let both = false
    play(t, (b) => { both ||= b.projectiles.some((p) => p.kind === 'bolt' && p.hit.length === 2); return both })
    expect(both).toBe(true)
  })
  it('Padlock Nine rages only when Spare Key is alive', () => {
    const t = duel('padlock-nine', 'spare-key', 6); t.step(); t.step()
    expect(t.units[0].rage).toBe(true)
    const u = duel('padlock-nine', 'clasp', 6); u.step(); u.step()
    expect(u.units[0].rage).toBe(false)
  })
  it('Last Slide turns into its burning form instead of dying', () => {
    let hot = false
    play(duel('last-slide', 'second-chair', 8), (b) => (hot ||= b.units[0].form === 1))
    expect(hot).toBe(true)
  })
  it('Overpacked eats mittens, heals and reaches full size', () => {
    let full = false
    const t = duel('overpacked', 'clasp', 8, { mittens: true, alarm: 0 }); t.units[1].hp = t.units[1].maxHp = 1e6
    const ev = play(t, (b) => (full ||= b.units[0].form === 2))
    expect(ev.some((e) => e.kind === 'fx' && e.name === 'gulp')).toBe(true)
    expect(full).toBe(true)
  })
  it('Second Chair opens by itself if nobody breaks the case', () => {
    const t = duel('second-chair', 'ferrule', 1); t.units[1].hp = t.units[1].maxHp = 1e6; t.units[0].hp = t.units[0].maxHp = 1e6
    while (t.time < 17) t.step()
    expect(t.units[0].form).toBe(1)
  })
  it('Lullaby Box puts people to sleep', () => {
    let slept = false
    play(duel('lullaby-box', 'padlock-nine', 8), (b) => (slept ||= b.units[1].sleep > 0))
    expect(slept).toBe(true)
  })
  it('negative resistance heals, until closing time', () => {
    const t = duel('running-fare', 'running-fare', 8), u = t.units[0]
    expect(t.multiplier(u, 'toll', null).total).toBeLessThan(0)
    while (t.time < CLOSING_TIME + 1 && !t.over) t.step()
    expect(t.multiplier(u, 'toll', null).total).toBeGreaterThan(0)
  })
  it('the alarm raises damage', () => {
    const at = (alarm: 0 | 1 | 2) => { const t = duel('clasp', 'ferrule', 1, { mittens: false, alarm }); return t.multiplier(t.units[0], 'toll', null).total }
    expect(at(1)).toBeGreaterThan(at(0)); expect(at(2)).toBeGreaterThan(at(1))
  })
})
