import { useState } from 'react'
import { DAMAGE, DAMAGE_TYPES, byId, resistLabel } from '../engine/fighters'
import { stillUrl } from '../game/sprites'

export function Slot({ side, id, active, onActivate }: { side: 'a' | 'b'; id: string; active: boolean; onActivate: () => void }) {
  const f = byId(id)
  const [pickedForm, setForm] = useState({ id, n: 0 })
  const n = pickedForm.id === id ? pickedForm.n : 0
  const form = f.forms[n]
  return (
    <section className={`slot slot-${side}`} data-active={active} aria-label={`Containment unit ${side.toUpperCase()}: ${f.name}`}>
      <button className="slot-head" aria-pressed={active} onClick={onActivate}>
        <img src={stillUrl(f, n)} alt="" width={96} height={96} />
        <span className="min-w-0">
          <span className="slot-unit-code">CONTAINMENT UNIT {side.toUpperCase()} // RECORD {String(f.tag).padStart(2, '0')}</span>
          <span className="slot-name">{f.name}</span>
          <span className="slot-grade" data-grade={f.grade}>{f.grade} RISK CLASS · {form.hp} HP</span>
          <span className="slot-hint">{active ? 'Select a record below to reassign' : `Reassign unit ${side.toUpperCase()}`}</span>
        </span>
      </button>
      <p className="slot-trick">{f.trick}</p>
      {f.quote && <p className="slot-quote">“{f.quote}”</p>}
      {f.forms.length > 1 && (
        <div className="choice choice-small" role="group" aria-label={`${f.name} phase`}>
          {f.forms.map((_, i) => <button key={i} aria-pressed={i === n} onClick={() => setForm({ id, n: i })}>Phase {i + 1}</button>)}
        </div>
      )}
      <dl className="resists">
        {DAMAGE_TYPES.map((t) => (
          <div key={t} style={{ ['--c' as string]: DAMAGE[t].color }}>
            <dt>{DAMAGE[t].name}</dt>
            <dd><b>{form.resist[t].toFixed(1)}</b> {resistLabel(form.resist[t])}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
