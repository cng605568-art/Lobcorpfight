import type { ReactNode } from 'react'
import { game, type Snapshot } from '../game/game'

function Choice<T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      <div className="choice">{options.map(([v, text]) => <button key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{text}</button>)}</div>
    </div>
  )
}
function Switch({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return <button className="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}><i aria-hidden="true" />{children}</button>
}

export function Controls({ s, onCinema }: { s: Snapshot; onCinema: () => void }) {
  const busy = s.phase === 'fighting'
  return (
    <section aria-label="Containment controls">
      <div className="flex flex-wrap items-center gap-3">
        {busy
          ? <button className="btn btn-go" onClick={() => game.stop()}>Emergency reset</button>
          : <button className="btn btn-go" disabled={s.phase === 'loading' || s.phase === 'failed'} onClick={() => game.start()}>{s.phase === 'over' ? 'Redeploy Abnormalities' : 'Initiate containment'}</button>}
        {s.canReplay && <button className="btn" onClick={() => game.replay()}>Replay recorded simulation</button>}
        <button className="btn" onClick={() => game.random()}>Random containment test</button>
        <button className="btn" onClick={onCinema}>Cinema mode</button>
      </div>
      <div className="mt-5 flex flex-wrap items-end gap-x-7 gap-y-4">
        <Choice label="Simulation mode" value={s.mode} options={[['duel', 'Duel'], ['brawl', 'Mass breach']]} onPick={(m) => game.setMode(m)} />
        <Choice label="Simulation speed" value={s.speed} options={[[1, '1x'], [2, '2x'], [4, '4x']]} onPick={(v) => game.setSpeed(v)} />
        <Choice label="Second / Third Trumpet" value={s.alarm} options={[[0, 'Inactive'], [1, 'Second Trumpet'], [2, 'Third Trumpet']]} onPick={(v) => game.setAlarm(v)} />
        <Switch on={s.mittens} onChange={(v) => game.setMittens(v)}>Spawn Clerks</Switch>
        <Switch on={s.numbers} onChange={(v) => game.setNumbers(v)}>Damage readout</Switch>
      </div>
      <p className="keys">Cinema mode isolates the live containment feed for recording. It supports wide and portrait framing.<span className="keys-only"> Keys: <kbd>Space</kbd> initiate, <kbd>R</kbd> replay, <kbd>C</kbd> cinema, <kbd>1</kbd> <kbd>2</kbd> <kbd>4</kbd> speed.</span></p>
    </section>
  )
}
