import { useState, useEffect, useCallback, useRef } from 'react'
import { nextRound, STATS } from './game.js'
import { getMe, setMe, postScore, getLeaderboard } from './api.js'
import './App.css'

const MODES = {
  easy: {
    label: 'Easy',
    desc: 'Real drug vs. a Pokémon imposter',
    blurb: 'Real drug, or a Pokémon imposter?',
    choices: [
      { key: 'real', text: 'Real drug' },
      { key: 'imposter', text: 'Imposter' },
    ],
  },
  hard: {
    label: 'Hard',
    desc: 'Real drug vs. a typo of one',
    blurb: 'Real drug, or a typo of one?',
    choices: [
      { key: 'real', text: 'Real drug' },
      { key: 'typo', text: 'Typo' },
    ],
  },
  superhard: {
    label: 'Super Hard',
    desc: 'Real drug vs. typo vs. Pokémon imposter — all three!',
    blurb: 'Real drug, a typo, or a Pokémon imposter?',
    choices: [
      { key: 'real', text: 'Real drug' },
      { key: 'typo', text: 'Typo' },
      { key: 'imposter', text: 'Imposter' },
    ],
  },
}

// Hotkeys depend on choice count: 2 → arrows, 3 → number keys.
const hotkeysFor = (n) =>
  n === 2
    ? [{ code: 'ArrowLeft', label: '←' }, { code: 'ArrowRight', label: '→' }]
    : [{ code: '1', label: '1' }, { code: '2', label: '2' }, { code: '3', label: '3' }]
const MODE_KEYS = ['easy', 'hard', 'superhard']

const REVEALS = {
  drug: (r) => `✓ ${r.text} is a real branded drug.`,
  typo: (r) => `✗ Typo — the real spelling is ${r.source}.`,
  pokemon: (r) => `✗ ${r.text} is a Pokémon, not a drug.`,
}

const ROUND_SECS = 120

export default function App() {
  const [name, setName] = useState(null)
  const [view, setView] = useState('home') // home | game | board
  const [phase, setPhase] = useState('playing') // playing | over
  const [mode, setMode] = useState(null)
  const [round, setRound] = useState(null)
  const [answered, setAnswered] = useState(null) // { correct, round }
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [best, setBest] = useState(0)
  const [total, setTotal] = useState(0)
  const [timeLeft, setTimeLeft] = useState(ROUND_SECS)
  const seen = useRef(new Set())
  const endAt = useRef(0)
  const submitted = useRef(false)

  useEffect(() => {
    getMe().then((d) => d.name && setName(d.name)).catch(() => {})
  }, [])

  const start = (m) => {
    if (!name) return
    seen.current = new Set()
    submitted.current = false
    setMode(m)
    setPhase('playing')
    setScore(0)
    setStreak(0)
    setBest(0)
    setTotal(0)
    setTimeLeft(ROUND_SECS)
    setAnswered(null)
    setRound(nextRound(m, seen.current))
    endAt.current = Date.now() + ROUND_SECS * 1000
    setView('game')
  }

  const answer = useCallback(
    (key) => {
      if (phase !== 'playing' || !round || answered) return
      const correct = key === round.answer
      setAnswered({ correct, round })
      setTotal((t) => t + 1)
      const newStreak = correct ? streak + 1 : 0
      setStreak(newStreak)
      if (correct) {
        setScore((s) => s + 1)
        setBest((b) => Math.max(b, newStreak))
      }
    },
    [phase, round, answered, streak]
  )

  const next = useCallback(() => {
    setAnswered(null)
    setRound(nextRound(mode, seen.current))
  }, [mode])

  // Countdown ticker.
  useEffect(() => {
    if (view !== 'game' || phase !== 'playing') return
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((endAt.current - Date.now()) / 1000))
      setTimeLeft(left)
      if (left <= 0) setPhase('over')
    }, 250)
    return () => clearInterval(id)
  }, [view, phase])

  // Submit the run once, when time's up.
  useEffect(() => {
    if (view === 'game' && phase === 'over' && !submitted.current) {
      submitted.current = true
      postScore(mode, score, total)
    }
  }, [view, phase, mode, score, total])

  useEffect(() => {
    if (view !== 'game' || phase !== 'playing') return
    const cfg = MODES[mode]
    const hotkeys = hotkeysFor(cfg.choices.length)
    const onKey = (e) => {
      if (answered) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault()
          next()
        }
        return
      }
      const idx = hotkeys.findIndex((h) => h.code === e.key)
      if (idx !== -1) answer(cfg.choices[idx].key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, phase, mode, answered, answer, next])

  if (view === 'board') return <Leaderboard onBack={() => setView('home')} />

  if (view === 'home') {
    return (
      <div className="app home">
        <h1>
          Drug Name <span className="or">or</span> Typo?
        </h1>
        <p className="tagline">How many can you spot in 2 minutes?</p>

        <NameBox name={name} onSet={setName} />

        <div className="modes">
          {MODE_KEYS.map((m) => (
            <button
              key={m}
              className={`modebtn ${m}`}
              disabled={!name}
              onClick={() => start(m)}
            >
              <span className="mname">{MODES[m].label}</span>
              <span className="mdesc">{MODES[m].desc}</span>
            </button>
          ))}
        </div>

        <button className="link" onClick={() => setView('board')}>
          🏆 Leaderboard
        </button>
        <p className="src">
          {STATS.drugs.toLocaleString()} real drug names (openFDA) ·{' '}
          {STATS.pokemon.toLocaleString()} Pokémon (PokéAPI)
        </p>

        <footer className="credit">
          Created by{' '}
          <a href="https://Lisamiklos-illes.com" target="_blank" rel="noopener noreferrer">
            Lisa Miklos-Illes
          </a>
        </footer>
      </div>
    )
  }

  // ---- game view ----
  const cfg = MODES[mode]
  const pct = total ? Math.round((score / total) * 100) : 0
  const mm = Math.floor(timeLeft / 60)
  const ss = String(timeLeft % 60).padStart(2, '0')

  if (phase === 'over') {
    return (
      <div className="app over">
        <p className="timeup">⏱ Time!</p>
        <p className="finalscore">{score}</p>
        <p className="finallabel">correct in 2 minutes</p>
        <p className="finalmeta">
          {cfg.label} · {total} answered · {pct}% accuracy
        </p>
        <div className="overbtns">
          <button className="next" onClick={() => start(mode)} autoFocus>
            Play again
          </button>
          <button className="link" onClick={() => setView('board')}>
            🏆 Leaderboard
          </button>
          <button className="link" onClick={() => setView('home')}>
            ← Menu
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app game">
      <header>
        <button className="back" onClick={() => setView('home')}>
          ← Menu
        </button>
        <div className="badge">{cfg.label}</div>
        <div className={`timer ${timeLeft <= 15 ? 'low' : ''}`}>
          {mm}:{ss}
        </div>
        <div className="stats">
          <span title="Correct / total">
            {score}/{total}
            {total > 0 && <em> ({pct}%)</em>}
          </span>
          <span className="streak" title="Current streak">
            🔥 {streak}
          </span>
        </div>
      </header>

      <p className="prompt">{cfg.blurb}</p>

      <div className={`card ${answered ? (answered.correct ? 'right' : 'wrong') : ''}`}>
        <span className="word">{round.text}</span>
      </div>

      {!answered ? (
        <div className={`choices ${cfg.choices.length === 3 ? 'three' : ''}`}>
          {cfg.choices.map((c, i) => (
            <button key={c.key} className={`choice ${c.key}`} onClick={() => answer(c.key)}>
              {c.text}
              <kbd>{hotkeysFor(cfg.choices.length)[i].label}</kbd>
            </button>
          ))}
        </div>
      ) : (
        <div className="result">
          <p className={`verdict ${answered.correct ? 'ok' : 'bad'}`}>
            {answered.correct ? 'Correct!' : 'Nope.'}
          </p>
          <p className="reveal">{REVEALS[answered.round.kind](answered.round)}</p>
          <button className="next" onClick={next} autoFocus>
            Next <kbd>space</kbd>
          </button>
        </div>
      )}
    </div>
  )
}

function NameBox({ name, onSet }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState('')
  const [err, setErr] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    const trimmed = val.trim()
    if (!trimmed) return
    try {
      const d = await setMe(trimmed)
      onSet(d.name)
      setEditing(false)
      setErr('')
    } catch {
      setErr('Could not save name')
    }
  }

  if (name && !editing) {
    return (
      <p className="namebox">
        Playing as <strong>{name}</strong>{' '}
        <button className="link inline" onClick={() => { setVal(name); setEditing(true) }}>
          change
        </button>
      </p>
    )
  }

  return (
    <form className="namebox" onSubmit={submit}>
      <input
        autoFocus
        maxLength={20}
        placeholder="Enter your name to play"
        value={val}
        onChange={(e) => setVal(e.target.value)}
      />
      <button type="submit" className="save">Save</button>
      {err && <span className="err">{err}</span>}
    </form>
  )
}

function Leaderboard({ onBack }) {
  const [mode, setMode] = useState('hard')
  const [rows, setRows] = useState(null)

  useEffect(() => {
    setRows(null)
    getLeaderboard(mode).then((d) => setRows(d.rows)).catch(() => setRows([]))
  }, [mode])

  return (
    <div className="app board">
      <header>
        <button className="back" onClick={onBack}>← Menu</button>
        <h2>🏆 Leaderboard</h2>
      </header>

      <div className="tabs">
        {MODE_KEYS.map((m) => (
          <button
            key={m}
            className={`tab ${m === mode ? 'active' : ''}`}
            onClick={() => setMode(m)}
          >
            {MODES[m].label}
          </button>
        ))}
      </div>

      {rows === null ? (
        <p className="empty">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="empty">No scores yet — be the first!</p>
      ) : (
        <table className="lb">
          <thead>
            <tr><th>#</th><th>Name</th><th>Best (2 min)</th><th>Acc</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={i === 0 ? 'top' : ''}>
                <td>{i + 1}</td>
                <td className="nm">{r.name}</td>
                <td>{r.bestScore}</td>
                <td>{r.accuracy}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
