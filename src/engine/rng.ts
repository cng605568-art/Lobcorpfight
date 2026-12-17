/** mulberry32: tiny, fast and the same on every machine, so a seed replays a fight exactly. */
export const makeRng = (seed: number) => {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return { next, range: (lo: number, hi: number) => lo + (hi - lo) * next(), pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)] }
}
export const randomSeed = () => Math.floor(Math.random() * 0xffffffff)
