import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { game } from '../game/game'
import { Controls } from './Controls'
import { Hud } from './Hud'
import { Ledger } from './Ledger'
import { Rack } from './Rack'
import { Slot } from './Slot'

export const useGame = () => useSyncExternalStore(game.subscribe, game.snapshot)

export function App() {
  const s = useGame()
  const stage = useRef<HTMLDivElement>(null)
  const [cinema, setCinema] = useState(false)
  const [awake, setAwake] = useState(true)
  const [slot, setSlot] = useState<'a' | 'b'>('a')

  useEffect(() => game.attach(stage.current!), [])

  const enter = useCallback(() => {
    setCinema(true); setAwake(true)
    document.documentElement.requestFullscreen?.().catch(() => {}) // fills the window if the browser says no
  }, [])
  const leave = useCallback(() => {
    setCinema(false)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [])

  // leaving full screen with Esc also leaves Cinema mode
  useEffect(() => {
    const f = () => { if (!document.fullscreenElement) setCinema(false) }
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])

  useEffect(() => {
    document.body.classList.toggle('cinema', cinema)
    if (!cinema) return
    let t = window.setTimeout(() => setAwake(false), 2200)
    const wake = () => { setAwake(true); clearTimeout(t); t = window.setTimeout(() => setAwake(false), 1800) }
    window.addEventListener('pointermove', wake); window.addEventListener('pointerdown', wake)
    return () => { clearTimeout(t); window.removeEventListener('pointermove', wake); window.removeEventListener('pointerdown', wake) }
  }, [cinema])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const onControl = (e.target as HTMLElement).closest('button, input, a, select')
      const k = e.key.toLowerCase()
      if (k === 'c') { if (cinema) leave(); else enter() }
      else if (k === 'escape' && cinema) leave()
      else if (k === ' ' && !onControl) { e.preventDefault(); if (game.snapshot().phase !== 'fighting') game.start() }
      else if (k === 'r') game.replay()
      else if (k === '1' || k === '2' || k === '4') game.setSpeed(Number(k) as 1 | 2 | 4)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [cinema, enter, leave])

  const choose = (id: string) => {
    if (s.mode === 'brawl') { game.toggleCrowd(id); return }
    game.pick(slot, id); setSlot(slot === 'a' ? 'b' : 'a')
  }

  return (
    <div className={cinema ? 'cinema-root' : ''} data-awake={awake}>
      <header className="chrome mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <div className="facility-brand">
          <p className="facility-kicker">LOBOTOMY CORPORATION // MANAGEMENT TERMINAL</p>
          <h1 className="wordmark">ABNORMALITY BATTLE SIMULATOR</h1>
          <p className="facility-subtitle">SEPHIRAH CONTAINMENT NETWORK · CENTRAL FACILITY</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn btn-quiet" aria-pressed={s.sfx} onClick={() => game.setSound('sfx', !s.sfx)}>{s.sfx ? 'Sound on' : 'Sound off'}</button>
          <button className="btn btn-quiet" aria-pressed={s.music} onClick={() => game.setSound('music', !s.music)}>{s.music ? 'Music on' : 'Music off'}</button>
        </div>
      </header>

      <main>
        <section className="stage-wrap" aria-label="Containment arena">
          <div className="containment-banner">
            <span>MAIN CONTAINMENT CHAMBER</span>
            <span>SEPHIRAH NETWORK // LIVE FEED</span>
            <span>CAMERA 01 · 60 HZ</span>
          </div>
          <div ref={stage} className="stage" data-alarm={s.alarm} />
          {!cinema && <Hud s={s} />}
          {cinema && (
            <div className="cinema-bar">
              {s.phase !== 'fighting' && <button className="btn btn-go" disabled={s.phase === 'loading'} onClick={() => game.start()}>{s.phase === 'over' ? 'Fight again' : 'Start fight'}</button>}
              {s.canReplay && <button className="btn" onClick={() => game.replay()}>Replay this fight</button>}
              <button className="btn" onClick={leave}>Leave Cinema mode</button>
            </div>
          )}
        </section>

        <div className="chrome mx-auto grid max-w-[1500px] gap-x-8 gap-y-6 px-4 pt-5 pb-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0">
            <Controls s={s} onCinema={enter} />
            {s.mode === 'duel' && (
              <div className="mt-6 grid gap-x-8 gap-y-5 md:grid-cols-2">
                <Slot side="a" id={s.a} active={slot === 'a'} onActivate={() => setSlot('a')} />
                <Slot side="b" id={s.b} active={slot === 'b'} onActivate={() => setSlot('b')} />
              </div>
            )}
            <Rack s={s} slot={slot} onChoose={choose} />
          </div>
          <Ledger log={s.log} phase={s.phase} />
        </div>
      </main>

      <footer className="chrome footer">
        <p>LOBOTOMY CORPORATION: ABNORMALITY BATTLE SIMULATOR is a free, non-commercial fan project.</p>
        <p>All Lobotomy Corporation characters, Abnormalities, names, and concepts belong to Project Moon. This project is unofficial and not affiliated with Project Moon.</p>
      </footer>
      <p className="sr-only" role="status">{s.result ?? ''}</p>
    </div>
  )
}
