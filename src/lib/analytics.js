// Estadísticas de uso SIN datos personales.
// - Siempre guarda un buffer local (útil para depurar).
// - Si hay Supabase configurado, envía los eventos a la tabla `chat_events`.
// - El texto de las consultas se guarda SOLO cuando Lomita no entendió (para mejorarla),
//   con números largos y emails enmascarados. Lo escrito dentro de un reclamo nunca se registra.

export function maskPII(text = '') {
  return String(text)
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/\d[\d\s.-]{4,}\d/g, '[num]')
    .slice(0, 200)
}

const KEY = 'lomita:events'

export function createAnalytics({ supabaseUrl, supabaseKey } = {}) {
  let session = null
  try {
    session = sessionStorage.getItem('lomita:sid')
    if (!session) {
      session = Math.random().toString(36).slice(2, 12)
      sessionStorage.setItem('lomita:sid', session)
    }
  } catch {
    session = 'anon'
  }

  function log(type, payload = {}) {
    const event = { type, session, ts: new Date().toISOString(), ...payload }
    try {
      const buf = JSON.parse(localStorage.getItem(KEY) || '[]')
      buf.push(event)
      localStorage.setItem(KEY, JSON.stringify(buf.slice(-200)))
    } catch {
      /* almacenamiento no disponible */
    }
    if (supabaseUrl && supabaseKey) {
      fetch(`${supabaseUrl}/rest/v1/chat_events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, Prefer: 'return=minimal' },
        body: JSON.stringify({ session_id: session, type, intent_id: payload.intentId ?? null, detail: payload }),
        keepalive: true,
      }).catch(() => {})
    }
  }

  return { log }
}
