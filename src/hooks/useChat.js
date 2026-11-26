import { useCallback, useEffect, useRef, useState } from 'react'
import { maskPII } from '../lib/analytics.js'

const KEY = 'lomita:chat:v1'
let seq = 0
const uid = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function initial(engine) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY))
    if (saved?.messages?.length) return saved
  } catch {
    /* sin sesión previa */
  }
  const w = engine.welcome()
  return { messages: w.replies.map((r) => ({ id: uid(), from: 'bot', ...r })), ctx: w.ctx }
}

export function useChat(engine, analytics) {
  const [state, setState] = useState(() => initial(engine))
  const [typing, setTyping] = useState(false)
  const latest = useRef(state)
  latest.current = state

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* almacenamiento no disponible */
    }
  }, [state])

  const send = useCallback(
    async (input) => {
      const label = input.label ?? input.text
      if (!label && !input.intentId && !input.category) return
      const inFlow = !!latest.current.ctx.flow
      if (label) setState((s) => ({ ...s, messages: [...s.messages, { id: uid(), from: 'user', text: label }] }))
      setTyping(true)
      const started = Date.now()
      const { replies, ctx, meta } = await engine.handle({ text: input.text, intentId: input.intentId, category: input.category }, latest.current.ctx)
      await new Promise((r) => setTimeout(r, reducedMotion() ? 0 : Math.max(0, 450 - (Date.now() - started))))
      setTyping(false)
      setState((s) => ({ ctx, messages: [...s.messages, ...replies.map((r) => ({ id: uid(), from: 'bot', ...r }))] }))

      if (meta.type === 'fallback' || meta.type === 'disambiguation') {
        analytics.log('fallback', { kind: meta.type, text: inFlow ? undefined : maskPII(input.text || '') })
      } else {
        analytics.log('message', { kind: meta.type, intentId: meta.intentId, score: meta.score, via: meta.via })
      }
    },
    [engine, analytics],
  )

  const rate = useCallback(
    (id, value) => {
      const msg = latest.current.messages.find((m) => m.id === id)
      setState((s) => ({ ...s, messages: s.messages.map((m) => (m.id === id ? { ...m, rating: value } : m)) }))
      analytics.log('feedback', { intentId: msg?.intentId, value })
      if (value === 'down') {
        const r = engine.feedbackDown(latest.current.ctx)
        setState((s) => ({ ...s, messages: [...s.messages, ...r.replies.map((x) => ({ id: uid(), from: 'bot', ...x }))] }))
      }
    },
    [engine, analytics],
  )

  const reset = useCallback(() => {
    const w = engine.welcome()
    setState({ messages: w.replies.map((r) => ({ id: uid(), from: 'bot', ...r })), ctx: w.ctx })
    analytics.log('reset')
  }, [engine, analytics])

  return { messages: state.messages, typing, send, rate, reset }
}
