import { plain } from './normalize.js'

// Flujo guiado de reclamos. No registra nada por su cuenta: arma un mensaje listo
// para enviar por WhatsApp al CAV (canal oficial) y lo deja copiable.

export const TIPOS = {
  bache: 'Bache o calle rota',
  luminaria: 'Luminaria apagada o rota',
  basural: 'Basural o basura acumulada',
  recoleccion: 'Recolección que no pasó',
  arbol: 'Árbol o poda',
  limpieza: 'Limpieza, barrido o desagües',
  otro: 'Otro problema en la vía pública',
}

const TIPO_RULES = [
  ['bache', /(bache|pozo|calle|asfalto|hundimiento)/],
  ['luminaria', /(luminaria|luz|lampara|foco|alumbrado|farola)/],
  ['recoleccion', /(recoleccion|camion)/],
  ['basural', /(basural|basura|escombro)/],
  ['arbol', /(arbol|poda|rama)/],
  ['limpieza', /(limpieza|barrido|desague|zanja|yuyo|alcantarilla)/],
  ['otro', /(otro|problema)/],
]

export function parseTipo(text) {
  const t = plain(text)
  for (const [key, re] of TIPO_RULES) if (re.test(t)) return key
  return null
}

const CANCEL = /^(cancelar|salir|menu|inicio|volver|ya no quiero|no quiero|dejalo|olvidalo)$/

export function isCancel(text) {
  return CANCEL.test(plain(text))
}

const tipoChips = () => Object.values(TIPOS).map((label) => ({ label, text: label }))

export function startReclamo(preset = {}) {
  const data = {}
  if (preset.tipo) {
    data.tipo = preset.tipo
    return {
      flow: { id: 'reclamo', step: 'barrio', data },
      prompt: `Perfecto, reclamo por **${TIPOS[data.tipo].toLowerCase()}**. ¿En qué barrio o localidad es? (Podés escribir "cancelar" cuando quieras).`,
      chips: [],
    }
  }
  return {
    flow: { id: 'reclamo', step: 'tipo', data },
    prompt: '¿Qué tipo de problema es?',
    chips: tipoChips(),
  }
}

export function buildWhatsAppText(data) {
  const lines = [
    'Hola, quiero hacer un reclamo.',
    `Tipo: ${TIPOS[data.tipo]}`,
    `Barrio: ${data.barrio}`,
    `Dirección: ${data.direccion}`,
  ]
  if (data.detalle) lines.push(`Detalle: ${data.detalle}`)
  lines.push('(Mensaje armado con Lomita, asistente virtual)')
  return lines.join('\n')
}

// Devuelve { flow, replyText, chips, done, data }
export function stepReclamo(text, flow) {
  const raw = String(text || '').trim()
  const data = { ...flow.data }

  if (flow.step === 'tipo') {
    const tipo = parseTipo(raw)
    if (!tipo) {
      return { flow, prompt: 'No identifiqué el tipo de problema. Elegí una opción de la lista o contámelo con tus palabras.', chips: tipoChips() }
    }
    data.tipo = tipo
    return { flow: { ...flow, step: 'barrio', data }, prompt: `Anotado: **${TIPOS[tipo].toLowerCase()}**. ¿En qué barrio o localidad es?`, chips: [] }
  }

  if (flow.step === 'barrio') {
    if (raw.length < 3 || raw.length > 60) {
      return { flow, prompt: 'Necesito el nombre del barrio o localidad (por ejemplo: Banfield, Temperley, Llavallol).', chips: [] }
    }
    data.barrio = raw
    return { flow: { ...flow, step: 'direccion', data }, prompt: '¿En qué calle y altura? Si no sabés la altura, decime entre qué calles queda.', chips: [] }
  }

  if (flow.step === 'direccion') {
    if (raw.length < 4 || raw.length > 120) {
      return { flow, prompt: 'Escribime la calle y la altura (o entre qué calles). Por ejemplo: "Laprida 1234" o "Meeks entre Alsina y Sáenz".', chips: [] }
    }
    data.direccion = raw
    return {
      flow: { ...flow, step: 'detalle', data },
      prompt: '¿Querés agregar algún detalle que ayude a resolverlo? Si no, tocá "Saltar".',
      chips: [{ label: 'Saltar', text: 'saltar' }],
    }
  }

  if (flow.step === 'detalle') {
    const skip = plain(raw) === 'saltar' || plain(raw) === 'no' || plain(raw) === 'nada'
    if (!skip) data.detalle = raw.slice(0, 300)
    return { flow: null, done: true, data }
  }

  return { flow: null, done: true, data }
}
