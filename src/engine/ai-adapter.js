// FASE 3 (opcional): IA cuando el motor tradicional no entiende.
//
// Regla de oro: la clave del proveedor de IA NUNCA va en el navegador.
// El widget llama a un endpoint propio del Municipio (función serverless / backend) que:
//   1) recibe { message, candidates, history },
//   2) consulta el modelo usando como única fuente de verdad la base de conocimiento
//      (los mismos JSON / la tabla `intents` de Supabase),
//   3) devuelve { text, actions? } o { text: null } si no tiene respuesta segura.
//
// Para activarla: poné "ai": { "enabled": true } en src/data/config.json y definí VITE_AI_ENDPOINT.

export function createRemoteAiFallback({ endpoint, timeoutMs = 8000 }) {
  return async function aiFallback({ text, ctx, candidates }) {
    if (!endpoint) return null
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, candidates, lastIntentId: ctx.lastIntentId }),
        signal: controller.signal,
      })
      if (!res.ok) return null
      const data = await res.json()
      return data?.text ? { text: String(data.text), actions: Array.isArray(data.actions) ? data.actions : [] } : null
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }
}
