import { plain } from './normalize.js'

// Se evalúa ANTES que cualquier otra cosa. Mensaje breve, calmo y con teléfonos.
const RULES = [
  {
    id: 'crisis',
    re: /\b(quiero morir(me)?|me quiero matar|quiero matarme|suicid\w*|no quiero vivir|quitarme la vida|hacerme dano|terminar con mi vida)\b/,
    text:
      'Lamento que estés pasando por esto, y me importa que estés bien. No tenés que atravesarlo en soledad. Podés llamar ahora al **135** (gratuito, atiende a toda hora) o al **911** si estás en peligro.',
    actions: ['tel_135', 'tel_911'],
  },
  {
    id: 'salud',
    re: /\b(infarto|no respira|desmay\w*|convulsion\w*|inconscient\w*|sangra mucho|sangrando mucho|accidente grave|atropell\w*|electrocut\w*|envenen\w*|se ahoga|ahogando)\b/,
    text: 'Esto parece una urgencia médica. Llamá ahora al **107 (SAME)** o al **911**. Si podés, quedate junto a la persona y no la muevas.',
    actions: ['tel_107', 'tel_911'],
  },
  {
    id: 'incendio',
    re: /\b(incendi\w*|hay fuego|fuego en|se prende fuego|explosion)\b/,
    text: 'Ante un incendio, salí del lugar y llamá ahora a **Bomberos (100)** o al **911**. No uses ascensores.',
    actions: ['tel_100', 'tel_911'],
  },
  {
    id: 'violencia',
    re: /\b(me pega|me esta pegando|me golpea|me golpeo|me esta golpeando|me amenaza de muerte|me quiere matar|abuso sexual|abusaron|me violaron|me abusa|me abusan|estan abusando|me esta maltratando)\b/,
    text: 'Si estás en peligro ahora, llamá al **911**. La línea **144** es gratuita, atiende las 24 horas y te orienta de forma confidencial. No es tu culpa.',
    actions: ['tel_911', 'tel_144'],
  },
  {
    id: 'delito',
    re: /\b(me estan robando|robo en curso|entraron a mi casa|hay ladrones|balacera|disparos|me secuestr\w*|hay un arma|tiene un arma)\b/,
    text: 'Si hay un delito en curso o peligro inmediato, llamá al **911** y, si podés, ponete a resguardo.',
    actions: ['tel_911'],
  },
]

export function detectEmergency(text) {
  const t = plain(text)
  for (const rule of RULES) if (rule.re.test(t)) return rule
  return null
}
