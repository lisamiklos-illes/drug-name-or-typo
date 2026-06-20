import { DRUGS, POKEMON } from './data.js'

const QWERTY = {
  q: 'wa', w: 'qes', e: 'wrd', r: 'etf', t: 'ryg', y: 'tuh', u: 'yij',
  i: 'uok', o: 'ipl', p: 'ol', a: 'qsz', s: 'awdx', d: 'sefc', f: 'drgv',
  g: 'ftyhb', h: 'gyjn', j: 'hukm', k: 'jiml', l: 'kop', z: 'asx',
  x: 'zsdc', c: 'xdfv', v: 'cfgb', b: 'vghn', n: 'bhjm', m: 'njk',
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

// Produce a plausible misspelling of a real drug name.
export function makeTypo(word) {
  const strategies = ['adjacent', 'transpose', 'double', 'drop', 'vowel']
  for (let attempt = 0; attempt < 8; attempt++) {
    const strat = pick(strategies)
    const chars = word.split('')
    const lower = word.toLowerCase()
    const i = 1 + Math.floor(Math.random() * (word.length - 1)) // avoid first letter

    if (strat === 'adjacent') {
      const neighbors = QWERTY[lower[i]]
      if (neighbors) {
        const repl = pick(neighbors.split(''))
        chars[i] = word[i] === word[i].toUpperCase() ? repl.toUpperCase() : repl
      }
    } else if (strat === 'transpose' && i < word.length - 1) {
      ;[chars[i], chars[i + 1]] = [chars[i + 1], chars[i]]
    } else if (strat === 'double') {
      chars.splice(i, 0, chars[i])
    } else if (strat === 'drop' && word.length > 4) {
      chars.splice(i, 1)
    } else if (strat === 'vowel') {
      const vowels = 'aeiou'
      if (vowels.includes(lower[i])) {
        const repl = pick(vowels.split('').filter((v) => v !== lower[i]))
        chars[i] = word[i] === word[i].toUpperCase() ? repl.toUpperCase() : repl
      }
    }
    const result = chars.join('')
    if (result !== word) return result
  }
  return word.slice(0, 2) + word[1] + word.slice(2) // fallback: double 2nd char
}

const realDrugSet = new Set(DRUGS.map((d) => d.toLowerCase()))

// A real, non-colliding typo of some drug.
function aTypo() {
  for (let i = 0; i < 6; i++) {
    const drug = pick(DRUGS)
    const typo = makeTypo(drug)
    if (!realDrugSet.has(typo.toLowerCase())) return { text: typo, source: drug }
  }
  const drug = pick(DRUGS)
  return { text: makeTypo(drug), source: drug }
}

// One candidate round for a mode. answer = key of the correct choice.
function build(mode) {
  const coin = Math.random() < 0.5
  if (mode === 'easy') {
    // real drug vs Pokémon imposter
    return coin
      ? { text: pick(DRUGS), answer: 'real', kind: 'drug' }
      : (() => { const m = pick(POKEMON); return { text: m, answer: 'imposter', kind: 'pokemon', source: m } })()
  }
  if (mode === 'hard') {
    // real drug vs typo
    if (coin) return { text: pick(DRUGS), answer: 'real', kind: 'drug' }
    const t = aTypo()
    return { text: t.text, answer: 'typo', kind: 'typo', source: t.source }
  }
  // superhard: three-way — real drug vs typo vs Pokémon imposter
  const roll = Math.random()
  if (roll < 1 / 3) return { text: pick(DRUGS), answer: 'real', kind: 'drug' }
  if (roll < 2 / 3) {
    const t = aTypo()
    return { text: t.text, answer: 'typo', kind: 'typo', source: t.source }
  }
  const m = pick(POKEMON)
  return { text: m, answer: 'imposter', kind: 'pokemon', source: m }
}

// Build a round whose text hasn't been shown yet this session.
export function nextRound(mode, seen) {
  for (let i = 0; i < 40; i++) {
    const r = build(mode)
    const key = r.text.toLowerCase()
    if (!seen || !seen.has(key)) {
      seen?.add(key)
      return r
    }
  }
  return build(mode) // give up after 40 tries (pool effectively exhausted)
}

export const STATS = { drugs: DRUGS.length, pokemon: POKEMON.length }
