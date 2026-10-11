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
// Shape: { players: { [playerId]: { name, stats: { [mode]: { bestScore, bestAccuracy, runs } } } } }
//
// If UPSTASH_REDIS_REST_URL/TOKEN are set (free Upstash Redis), the whole board is kept
// there under one key, so it survives restarts and redeploys. Otherwise (local dev) it's
// a JSON file. The game is tiny, so we hold it in memory and write it back debounced.
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN
const REDIS_KEY = 'leaderboard'

async function redis(...command) {
  const res = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
    body: JSON.stringify(command),
  })
  if (!res.ok) throw new Error(`redis ${command[0]} failed: ${res.status}`)
  return (await res.json()).result
}

async function load() {
  try {
    const raw = REDIS_URL
      ? await redis('GET', REDIS_KEY)
      : existsSync(DB_PATH) && readFileSync(DB_PATH, 'utf8')
    return raw ? JSON.parse(raw) : { players: {} }
  } catch (err) {
    // Refuse to start on a Redis error rather than overwrite the real board with an empty one.
    if (REDIS_URL) throw err
    return { players: {} }
  }
}
let db = await load()
let saveTimer = null
function save() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    const json = JSON.stringify(db)
    if (REDIS_URL) redis('SET', REDIS_KEY, json).catch((err) => console.error(err))
    else writeFileSync(DB_PATH, json)
  }, 200)
}

// ---- helpers ---------------------------------------------------------------
const app = express()
app.use(express.json())

// Each browser makes up a random ID once and sends it on every request, so players on
// the same network (an office, a household) stay separate. No IPs are stored.
function clientKey(req) {
  const id = req.get('X-Player-Id')
  return /^[A-Za-z0-9-]{16,64}$/.test(id ?? '') ? id : null
}

function blankStats() {
  return { bestScore: 0, bestAccuracy: 0, runs: 0 }
}

function player(key) {
  if (!db.players[key]) db.players[key] = { name: null, stats: {} }
  return db.players[key]
}

// ---- routes ----------------------------------------------------------------

// Who am I? (remembered per browser)
app.get('/api/me', (req, res) => {
  const p = db.players[clientKey(req)]
  res.json({ name: p?.name ?? null })
})

// Set / change my name
app.post('/api/me', (req, res) => {
  const name = String(req.body?.name ?? '').trim().slice(0, 20)
  if (!name) return res.status(400).json({ error: 'name required' })
  const key = clientKey(req)
  if (!key) return res.status(400).json({ error: 'player id required' })
  player(key).name = name
  save()
  res.json({ name })
})

// Record a finished 2-minute run
app.post('/api/score', (req, res) => {
  const { mode, score, total } = req.body ?? {}
  if (!MODES.includes(mode)) return res.status(400).json({ error: 'bad mode' })
  const p = db.players[clientKey(req)]
  if (!p?.name) return res.status(409).json({ error: 'no name set' })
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
