// Punto de entrada del archivo único `lomita.js` para pegar en el sitio del municipio:
//   <script src="https://.../lomita.js" defer></script>
// Opciones (opcional, antes del script):  window.LOMITA_OPTIONS = { config: {...} }
import { mountLomita } from './mount.jsx'

const start = () => {
  if (window.LOMITA_AUTOSTART === false || document.getElementById('lomita-root')) return
  mountLomita(window.LOMITA_OPTIONS || {}).then((api) => {
    window.Lomita = api
  })
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
else start()

export { mountLomita }
