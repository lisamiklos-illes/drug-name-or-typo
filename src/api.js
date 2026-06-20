async function req(url, opts) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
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
