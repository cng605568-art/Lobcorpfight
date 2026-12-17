import { Resvg } from '@resvg/resvg-js'
import { resetIds, signals } from './lib.mjs'

const PAD_BOTTOM = 22
/** Frames per clip. Loops are fixed length, one-shots follow src/data/clips.json. */
export const clipInfo = (state, spec) => {
  if (state === 'idle') return { dur: 1.4, frames: 14, loop: 0, hits: [] }
  if (state === 'walk') return { dur: 0.64, frames: 8, loop: 0, hits: [] }
  if (state === 'dead') return { dur: 0.9, frames: 12, loop: 1, hits: [] }
  // long clips run at 9 fps to stay under the size cap
  return { dur: spec.dur, frames: Math.max(8, Math.round(spec.dur * (spec.dur > 2 ? 9 : 15))), loop: 1, hits: spec.hits }
}

/** Slightly different ink wobble every other frame, like a hand-drawn line on twos. */
const boil = (seed) => `<filter id="boil" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="2" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>`

export const frameSvg = (def, state, i, info, opts = {}) => {
  resetIds()
  const n = info.frames
  const t = info.loop === 0 ? (i / n) * info.dur : (i / (n - 1)) * info.dur
  const s = signals(state, t, info.dur, info.hits)
  s.form = def.form
  const seed = state === 'dead' && i > n - 4 ? 3 : 3 + (Math.floor(i / 2) % 4)
  const inner = def.draw(s)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${def.w}" height="${def.h}" viewBox="${-def.w / 2} ${-(def.h - PAD_BOTTOM)} ${def.w} ${def.h}"><defs>${boil(seed)}</defs>${opts.bg ? `<rect x="${-def.w / 2}" y="${-(def.h - PAD_BOTTOM)}" width="${def.w}" height="${def.h}" fill="${opts.bg}"/>` : ''}<g filter="url(#boil)">${inner}</g></svg>`
}
export const renderRaw = (svg) => {
  const r = new Resvg(svg).render()
  const data = Buffer.from(r.pixels)
  // resvg hands back premultiplied alpha, sharp expects straight alpha
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a && a < 255) for (let k = 0; k < 3; k++) data[i + k] = Math.min(255, Math.round((data[i + k] * 255) / a))
  }
  return { data, w: r.width, h: r.height }
}
