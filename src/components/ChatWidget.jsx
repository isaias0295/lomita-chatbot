import { useEffect, useRef, useState } from 'react'
import { Send, X, RotateCcw, Headset, MessageCircle } from 'lucide-react'
import { useChat } from '../hooks/useChat.js'
import { BotBubble, UserBubble, TypingBubble } from './Message.jsx'

const TEASER_KEY = 'lomita:teaser'

export default function ChatWidget({ engine, analytics, avatar }) {
  const { messages, typing, send, rate, reset } = useChat(engine, analytics)
  const [open, setOpen] = useState(false)
  const [teaser, setTeaser] = useState(false)
  const [text, setText] = useState('')
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const launcherRef = useRef(null)

  // Un único aviso amable, una sola vez por sesión.
  useEffect(() => {
    let seen = false
    try {
      seen = !!sessionStorage.getItem(TEASER_KEY)
    } catch {
      /* sin storage */
    }
    if (seen) return undefined
    const show = setTimeout(() => {
      setTeaser(true)
      try {
        sessionStorage.setItem(TEASER_KEY, '1')
      } catch {
        /* sin storage */
      }
    }, 3500)
    const hide = setTimeout(() => setTeaser(false), 12000)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [])

  useEffect(() => {
    const el = listRef.current
    if (!el) return
    // Si la última respuesta es más alta que la pantalla, se lee desde su primera línea.
    const bots = el.querySelectorAll('[data-bot]')
    const lastBot = bots[bots.length - 1]
    const lastIsBot = messages[messages.length - 1]?.from === 'bot'
    if (!typing && lastIsBot && lastBot && lastBot.offsetHeight > el.clientHeight - 24) {
      el.scrollTo({ top: lastBot.offsetTop - 12, behavior: 'auto' })
    } else {
      el.scrollTo({ top: el.scrollHeight, behavior: 'auto' })
    }
  }, [messages, typing, open])

  function openChat() {
    setOpen(true)
    setTeaser(false)
    analytics.log('open')
    setTimeout(() => inputRef.current?.focus(), 60)
  }

  function closeChat() {
    setOpen(false)
    setTimeout(() => launcherRef.current?.focus(), 0)
  }

  function submit(e) {
    e.preventDefault()
    const value = text.trim()
    if (!value || typing) return
    setText('')
    send({ text: value })
  }

  const pick = (chip) => {
    if (typing) return
    send({ label: chip.label, text: chip.text, intentId: chip.intentId, category: chip.category })
  }

  const lastBotIndex = messages.reduce((acc, m, i) => (m.from === 'bot' ? i : acc), -1)

  return (
    <div className="lomita-root fixed bottom-4 right-4 z-[2147483000] flex flex-col items-end gap-3 font-body">
      {open && (
        <section
          role="dialog"
          aria-label="Chat con Lomita, asistente virtual del Municipio"
          onKeyDown={(e) => e.key === 'Escape' && closeChat()}
          className="fixed inset-0 flex h-[100dvh] w-full animate-pop flex-col overflow-hidden bg-lomas-mist sm:static sm:h-[640px] sm:max-h-[calc(100dvh-7.5rem)] sm:w-[400px] sm:rounded-3xl sm:shadow-2xl sm:ring-1 sm:ring-lomas-navy/15"
        >
          <header className="flex items-center gap-3 bg-lomas-navy px-4 py-3 text-white">
            <img src={avatar} alt="" className="h-11 w-11 rounded-full object-cover ring-2 ring-white/70" />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-bold leading-none">Lomita</h2>
              <p className="mt-1 truncate text-xs text-lomas-sky">Asistente virtual</p>
            </div>
            <button type="button" aria-label="Hablar con una persona" title="Hablar con una persona" onClick={() => send({ label: 'Hablar con una persona', intentId: 'humano' })} className="rounded-full p-2 hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              <Headset size={20} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Empezar una conversación nueva" title="Conversación nueva" onClick={reset} className="rounded-full p-2 hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              <RotateCcw size={20} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Cerrar el chat" onClick={closeChat} className="rounded-full p-2 hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              <X size={22} aria-hidden="true" />
            </button>
          </header>

          <div ref={listRef} role="log" aria-live="polite" aria-label="Conversación con Lomita" className="relative flex-1 space-y-3 overflow-y-auto px-3 py-4">
            {messages.map((m, i) =>
              m.from === 'user' ? (
                <UserBubble key={m.id} message={m} />
              ) : (
                <BotBubble
                  key={m.id}
                  message={m}
                  avatar={avatar}
                  showAvatar={messages[i - 1]?.from !== 'bot'}
                  isLast={i === lastBotIndex && !typing}
                  onPick={pick}
                  onRate={rate}
                  onAction={(a) => analytics.log('action', { kind: a.tipo, label: a.label })}
                />
              ),
            )}
            {typing && <TypingBubble avatar={avatar} />}
          </div>

          <form onSubmit={submit} className="border-t border-lomas-sky bg-white px-3 pb-2 pt-3">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={300}
                autoComplete="off"
                aria-label="Escribí tu consulta"
                placeholder="Escribí tu consulta…"
                className="min-w-0 flex-1 rounded-full border border-lomas-blue/40 bg-lomas-mist px-4 py-2.5 text-[15px] text-lomas-ink placeholder:text-lomas-ink/60 focus:border-lomas-blue focus:outline focus:outline-2 focus:outline-lomas-blue"
              />
              <button type="submit" aria-label="Enviar" disabled={!text.trim() || typing} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lomas-blue text-white transition-colors hover:bg-lomas-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lomas-blue disabled:opacity-40">
                <Send size={18} aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] leading-snug text-lomas-ink/70">
              Lomita es un asistente virtual y puede equivocarse. En una emergencia llamá al 911.
            </p>
          </form>
        </section>
      )}

      {!open && teaser && (
        <button type="button" onClick={openChat} className="animate-pop rounded-2xl rounded-br-md bg-white px-4 py-2.5 text-left font-display text-base font-semibold text-lomas-navy shadow-lg ring-1 ring-lomas-sky focus-visible:outline focus-visible:outline-2 focus-visible:outline-lomas-blue">
          ¡Hola! Soy Lomita. ¿Te ayudo con algo?
        </button>
      )}

      {open ? (
        <button ref={launcherRef} type="button" aria-label="Cerrar el chat" onClick={closeChat} className="hidden h-12 w-12 place-items-center rounded-full bg-lomas-navy text-white shadow-lg transition-colors hover:bg-lomas-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lomas-blue sm:grid">
          <X size={22} aria-hidden="true" />
        </button>
      ) : (
        <button ref={launcherRef} type="button" aria-label="Abrir el chat con Lomita, asistente virtual" onClick={openChat} className="relative h-16 w-16 rounded-full bg-white shadow-xl ring-4 ring-white transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-lomas-blue">
          <img src={avatar} alt="" className="h-full w-full rounded-full object-cover" />
          <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full bg-lomas-pink text-white ring-2 ring-white">
            <MessageCircle size={13} aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  )
}
