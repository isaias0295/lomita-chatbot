# Lomita · asistente virtual del Municipio de Lomas de Zamora

Chatbot **sin IA** (motor de palabras clave, sinónimos, intenciones y contexto), hecho con React + Vite + Tailwind,
con la base de conocimiento en JSON y preparado para sumar **Supabase** (contenidos y estadísticas) e **IA** más adelante.

## Arranque rápido

```bash
npm install
npm run dev            # demo en http://localhost:5173
npm test               # 75 pruebas del motor y de la base de conocimiento
npm run audit:data     # auditoría de contenido (datos a verificar, frases riesgosas)
npm run build:embed    # genera dist-embed/lomita.js  (un solo archivo)
```

## Integrarla en la página del municipio

1. `npm run build:embed`
2. Subir `dist-embed/lomita.js` al hosting del sitio.
3. Pegar antes de `</body>`:

```html
<script src="/ruta/lomita.js" defer></script>
```

Vive en un Shadow DOM: sus estilos no pisan los del sitio ni al revés.

## Qué hace

- **Módulos (65 intenciones, 15 categorías):** trámites, salud, servicios, reclamos, atención al vecino, cultura, Comunidad Lomas, discapacidad (CUD, Puntos Inclusivos, Pase Libre), género, comercio y empleo, programas sociales y juventud, ambiente, participación, faltas y emergencias.
- **Reclamos guiados:** bache, luminaria, basural, recolección, poda, limpieza u otro. Pide barrio, dirección y detalle, y deja un mensaje listo para enviar por WhatsApp al CAV. **Lomita no registra el reclamo por sí misma**: lo avisa claramente.
- **Emergencias primero:** ante frases de urgencia (violencia, crisis emocional, incendio, urgencia médica, delito) muestra 911/107/100/144/135 antes que cualquier otra cosa.
- **Contexto:** "¿cuánto cuesta?" después de "licencia" se entiende; sin contexto no inventa.
- **Errores de tipeo, voseo y jerga:** "licensia", "wsp", "carnet", "pozo".
- **Si duda, pregunta:** desambiguación con botones. Si no entiende dos veces, deriva a una persona del CAV.
- **Accesibilidad:** teclado, foco visible, `aria-live`, contraste, `prefers-reduced-motion`, tipografía Atkinson Hyperlegible.
- **Privacidad:** estadísticas sin datos personales; el texto solo se guarda cuando no entendió, con números y emails enmascarados; lo escrito en un reclamo nunca se registra.

## Cómo se edita el contenido

Todo está en `src/data/`:

| Archivo | Para qué |
|---|---|
| `config.json` | Teléfonos, horarios, direcciones y enlaces del CAV. **Se cambian en un solo lugar** y se reflejan en todas las respuestas (`{{cav.tel1}}`). |
| `intents/*.json` | Una intención = palabras clave + respuesta + botones + temas relacionados. |
| `categories.json` | Menú principal y submenús. |
| `synonyms.json` | Abreviaturas y jerga ("wsp" → whatsapp). |

Cada intención tiene `ultima_revision` y, si el dato no fue confirmado, `"verificar": true`. Corré `npm run audit:data` para ver la lista.

> **Antes de publicar:** hay 27 intenciones marcadas `verificar`. Son respuestas deliberadamente generales
> (derivan al CAV) porque no se pudo confirmar el dato en fuentes oficiales. Completalas con el área responsable.
> Verificá también el número de WhatsApp del CAV: se publicó como "15 2193-7726" y el enlace de WhatsApp usa
> `5491121937726` (`cav.whatsapp_intl` en `config.json`). Los teléfonos de AySA/Edesur también son para confirmar.

## Fase 2: Supabase (opcional)

1. Ejecutá `supabase/schema.sql` en el SQL Editor.
2. Copiá `.env.example` a `.env` y completá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Con eso: las intenciones de la tabla `intents` reemplazan/agregan a las locales (si no hay red, usa las locales) y los eventos van a `chat_events`.
4. Vistas listas: `consultas_sin_respuesta`, `temas_mas_consultados`, `satisfaccion_por_tema`.

## Fase 3: IA (opcional)

El motor está detrás de `createEngine(...).handle()`. Para sumar IA sin tocar la interfaz:
1. Crear un endpoint propio (función serverless) que consulte el modelo usando **solo** la base de conocimiento como fuente. **Nunca poner la clave de la IA en el navegador.**
2. `VITE_AI_ENDPOINT=https://...` y `"ai": { "enabled": true }` en `config.json`.
3. La IA solo actúa cuando el motor tradicional no entendió. Ver `src/engine/ai-adapter.js`.

## Estructura

```
src/
  engine/      normalize · matcher · emergency · flows · knowledge · engine · ai-adapter
  components/  ChatWidget · Message · icons
  hooks/       useChat
  lib/         loadKnowledge (local + Supabase) · analytics
  data/        config · categories · synonyms · intents/*.json
  mount.jsx    Shadow DOM + montaje      embed.jsx  entrada del lomita.js
tests/         motor, flujos, contexto, emergencias, integridad de datos
supabase/      schema.sql
```
