import { createRoot } from 'react-dom/client'
import css from './index.css?inline'
import avatar from './assets/lomita-avatar.webp'
import ChatWidget from './components/ChatWidget.jsx'
import { loadKnowledge } from './lib/loadKnowledge.js'
import { createAnalytics } from './lib/analytics.js'
import { createEngine, createRemoteAiFallback } from './engine/index.js'

const FONTS =
  'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Baloo+2:wght@600;700&display=swap'

function ensureFonts() {
  if (document.querySelector('link[data-lomita-fonts]')) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = FONTS
  link.setAttribute('data-lomita-fonts', '')
  document.head.appendChild(link)
}

/**
 * Monta a Lomita en la página. Vive dentro de un Shadow DOM: sus estilos no pisan los del
 * sitio del municipio y los del sitio no la afectan.
 */
export async function mountLomita(options = {}) {
  const env = import.meta.env || {}
  const supabaseUrl = options.supabaseUrl ?? env.VITE_SUPABASE_URL
  const supabaseKey = options.supabaseKey ?? env.VITE_SUPABASE_ANON_KEY
  const aiEndpoint = options.aiEndpoint ?? env.VITE_AI_ENDPOINT

  const knowledge = await loadKnowledge({ supabaseUrl, supabaseKey, configOverride: options.config })
  const engine = createEngine(knowledge, { aiFallback: aiEndpoint ? createRemoteAiFallback({ endpoint: aiEndpoint }) : undefined })
  const analytics = createAnalytics({ supabaseUrl, supabaseKey })

  ensureFonts()
  const host = document.createElement('div')
  host.id = 'lomita-root'
  document.body.appendChild(host)
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = css
  shadow.appendChild(style)
  const mountPoint = document.createElement('div')
  shadow.appendChild(mountPoint)

  const root = createRoot(mountPoint)
  root.render(<ChatWidget engine={engine} analytics={analytics} avatar={avatar} />)
  return {
    unmount() {
      root.unmount()
      host.remove()
    },
  }
}
