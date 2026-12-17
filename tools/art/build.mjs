// Draws every sprite and writes animated WebP into public/sprites/<id>/<state>.webp
// Usage: npm run art            (all)
//        npm run art -- clasp   (just one)
import sharp from 'sharp'
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { frameSvg, renderRaw, clipInfo } from './render.mjs'
import { roster } from './roster.mjs'

const root = new URL('../../', import.meta.url).pathname
const clips = JSON.parse(readFileSync(root + 'src/data/clips.json'))
const only = process.argv.slice(2)
const MAX_H = 320, MAX_BYTES = 300 * 1024
const meta = {}
let total = 0, count = 0

for (const [id, def] of Object.entries(roster)) {
  if (def.h > MAX_H) throw new Error(`${id} is ${def.h}px tall, limit is ${MAX_H}`)
  meta[id] = { w: def.w, h: def.h }
  if (only.length && !only.includes(id)) continue
  const dir = `${root}public/sprites/${id}`
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  for (const state of ['idle', 'walk', ...Object.keys(clips[id]), 'dead']) {
    const info = clipInfo(state, clips[id][state])
    const frames = []
    for (let i = 0; i < info.frames; i++) frames.push(renderRaw(frameSvg(def, state, i, info)).data)
    const delay = Math.round((info.dur * 1000) / info.frames)
    let quality = 82, alphaQuality = 90, file = `${dir}/${state}.webp`, size = Infinity
    while (size > MAX_BYTES && quality > 30) {
      await sharp(Buffer.concat(frames), { raw: { width: def.w, height: def.h * info.frames, channels: 4, pageHeight: def.h } })
        .webp({ quality, alphaQuality, effort: 4, loop: info.loop, delay: Array(info.frames).fill(delay) }).toFile(file)
      size = statSync(file).size; quality -= 12; alphaQuality -= 15
    }
    if (size > MAX_BYTES) throw new Error(`${file} is ${size} bytes`)
    total += size; count++
  }
  // still for menus
  const still = renderRaw(frameSvg(def, 'idle', 0, clipInfo('idle')))
  await sharp(still.data, { raw: { width: def.w, height: def.h, channels: 4 } }).trim().resize({ height: 160, withoutEnlargement: true }).webp({ quality: 84 }).toFile(`${dir}/still.webp`)
  console.log(id.padEnd(20), (total / 1024).toFixed(0).padStart(6), 'KB so far')
}
writeFileSync(root + 'src/data/sprites.json', JSON.stringify(meta, null, 2) + '\n')
console.log(`${count} clips, ${(total / 1048576).toFixed(2)} MB`)
