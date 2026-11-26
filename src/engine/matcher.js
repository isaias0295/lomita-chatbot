import { levenshtein } from './normalize.js'

// Puntaje por coincidencia de palabras clave / sinónimos / ejemplos.
// - Las palabras raras (que aparecen en pocas intenciones) pesan más (IDF).
// - Los términos de varias palabras pesan más que los de una.
// - Tolera errores de tipeo (distancia de edición) en palabras de 5+ letras.
// - Usa el contexto de la conversación: intenciones relacionadas con la anterior suman.

export const MIN_SCORE = 2.0

export function buildIndex(intents, tk) {
  const N = intents.length
  const df = new Map()
  const entries = intents.map((intent) => {
    const terms = new Map()
    const add = (list, w, kind, ctxOnly = false) => {
      for (const phrase of list || []) {
        const tokens = tk.tokenize(phrase)
        if (!tokens.length) continue
        const key = `${ctxOnly ? 'c:' : ''}${tokens.join(' ')}`
        const prev = terms.get(key)
        if (!prev || prev.w < w) terms.set(key, { tokens, w, kind, ctxOnly })
      }
    }
    add(intent.palabras_clave, 2, 'clave')
    add(intent.sinonimos, 2, 'sinonimo')
    add(intent.ejemplos, 1, 'ejemplo')
    add(intent.solo_en_contexto, 2, 'contexto', true)
    const seen = new Set()
    for (const t of terms.values()) t.tokens.forEach((x) => seen.add(x))
    seen.forEach((x) => df.set(x, (df.get(x) || 0) + 1))
    return { intent, terms: [...terms.values()] }
  })
  const idf = (t) => 1 + Math.log(N / (df.get(t) || 1)) / 3
  const byId = new Map(entries.map((e) => [e.intent.id, e]))
  return { entries, byId, idf }
}

function fuzzyHas(tok, tokens) {
  if (tok.length < 5) return false
  const maxd = tok.length >= 8 ? 2 : 1
  for (const t of tokens) {
    if (t[0] !== tok[0] || Math.abs(t.length - tok.length) > maxd) continue
    if (levenshtein(t, tok) <= maxd) return true
  }
  return false
}

export function rank(index, tokens, ctx = {}) {
  if (!tokens.length) return []
  const set = new Set(tokens)
  const last = ctx.lastIntentId ? index.byId.get(ctx.lastIntentId)?.intent : null
  const out = []
  for (const { intent, terms } of index.entries) {
    const inContext = !!last && (last.id === intent.id || (last.relacionadas || []).includes(intent.id))
    let score = 0
    for (const term of terms) {
      if (term.ctxOnly && !inContext) continue
      const n = term.tokens.length
      let matched = 0
      let idfSum = 0
      for (const tk of term.tokens) {
        if (set.has(tk)) {
          matched += 1
          idfSum += index.idf(tk)
        } else if (fuzzyHas(tk, tokens)) {
          matched += 0.7
          idfSum += 0.7 * index.idf(tk)
        }
      }
      const need = term.kind === 'ejemplo' ? 0.75 : 0.7
      if (matched / n < need) continue
      score += term.w * (idfSum / n) * (1 + 0.4 * (n - 1))
    }
    if (score <= 0) continue
    if (last) {
      if ((last.relacionadas || []).includes(intent.id)) score += 1.2
      else if (last.categoria === intent.categoria) score += 0.3
    }
    out.push({ intent, score })
  }
  out.sort((a, b) => b.score - a.score)
  return out
}
