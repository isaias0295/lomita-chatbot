// Convierte los JSON "crudos" en la base de conocimiento lista para el motor:
// resuelve {{placeholders}} con config.json y las acciones "@atajo".

const TPL = /\{\{\s*([\w.]+)\s*\}\}/g

export function fill(str, config) {
  return String(str).replace(TPL, (m, path) => {
    const v = path.split('.').reduce((o, k) => (o == null ? o : o[k]), config)
    if (v == null) throw new Error(`Placeholder sin valor en config.json: ${m}`)
    return String(v)
  })
}

function fillDeep(value, config) {
  if (typeof value === 'string') return fill(value, config)
  if (Array.isArray(value)) return value.map((v) => fillDeep(v, config))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillDeep(v, config)]))
  return value
}

export function buildKnowledge({ config, categories, synonyms, files }) {
  const actions = fillDeep(config.actions || {}, config)
  const intents = []
  const ids = new Set()

  for (const file of files) {
    for (const raw of file.intents) {
      if (ids.has(raw.id)) throw new Error(`Intención duplicada: ${raw.id}`)
      ids.add(raw.id)
      const acciones = (raw.acciones || []).map((a) => {
        if (typeof a !== 'string') return fillDeep(a, config)
        const key = a.replace(/^@/, '')
        if (!actions[key]) throw new Error(`Acción desconocida "${a}" en intención ${raw.id}`)
        return actions[key]
      })
      intents.push({
        ...raw,
        categoria: raw.categoria || file.categoria,
        ultima_revision: raw.ultima_revision || file.ultima_revision,
        respuesta: fill(raw.respuesta || '', config),
        acciones,
      })
    }
  }
  return { config, categories, synonyms, actions, intents }
}
