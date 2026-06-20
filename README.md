# Drug Name or Typo? 💊

A fast-paced guessing game: in **2 minutes**, how many real prescription drugs can you tell apart from fakes?

- **Easy** — real drug vs. a Pokémon imposter
- **Hard** — real drug vs. a subtle typo of one
- **Super Hard** — real drug vs. typo vs. Pokémon (all three!)

Score chase with a live timer, streak counter, and an IP-keyed leaderboard (best 2-minute score per mode).

## Data

- **1,244 branded prescription drug names** from the [openFDA Drugs@FDA API](https://open.fda.gov/apis/drug/drugsfda/)
- **948 Pokémon names** from [PokéAPI](https://pokeapi.co/)
- Typos are generated on the fly with realistic mistakes (adjacent-key slips, transpositions, dropped/doubled letters, vowel swaps).

## Tech

- **Frontend:** React + Vite
- **Backend:** Express (leaderboard API, file-based storage)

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

> **Note:** the leaderboard is stored in a JSON file. On Render's free plan the filesystem
> is ephemeral, so the leaderboard resets on each restart/redeploy. To make it durable,
> upgrade off the free plan, attach a disk, and set `DATA_DIR` to the mount path (see the
> commented section in `render.yaml`).
