import { useLayoutEffect, useRef } from 'react'
import { DAMAGE } from '../engine/fighters'
import type { LogLine, Phase } from '../game/game'

const stamp = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`

/** Presentation adapter: the seeded engine events remain untouched. */
function facilityMessage(message: string) {
  if (message === 'The station is closing. Everything hurts more from here.') return '[GEBURA / COMBAT] Closing protocol initiated. Damage output has been escalated.'
  if (message === 'Stray mittens wander onto the platform.') return '[MALKUTH / SAFETY] Clerk units have entered the containment arena.'
  if (message === 'Padlock Nine sees Spare Key. It has been waiting for this.') return '[GEBURA / BREACH RESPONSE] Little Red Riding Hooded Mercenary has acquired its prey — Big and Will be Bad Wolf detected.'
  if (message.startsWith('Nobody came back for Second Chair.')) return "[BINAH / CONTAINMENT] Nothing There has entered Phase 3 — 'Goodbye'."
  if (message.startsWith('Ten-Past goes off.')) return message.replace('Ten-Past goes off.', '[MALKUTH / SAFETY] Scorched Girl detonated.')
  if (message.startsWith('Last Slide burns White screen down the whole platform.')) return '[TIPHERETH / CONTROL] Queen of Hatred has unleashed a full-containment beam.'
  if (message === 'Dead Air broadcasts. Everyone hears it.') return '[HOKMA / MONITORING] Blue Star emitted a facility-wide pulse.'
  if (message === 'Spare Key jingles and picks up speed.') return '[GEBURA / COMBAT] Big and Will be Bad Wolf is enraged and accelerating.'
  if (message === 'Clasp felt that.') return '[NETZACH / INCIDENT REPORT] Punishing Bird retaliated against the source of damage.'
  if (message.includes('Overpacked swallows ')) return '[HOD / FACILITY STATUS] ' + message.replace('Overpacked swallows', 'Mountain of Smiling Bodies consumed')
  if (message.includes('falls asleep.')) return '[YESOD / SECURITY] ' + message.replace('falls asleep.', 'has been mesmerized by Big Bird.')
  if (message.includes('The lid comes down on ')) return '[YESOD / SECURITY] ' + message.replace('The lid comes down on ', 'Big Bird has devoured ')
  if (message.includes('is claimed by')) return message.replace('is claimed by', 'was neutralized by')
  if (message.includes('has rung itself out.')) return message.replace('has rung itself out.', 'was lost during its own detonation.')
  if (message.includes('winds up ')) return message.replace('winds up', 'is preparing')
  return message
    .replaceAll('Ten-Past', 'Scorched Girl')
    .replaceAll('Last Slide', 'Queen of Hatred')
    .replaceAll('Dead Air', 'Blue Star')
    .replaceAll('Overpacked', 'Mountain of Smiling Bodies')
    .replaceAll('Spare Key', 'Big and Will be Bad Wolf')
    .replaceAll('Padlock Nine', 'Little Red Riding Hooded Mercenary')
    .replaceAll('Second Chair', 'Nothing There')
    .replaceAll('Clasp', 'Punishing Bird')
    .replaceAll('Ferrule', 'Der Freischütz')
    .replaceAll('No Such Address', 'Funeral of the Dead Butterflies')
    .replaceAll('Lullaby Box', 'Big Bird')
    .replaceAll('Running Fare', 'Judgement Bird')
    .replaceAll('Stray mitten', 'Clerk')
}

export function Ledger({ log, phase }: { log: LogLine[]; phase: Phase }) {
  const box = useRef<HTMLOListElement>(null)
  const stick = useRef(true)
  useLayoutEffect(() => { const b = box.current; if (b && stick.current) b.scrollTop = b.scrollHeight }, [log])
  return (
    <section className="ledger" aria-labelledby="ledger-title">
      <h2 id="ledger-title">FACILITY EVENT LOG</h2>
      <ol ref={box} tabIndex={0} aria-label="Fight log" onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 40 }}>
        {log.length === 0 && <li className="ledger-empty">{phase === 'loading' ? 'Loading facility telemetry...' : 'No active incidents. Initiate a containment simulation to populate the event stream.'}</li>}
        {log.map((l) => (
          <li key={l.id} data-tone={l.tone} style={l.type ? { ['--c' as string]: DAMAGE[l.type].color } : undefined} data-typed={!!l.type}>
            <time>{stamp(l.t)}</time><span>{facilityMessage(l.text)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
