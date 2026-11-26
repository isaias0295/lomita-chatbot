import config from '../data/config.json'
import categories from '../data/categories.json'
import synonyms from '../data/synonyms.json'
import { buildKnowledge } from '../engine/knowledge.js'

const modules = import.meta.glob('../data/intents/*.json', { eager: true })
const localFiles = () => Object.values(modules).map((m) => m.default ?? m)

export function loadLocalKnowledge(configOverride = {}) {
  return buildKnowledge({ config: { ...config, ...configOverride }, categories, synonyms, files: localFiles() })
}

// FASE 2 (opcional): si hay Supabase configurado, el contenido editado desde la base
// reemplaza/agrega intenciones a los JSON locales. Si falla la red, se usa lo local.
export async function loadKnowledge({ supabaseUrl, supabaseKey, configOverride = {} } = {}) {
  if (!supabaseUrl || !supabaseKey) return loadLocalKnowledge(configOverride)
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3000)
    const res = await fetch(`${supabaseUrl}/rest/v1/intents?select=id,data,activo,updated_at`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const rows = await res.json()
    const remoteIds = new Set(rows.map((r) => r.id))
    const files = localFiles().map((f) => ({ ...f, intents: f.intents.filter((i) => !remoteIds.has(i.id)) }))
    const remote = rows.filter((r) => r.activo).map((r) => ({ ...r.data, id: r.id, ultima_revision: (r.updated_at || '').slice(0, 10) || undefined }))
    files.push({ categoria: 'general', ultima_revision: new Date().toISOString().slice(0, 10), intents: remote })
    return buildKnowledge({ config: { ...config, ...configOverride }, categories, synonyms, files })
  } catch (err) {
    console.warn('[Lomita] Sin conexión a Supabase, uso la base local.', err)
    return loadLocalKnowledge(configOverride)
  }
}
