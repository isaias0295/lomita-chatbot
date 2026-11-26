// Normalización de texto en español rioplatense: sin tildes, sin signos,
// sinónimos/abreviaturas, palabras vacías y un "stemming" liviano (plurales).

const STOP = new Set([
  'de', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'o', 'e', 'u', 'en', 'a', 'al', 'del', 'lo',
  'por', 'para', 'con', 'mi', 'mis', 'me', 'se', 'es', 'que', 'como', 'te', 'tu', 'su', 'si', 'hay', 'ya', 'muy',
  'le', 'les', 'nos',
])

export function plain(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Quita la "s" del plural y la "e" final de palabras largas: calle/calles, bache/baches.
export function stem(t) {
  if (/^\d+$/.test(t)) return t
  if (t.length > 3 && t.endsWith('s')) t = t.slice(0, -1)
  if (t.length >= 5 && t.endsWith('e')) t = t.slice(0, -1)
  return t
}

export function createTokenizer(synonyms = {}) {
  const rules = Object.entries(synonyms)
    .map(([from, to]) => [plain(from), plain(to)])
    .sort((a, b) => b[0].length - a[0].length)
    .map(([from, to]) => [new RegExp(`(^| )${from}(?= |$)`, 'g'), `$1${to}`])

  function normalize(text) {
    let t = plain(text)
    for (const [re, to] of rules) t = t.replace(re, to)
    return t
  }

  function tokenize(text) {
    return normalize(text)
      .split(' ')
      .filter((w) => w && !STOP.has(w))
      .map(stem)
  }

  return { normalize, tokenize }
}

export function levenshtein(a, b) {
  if (a === b) return 0
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[n]
}
