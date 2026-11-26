import { useState } from 'react'
import { ExternalLink, Phone, MessageCircle, Copy, Check, ThumbsUp, ThumbsDown, TriangleAlert } from 'lucide-react'
import { ICONS } from './icons.js'

const TOKEN = /(\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g

function inline(line) {
  return line.split(TOKEN).map((part, i) => {
    if (!part) return null
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
    if (/^https?:\/\//.test(part)) {
      return (
        <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 text-lomas-blue">
          {part}
        </a>
      )
    }
    return part
  })
}

// Texto enriquecido mínimo (negrita, enlaces, saltos de línea) sin usar dangerouslySetInnerHTML.
export function RichText({ text }) {
  return text.split('\n').map((line, i) => (
    <p key={i} className={line.trim() === '' ? 'h-2' : i > 0 ? 'mt-1' : ''}>
      {inline(line)}
    </p>
  ))
}

const btn =
  'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lomas-blue'

export function ActionButton({ action, urgent, onClick }) {
  const [copied, setCopied] = useState(false)
  const base = urgent
    ? `${btn} bg-red-700 text-white hover:bg-red-800`
    : `${btn} border border-lomas-blue/50 bg-white text-lomas-blue hover:bg-lomas-sky/50`

  if (action.tipo === 'link') {
    return (
      <a className={base} href={action.url} target="_blank" rel="noopener noreferrer" onClick={() => onClick?.(action)}>
        <ExternalLink size={16} aria-hidden="true" className="shrink-0" />
        <span>{action.label}</span>
      </a>
    )
  }
  if (action.tipo === 'tel') {
    return (
      <a className={base} href={`tel:${action.number.replace(/[^\d+]/g, '')}`} onClick={() => onClick?.(action)}>
        <Phone size={16} aria-hidden="true" className="shrink-0" />
        <span>{action.label}</span>
      </a>
    )
  }
  if (action.tipo === 'whatsapp') {
    const href = `https://wa.me/${action.phone}?text=${encodeURIComponent(action.text || '')}`
    return (
      <a className={`${btn} bg-[#15803D] text-white hover:bg-[#166534]`} href={href} target="_blank" rel="noopener noreferrer" onClick={() => onClick?.(action)}>
        <MessageCircle size={16} aria-hidden="true" className="shrink-0" />
        <span>{action.label}</span>
      </a>
    )
  }
  if (action.tipo === 'copy') {
    return (
      <button
        type="button"
        className={base}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(action.text)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
            onClick?.(action)
          } catch {
            window.prompt('Copiá el mensaje:', action.text)
          }
        }}
      >
        {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        <span>{copied ? 'Mensaje copiado' : action.label}</span>
      </button>
    )
  }
  return null
}

export function Chips({ chips, onPick }) {
  if (!chips?.length) return null
  return (
    <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Opciones sugeridas">
      {chips.map((c, i) => {
        const Icon = c.icon ? ICONS[c.icon] : null
        return (
          <button
            key={`${c.label}-${i}`}
            type="button"
            onClick={() => onPick(c)}
            className="inline-flex items-center gap-1.5 rounded-full border border-lomas-blue/40 bg-white px-3 py-1.5 text-sm text-lomas-navy transition-colors hover:bg-lomas-sky focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lomas-blue"
          >
            {Icon && <Icon size={14} aria-hidden="true" className="shrink-0 text-lomas-blue" />}
            {c.label}
          </button>
        )
      })}
    </div>
  )
}

export function Feedback({ message, onRate }) {
  if (!message.feedback) return null
  if (message.rating) {
    return <p className="mt-2 text-xs text-lomas-ink/70">Gracias por tu opinión.</p>
  }
  return (
    <div className="mt-2 flex items-center gap-1 text-xs text-lomas-ink/70">
      <span>¿Te sirvió?</span>
      <button type="button" aria-label="Sí, me sirvió" onClick={() => onRate(message.id, 'up')} className="rounded-full p-1.5 hover:bg-lomas-sky focus-visible:outline focus-visible:outline-2 focus-visible:outline-lomas-blue">
        <ThumbsUp size={14} aria-hidden="true" />
      </button>
      <button type="button" aria-label="No, no me sirvió" onClick={() => onRate(message.id, 'down')} className="rounded-full p-1.5 hover:bg-lomas-sky focus-visible:outline focus-visible:outline-2 focus-visible:outline-lomas-blue">
        <ThumbsDown size={14} aria-hidden="true" />
      </button>
    </div>
  )
}

export function BotBubble({ message, avatar, showAvatar, isLast, onPick, onRate, onAction }) {
  const urgent = message.kind === 'emergency'
  return (
    <div data-bot className="flex items-start gap-2">
      <div className="h-8 w-8 shrink-0">
        {showAvatar && <img src={avatar} alt="" className="h-8 w-8 rounded-full object-cover ring-1 ring-lomas-sky" />}
      </div>
      <div className="min-w-0 max-w-[86%]">
        <div
          className={
            urgent
              ? 'rounded-2xl rounded-bl-md border-2 border-red-700 bg-red-50 px-3.5 py-2.5 text-[15px] text-red-950'
              : 'rounded-2xl rounded-bl-md border border-lomas-sky bg-white px-3.5 py-2.5 text-[15px] text-lomas-ink shadow-sm'
          }
        >
          {urgent && (
            <p className="mb-1 flex items-center gap-1.5 text-sm font-bold text-red-800">
              <TriangleAlert size={16} aria-hidden="true" /> Es urgente
            </p>
          )}
          <RichText text={message.text} />
        </div>
        {message.actions?.length > 0 && (
          <div className={urgent ? 'mt-2 grid gap-2 sm:grid-cols-2' : 'mt-2 grid gap-2'}>
            {message.actions.map((a, i) => (
              <ActionButton key={`${a.tipo}-${i}`} action={a} urgent={urgent && a.tipo === 'tel'} onClick={onAction} />
            ))}
          </div>
        )}
        <Feedback message={message} onRate={onRate} />
        {isLast && <Chips chips={message.chips} onPick={onPick} />}
      </div>
    </div>
  )
}

export function UserBubble({ message }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-lomas-navy px-3.5 py-2.5 text-[15px] text-white">{message.text}</div>
    </div>
  )
}

export function TypingBubble({ avatar }) {
  return (
    <div className="flex items-end gap-2" role="status" aria-label="Lomita está escribiendo">
      <img src={avatar} alt="" className="h-8 w-8 rounded-full object-cover ring-1 ring-lomas-sky" />
      <div className="flex gap-1 rounded-2xl rounded-bl-md border border-lomas-sky bg-white px-4 py-3 shadow-sm">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-2 w-2 animate-dot rounded-full bg-lomas-blue" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </div>
    </div>
  )
}
