import { FIGHTERS } from '../engine/fighters'
import type { Snapshot } from '../game/game'
import { stillUrl } from '../game/sprites'

export function Rack({ s, slot, onChoose }: { s: Snapshot; slot: 'a' | 'b'; onChoose: (id: string) => void }) {
  const brawl = s.mode === 'brawl'
  return (
    <section className="mt-8" aria-labelledby="rack-title">
      <h2 id="rack-title" className="rack-title">{brawl ? `${s.crowd.length} / 12 Abnormalities deployed` : `Assign containment unit ${slot.toUpperCase()}`}</h2>
      {brawl && <p className="rack-note">Select a containment record to deploy or recall it. A mass breach requires at least three Abnormalities.</p>}
      <ul className="rack">
        {FIGHTERS.map((f) => {
          const isA = !brawl && s.a === f.id, isB = !brawl && s.b === f.id, inCrowd = brawl && s.crowd.includes(f.id)
          const mark = isA && isB ? 'ab' : isA ? 'a' : isB ? 'b' : inCrowd ? 'in' : ''
          return (
            <li key={f.id}>
              <button className="tag" data-mark={mark} data-dim={brawl && !inCrowd} aria-pressed={!!mark} onClick={() => onChoose(f.id)} title={f.found}>
                <span className="tag-hole" aria-hidden="true" />
                <img src={stillUrl(f, f.forms.length - 1)} alt="" loading="lazy" width={120} height={92} />
                <span className="tag-name">{f.name}</span>
                <span className="tag-grade" data-grade={f.grade}>{f.grade}</span>
                {(isA || isB) && <span className="tag-mark">{isA && isB ? 'A and B' : isA ? 'A' : 'B'}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
