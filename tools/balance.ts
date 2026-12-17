// Win-rate table for every pairing: npm run balance -- 40
import { Battle } from '../src/engine/battle'
import { FIGHTERS } from '../src/engine/fighters'
const N = Number(process.argv[2] ?? 30), mittens = process.argv[3] === 'mittens'
const pad = (s: string, n: number) => s.slice(0, n).padEnd(n)
console.log(pad('', 17) + FIGHTERS.map((f) => pad(String(f.tag), 5)).join('') + ' avg   secs')
for (const a of FIGHTERS) {
  let row = pad(a.name, 17), sum = 0, time = 0
  for (const b of FIGHTERS) {
    let w = 0
    for (let i = 0; i < N; i++) { const flip = i % 2; const t = new Battle(flip ? [{ fighter: b, team: 'b' }, { fighter: a, team: 'a' }] : [{ fighter: a, team: 'a' }, { fighter: b, team: 'b' }], i * 7919 + a.tag * 31 + b.tag, { mittens, alarm: 0 }); const r = t.runToEnd(); if (r === 'a') w++; else if (!r) w += 0.5; time += t.time }
    sum += w; row += pad(String(Math.round((w / N) * 100)), 5)
  }
  console.log(row, pad(String(Math.round((sum / N / FIGHTERS.length) * 100)), 5), (time / N / FIGHTERS.length).toFixed(0))
}
