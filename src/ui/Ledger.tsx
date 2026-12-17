import { useLayoutEffect, useRef } from 'react'
import { DAMAGE } from '../engine/fighters'
import type { LogLine, Phase } from '../game/game'

const stamp = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`

export function Ledger({ log, phase }: { log: LogLine[]; phase: Phase }) {
  const box = useRef<HTMLOListElement>(null)
  const stick = useRef(true)
  useLayoutEffect(() => { const b = box.current; if (b && stick.current) b.scrollTop = b.scrollHeight }, [log])
  return (
    <section className="ledger" aria-labelledby="ledger-title">
      <h2 id="ledger-title">Night desk log</h2>
      <ol ref={box} tabIndex={0} aria-label="Fight log" onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 40 }}>
        {log.length === 0 && <li className="ledger-empty">{phase === 'loading' ? 'Fetching items.' : 'Nothing to report. Start a fight and every hit is written down here.'}</li>}
        {log.map((l) => (
          <li key={l.id} data-tone={l.tone} style={l.type ? { ['--c' as string]: DAMAGE[l.type].color } : undefined} data-typed={!!l.type}>
            <time>{stamp(l.t)}</time><span>{l.text}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
