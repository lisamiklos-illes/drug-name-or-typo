import express from 'express'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
// On Render, set DATA_DIR to a persistent disk mount to keep the leaderboard across restarts.
const DB_PATH = join(process.env.DATA_DIR || __dirname, 'leaderboard.json')
const DIST_DIR = join(__dirname, '..', 'dist')
const PORT = process.env.PORT || 3001
const MODES = ['easy', 'hard', 'superhard']

// ---- persistence -----------------------------------------------------------
// Shape: { players: { [ip]: { name, stats: { [mode]: { bestStreak, correct, total } } } } }
function load() {
  if (!existsSync(DB_PATH)) return { players: {} }
  try {
    return JSON.parse(readFileSync(DB_PATH, 'utf8'))
  } catch {
    return { players: {} }
  }
}
let db = load()
let saveTimer = null
function save() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => writeFileSync(DB_PATH, JSON.stringify(db, null, 2)), 200)
}

// ---- helpers ---------------------------------------------------------------
const app = express()
app.set('trust proxy', true)
app.use(express.json())

function clientIp(req) {
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').replace(/^::ffff:/, '')
  return ip === '::1' ? '127.0.0.1' : ip
}

function blankStats() {
  return { bestScore: 0, bestAccuracy: 0, runs: 0 }
}

function player(ip) {
  if (!db.players[ip]) db.players[ip] = { name: null, stats: {} }
  return db.players[ip]
}

// ---- routes ----------------------------------------------------------------

// Who am I? (remembered by IP)
app.get('/api/me', (req, res) => {
  const p = db.players[clientIp(req)]
  res.json({ name: p?.name ?? null })
})

// Set / change my name
app.post('/api/me', (req, res) => {
  const name = String(req.body?.name ?? '').trim().slice(0, 20)
  if (!name) return res.status(400).json({ error: 'name required' })
  player(clientIp(req)).name = name
  save()
  res.json({ name })
})

// Record a finished 2-minute run
app.post('/api/score', (req, res) => {
  const { mode, score, total } = req.body ?? {}
  if (!MODES.includes(mode)) return res.status(400).json({ error: 'bad mode' })
  const p = player(clientIp(req))
  if (!p.name) return res.status(409).json({ error: 'no name set' })
  const s = (p.stats[mode] ??= blankStats())
  s.runs += 1
  const sc = Number(score) || 0
  const tot = Number(total) || 0
  // Keep the player's best run (by score), recording that run's accuracy.
  if (sc > s.bestScore) {
    s.bestScore = sc
    s.bestAccuracy = tot ? Math.round((sc / tot) * 100) : 0
  }
  save()
  res.json({ ok: true, bestScore: s.bestScore })
})

// Leaderboard for a mode, ranked by best 2-min score then accuracy
app.get('/api/leaderboard', (req, res) => {
  const mode = MODES.includes(req.query.mode) ? req.query.mode : 'hard'
  const rows = Object.values(db.players)
    .filter((p) => p.name && p.stats[mode]?.runs > 0)
    .map((p) => ({
      name: p.name,
      bestScore: p.stats[mode].bestScore,
      accuracy: p.stats[mode].bestAccuracy,
    }))
    .sort((a, b) => b.bestScore - a.bestScore || b.accuracy - a.accuracy)
    .slice(0, 10)
  res.json({ mode, rows })
})

// In production, serve the built React app and let client routing handle the rest.
if (existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR))
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(join(DIST_DIR, 'index.html'))
    }
    next()
  })
}

app.listen(PORT, () => console.log(`server listening on http://localhost:${PORT}`))
