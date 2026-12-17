import { byId } from '../engine/fighters'
import { game, type Snapshot, type UnitInfo } from '../game/game'

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

function Bar({ u, side }: { u: UnitInfo; side: 'a' | 'b' }) {
  const k = Math.max(0, Math.min(1, u.hp / u.maxHp))
  return (
    <div className={`hp hp-${side}`}>
      <div className="hp-name"><span>{u.name}</span>{u.mood && <em>{u.mood}</em>}</div>
      <div className="hp-track"><div className="hp-lag" style={{ transform: `scaleX(${k})` }} /><div className="hp-fill" style={{ transform: `scaleX(${k})` }} /></div>
      <div className="hp-num">{u.hp} / {u.maxHp}</div>
    </div>
  )
}

export function Hud({ s }: { s: Snapshot }) {
  const [a, b] = s.units
  return (
    <div className="hud" aria-hidden={s.phase === 'loading'}>
      {s.mode === 'duel' && a && b && (<><Bar u={a} side="a" /><div className="hud-clock">{clock(s.time)}</div><Bar u={b} side="b" /></>)}
      {s.mode === 'brawl' && (
        <ul className="roll">
          {s.units.map((u) => <li key={u.uid} data-out={!u.alive} style={{ ['--c' as string]: byId(u.id).color }}><span>{u.name}</span><i style={{ transform: `scaleX(${u.hp / u.maxHp})` }} /></li>)}
        </ul>
      )}
      {s.phase === 'loading' && <div className="notice">Loading containment records, {Math.round(s.progress * 100)}%</div>}
      {s.phase === 'failed' && <div className="notice">CONTAINMENT DATA ERROR: Some sprite files failed to load. <button className="btn" onClick={() => game.retryLoad()}>Retry loading</button></div>}
      {s.phase === 'over' && <div className="notice notice-result">{s.result}</div>}
    </div>
  )
}
