// A random ID this browser keeps forever, so the server can remember your name
// without knowing anything about you. Falls back to a per-tab ID if storage is blocked.
function playerId() {
  // randomUUID needs HTTPS or localhost; fall back to 16 random bytes as hex otherwise.
  const fresh = () =>
    crypto.randomUUID?.() ??
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  try {
    let id = localStorage.getItem('playerId')
    if (!id) localStorage.setItem('playerId', (id = fresh()))
    return id
  } catch {
    return (playerId.memo ??= fresh())
  }
}

async function req(url, opts) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', 'X-Player-Id': playerId() },
    ...opts,
  })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText)
  return res.json()
}

export const getMe = () => req('/api/me')
export const setMe = (name) => req('/api/me', { method: 'POST', body: JSON.stringify({ name }) })
export const postScore = (mode, score, total) =>
  req('/api/score', { method: 'POST', body: JSON.stringify({ mode, score, total }) }).catch(() => {})
export const getLeaderboard = (mode) => req(`/api/leaderboard?mode=${mode}`)
