// Contact sheet for eyeballing the art: node tools/art/sheet.mjs out.png id:state[,id:state] [frames]
import sharp from 'sharp'
import { readFileSync } from 'node:fs'
import { frameSvg, renderRaw, clipInfo } from './render.mjs'
import { roster } from './roster.mjs'
const clips = JSON.parse(readFileSync(new URL('../../src/data/clips.json', import.meta.url)))
const [out, list, nArg] = process.argv.slice(2)
const per = Number(nArg || 5), CW = 300, CH = 220
const rows = list.split(',')
const comps = []
for (const [r, item] of rows.entries()) {
  const [id, state] = item.split(':')
  const def = roster[id], info = clipInfo(state, clips[id]?.[state])
  for (let c = 0; c < per; c++) {
    const i = Math.round((c / (info.loop === 0 ? per : per - 1)) * (info.loop === 0 ? info.frames : info.frames - 1)) % info.frames
    const { data, w, h } = renderRaw(frameSvg(def, state, i, info))
    const png = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).resize(CW, CH, { fit: 'contain', position: 'bottom', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    comps.push({ input: png, left: c * CW, top: r * CH })
  }
}
await sharp({ create: { width: per * CW, height: rows.length * CH, channels: 3, background: '#3c7f70' } }).composite(comps).png().toFile(out)
