# Drug Name or Typo? 💊

A fast-paced guessing game: in **2 minutes**, how many real prescription drugs can you tell apart from fakes?

- **Easy** — real drug vs. a Pokémon imposter
- **Hard** — real drug vs. a subtle typo of one
- **Super Hard** — real drug vs. typo vs. Pokémon (all three!)

Score chase with a live timer, streak counter, and a shared leaderboard (best 2-minute score per mode).

Players are remembered by IP address so they don't have to retype their name, but only a
salted hash of the IP is stored — never the IP itself. Heads-up: everyone behind the same
public IP (an office, a household, a café) counts as one player.

## Data

- **1,244 branded prescription drug names** from the [openFDA Drugs@FDA API](https://open.fda.gov/apis/drug/drugsfda/)
- **948 Pokémon names** from [PokéAPI](https://pokeapi.co/)
- Typos are generated on the fly with realistic mistakes (adjacent-key slips, transpositions, dropped/doubled letters, vowel swaps).

## Tech

- **Frontend:** React + Vite
- **Backend:** Express (leaderboard API; Upstash Redis in production, a JSON file locally)

## Run locally

```bash
npm install
npm run dev
```

`npm run dev` starts both the Vite dev server (http://localhost:5173) and the Express API
(http://localhost:3001) together; Vite proxies `/api` to the server.

## Production

```bash
npm run build   # builds the React app into dist/
npm start       # Express serves the API + the built frontend on $PORT
```

## Deploy (Render)

This repo includes `render.yaml`. Create a new **Blueprint** on [Render](https://render.com)
pointed at this repo and it will build and start automatically.

### Keeping the leaderboard (free)

Render's free filesystem is wiped on every restart, so the leaderboard lives in a free
[Upstash](https://upstash.com) Redis database instead:

1. Create a free Upstash account → **Create Database** (Redis, any region near your Render region).
2. On the database page, copy **UPSTASH_REDIS_REST_URL** and **UPSTASH_REDIS_REST_TOKEN**.
3. In Render, set those two environment variables on the service (the Blueprint will prompt
   for them). `IP_SALT` is generated automatically — don't change it, or everyone gets forgotten.

Without the Upstash variables the server falls back to `server/leaderboard.json` (fine for local dev).
