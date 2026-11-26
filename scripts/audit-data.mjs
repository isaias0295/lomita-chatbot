// Auditoría de contenido para quien mantiene la base de conocimiento.
//   npm run audit:data
// Detecta: datos sin verificar, datos viejos, frases que se reducen a una sola palabra,
// palabras clave repetidas entre intenciones y recuentos por categoría.
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createTokenizer } from '../src/engine/normalize.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data')
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf-8'))
const tk = createTokenizer(read('synonyms.json'))
const MAX_AGE_DAYS = 90
const today = new Date()

const intents = []
for (const f of readdirSync(join(root, 'intents')).filter((x) => x.endsWith('.json'))) {
  const file = read(join('intents', f))
  for (const i of file.intents) intents.push({ ...i, categoria: i.categoria || file.categoria, ultima_revision: i.ultima_revision || file.ultima_revision, _file: f })
}

const byCat = {}
const unverified = []
const stale = []
const collapsed = []
const owners = new Map()

for (const i of intents) {
  byCat[i.categoria] = (byCat[i.categoria] || 0) + 1
  if (i.verificar) unverified.push(i.id)
  const age = (today - new Date(i.ultima_revision)) / 86400000
  if (!i.ultima_revision || age > MAX_AGE_DAYS) stale.push(`${i.id} (${i.ultima_revision || 'sin fecha'})`)
  for (const list of ['palabras_clave', 'sinonimos', 'solo_en_contexto']) {
    for (const phrase of i[list] || []) {
      const raw = phrase.trim().split(/\s+/)
      const tokens = tk.tokenize(phrase)
      if (raw.length > 1 && tokens.length === 1) collapsed.push(`${i.id}: "${phrase}" → "${tokens[0]}"`)
      if (!tokens.length) collapsed.push(`${i.id}: "${phrase}" queda vacía`)
      const key = tokens.join(' ')
      if (list !== 'solo_en_contexto') owners.set(key, [...(owners.get(key) || []), i.id])
    }
  }
}
const shared = [...owners].filter(([, ids]) => new Set(ids).size > 1).map(([k, ids]) => `"${k}": ${[...new Set(ids)].join(', ')}`)

const section = (title, list) => {
  console.log(`\n${title} (${list.length})`)
  list.forEach((x) => console.log('  - ' + x))
}
console.log(`Intenciones: ${intents.length}`)
console.log('Por categoría:', Object.entries(byCat).map(([k, v]) => `${k}=${v}`).join(', '))
section('Datos a verificar con el área responsable', unverified)
section(`Sin revisar hace más de ${MAX_AGE_DAYS} días`, stale)
section('Frases que se reducen a UNA palabra (cuidado: pueden capturar consultas ajenas)', collapsed)
section('Palabras clave compartidas entre intenciones (puede generar desambiguación)', shared)

