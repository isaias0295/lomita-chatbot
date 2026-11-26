import { createTokenizer, plain } from './normalize.js'
import { buildIndex, rank, MIN_SCORE } from './matcher.js'
import { detectEmergency } from './emergency.js'
import { TIPOS, startReclamo, stepReclamo, isCancel, buildWhatsAppText } from './flows.js'

const newCtx = () => ({ lastIntentId: null, lastCategory: null, flow: null, fallbacks: 0 })

/**
 * Motor de respuestas SIN IA. Es una función pura de (mensaje, contexto) -> respuestas.
 * Para sumar IA más adelante basta con pasar `aiFallback` (ver ai-adapter.js).
 */
export function createEngine(knowledge, options = {}) {
  const { config, categories, synonyms, intents, actions } = knowledge
  const tk = createTokenizer(synonyms)
  const index = buildIndex(intents, tk)
  const intentById = new Map(intents.map((i) => [i.id, i]))
  const catById = new Map(categories.categorias.map((c) => [c.id, c]))
  const aiFallback = options.aiFallback

  const catChip = (id) => ({ label: catById.get(id).label, category: id, icon: catById.get(id).icon })
  const mainChips = () => [...categories.menu.map(catChip), { label: 'Más temas', category: 'mas', icon: 'Ellipsis' }]
  const humanChip = { label: 'Hablar con una persona', intentId: 'humano', icon: 'Headset' }

  function relatedChips(intent) {
    const chips = (intent.relacionadas || [])
      .filter((id) => intentById.has(id))
      .slice(0, 3)
      .map((id) => ({ label: intentById.get(id).titulo, intentId: id }))
    chips.push({ label: 'Otros temas', intentId: 'ayuda' })
    return chips
  }

  function result(replies, ctx, meta) {
    return { replies, ctx, meta }
  }

  function startFlow(intent, ctx) {
    const { flow, prompt, chips } = startReclamo(intent.flow.preset)
    const text = intent.flow.preset ? prompt : `${intent.respuesta}\n\n${prompt}`
    return result(
      [{ kind: 'flow', intentId: intent.id, text, chips, actions: [] }],
      { ...ctx, flow, lastIntentId: intent.id, lastCategory: intent.categoria, fallbacks: 0 },
      { type: 'flow', intentId: intent.id },
    )
  }

  function answer(intent, ctx, extra = {}) {
    if (intent.flow) return startFlow(intent, ctx)
    const general = intent.categoria === 'general'
    const chips = intent.menu ? mainChips() : general ? [] : relatedChips(intent)
    const reply = {
      kind: intent.urgente ? 'emergency' : 'answer',
      intentId: intent.id,
      text: intent.respuesta,
      actions: intent.acciones || [],
      chips,
      feedback: !intent.urgente && !general,
    }
    const keep = general ? { lastIntentId: null, lastCategory: null } : { lastIntentId: intent.id, lastCategory: intent.categoria }
    return result([reply], { ...ctx, ...keep, flow: null, fallbacks: 0 }, { type: 'intent', intentId: intent.id, ...extra })
  }

  function showCategory(id, ctx) {
    if (id === 'mas') {
      return result(
        [{ kind: 'info', text: 'Estos son otros temas en los que puedo ayudarte:', chips: categories.menu_mas.map(catChip), actions: [] }],
        { ...ctx, flow: null },
        { type: 'category', category: 'mas' },
      )
    }
    const cat = catById.get(id)
    if (!cat) return null
    const list = intents
      .filter((i) => i.categoria === id && !i.solo_contexto)
      .sort((a, b) => Number(!!b.destacada) - Number(!!a.destacada))
      .slice(0, 7)
    const chips = list.map((i) => ({ label: i.titulo, intentId: i.id }))
    return result(
      [{ kind: 'info', text: `Esto puedo contarte sobre **${cat.label.toLowerCase()}**. Elegí uno o escribime tu consulta:`, chips, actions: [] }],
      { ...ctx, flow: null, lastCategory: id },
      { type: 'category', category: id },
    )
  }

  function emergency(rule, ctx) {
    return result(
      [{ kind: 'emergency', text: rule.text, actions: rule.actions.map((k) => actions[k]), chips: [{ label: 'Ver números de emergencia', intentId: 'emergencias_numeros' }], feedback: false }],
      ctx,
      { type: 'emergency', rule: rule.id },
    )
  }

  function finishReclamo(data, ctx) {
    const text = buildWhatsAppText(data)
    const resumen = [
      `**Tipo:** ${TIPOS[data.tipo]}`,
      `**Barrio:** ${data.barrio}`,
      `**Dirección:** ${data.direccion}`,
      data.detalle ? `**Detalle:** ${data.detalle}` : null,
    ].filter(Boolean)
    return result(
      [
        {
          kind: 'answer',
          intentId: 'reclamo_iniciar',
          text: `Listo, armé tu reclamo:\n${resumen.join('\n')}\n\nTodavía **no fue enviado**: se envía cuando tocás el botón de WhatsApp (si podés, adjuntá una foto del problema). También podés llamar al ${config.cav.tel1} o acercarte a ${config.cav.direccion}.`,
          actions: [
            { tipo: 'whatsapp', label: 'Enviar por WhatsApp al CAV', phone: config.cav.whatsapp_intl, text },
            { tipo: 'copy', label: 'Copiar el mensaje', text },
            actions.cav_tel,
          ],
          chips: [{ label: 'Hacer otro reclamo', intentId: 'reclamo_iniciar' }, { label: 'Consultar un reclamo', intentId: 'reclamo_estado' }, { label: 'Otros temas', intentId: 'ayuda' }],
          feedback: true,
        },
      ],
      { ...ctx, flow: null, lastIntentId: 'reclamo_iniciar', lastCategory: 'reclamos', fallbacks: 0 },
      { type: 'flow_done', intentId: 'reclamo_iniciar' },
    )
  }

  function advanceFlow(text, ctx) {
    const step = stepReclamo(text, ctx.flow)
    if (step.done) return finishReclamo(step.data, ctx)
    return result([{ kind: 'flow', text: step.prompt, chips: step.chips, actions: [] }], { ...ctx, flow: step.flow }, { type: 'flow', step: step.flow.step })
  }

  async function fallback(text, ctx, ranked) {
    if (aiFallback && config.ai?.enabled) {
      try {
        const ai = await aiFallback({ text, ctx, candidates: ranked.slice(0, 3).map((r) => r.intent.id) })
        if (ai?.text) {
          return result([{ kind: 'answer', text: ai.text, actions: ai.actions || [], chips: [humanChip, { label: 'Otros temas', intentId: 'ayuda' }], feedback: true, ai: true }], { ...ctx, fallbacks: 0 }, { type: 'ai' })
        }
      } catch {
        /* si la IA falla, seguimos con el fallback tradicional */
      }
    }
    const fallbacks = ctx.fallbacks + 1
    const insist = fallbacks >= 2
    return result(
      [
        {
          kind: 'fallback',
          text: insist
            ? 'Sigo sin entender tu consulta, y no quiero hacerte perder tiempo. Una persona del CAV te puede ayudar por estos canales:'
            : 'No estoy segura de haberte entendido. Probá con otras palabras o elegí un tema.',
          actions: insist ? [actions.cav_whatsapp, actions.cav_tel] : [],
          chips: insist ? [{ label: 'Otros temas', intentId: 'ayuda' }] : [...mainChips().slice(0, 6), humanChip],
          feedback: false,
        },
      ],
      { ...ctx, fallbacks },
      { type: 'fallback' },
    )
  }

  function disambiguate(top, ctx) {
    return result(
      [{ kind: 'info', text: '¿Te referís a alguna de estas opciones?', chips: [...top.map((r) => ({ label: r.intent.titulo, intentId: r.intent.id })), humanChip], actions: [] }],
      ctx,
      { type: 'disambiguation', candidates: top.map((r) => r.intent.id) },
    )
  }

  return {
    knowledge,
    getIntent: (id) => intentById.get(id),
    welcome() {
      return result(
        [{ kind: 'welcome', text: '¡Hola! Soy **Lomita**, tu asistente virtual del Municipio de Lomas de Zamora. ¿En qué te puedo ayudar?', chips: mainChips(), actions: [] }],
        newCtx(),
        { type: 'welcome' },
      )
    },
    feedbackDown(ctx) {
      return result(
        [{ kind: 'info', text: 'Gracias por avisarme, así aprendo. Podés probar con otras palabras o hablar con una persona del CAV.', chips: [humanChip, { label: 'Otros temas', intentId: 'ayuda' }], actions: [] }],
        ctx,
        { type: 'feedback_down' },
      )
    },
    async handle(input = {}, ctx0 = {}) {
      const ctx = { ...newCtx(), ...ctx0 }
      const text = String(input.text || '').trim()

      if (input.category) {
        const r = showCategory(input.category, ctx)
        if (r) return r
      }
      if (input.intentId && intentById.has(input.intentId)) return answer(intentById.get(input.intentId), ctx, { via: 'chip' })
      if (!text) return result([], ctx, { type: 'empty' })

      if (ctx.flow) {
        if (isCancel(text)) {
          return result(
            [{ kind: 'info', text: 'Listo, cancelé el reclamo. ¿Con qué otra cosa te ayudo?', chips: mainChips(), actions: [] }],
            { ...ctx, flow: null },
            { type: 'flow_cancel' },
          )
        }
        if (!['barrio', 'direccion'].includes(ctx.flow.step)) {
          const em = detectEmergency(text)
          if (em) return emergency(em, ctx)
        }
        return advanceFlow(text, ctx)
      }

      const em = detectEmergency(text)
      if (em) return emergency(em, ctx)

      const norm = tk.normalize(text)
      for (const cat of categories.categorias) {
        if (cat.alias.some((a) => plain(a) === norm)) return showCategory(cat.id, ctx)
      }

      let ranked = rank(index, tk.tokenize(text), ctx)
      if (ranked.some((r) => r.intent.categoria !== 'general' && r.score >= MIN_SCORE)) ranked = ranked.filter((r) => r.intent.categoria !== 'general')
      const [top, second] = ranked
      if (!top || top.score < MIN_SCORE) return fallback(text, ctx, ranked)

      if (second && second.score >= MIN_SCORE && second.score >= top.score * 0.85 && top.score < 5.5) {
        const near = ranked.filter((r) => r.score >= MIN_SCORE && r.score >= top.score * 0.85).slice(0, 3)
        return disambiguate(near, ctx)
      }
      return answer(top.intent, ctx, { score: Number(top.score.toFixed(2)) })
    },
  }
}
