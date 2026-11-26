import { describe, it, expect } from 'vitest'
import { loadLocalKnowledge } from '../src/lib/loadKnowledge.js'
import { createEngine } from '../src/engine/index.js'
import { maskPII } from '../src/lib/analytics.js'

const knowledge = loadLocalKnowledge()
const engine = createEngine(knowledge)
const ask = async (text, ctx = {}) => engine.handle({ text }, ctx)

const CASES = [
  ['hola', 'saludo'],
  ['buenas tardes', 'saludo'],
  ['muchas gracias!', 'gracias'],
  ['quiero renovar mi carnet de conducir', 'licencia_conducir'],
  ['como saco la licencia', 'licencia_conducir'],
  ['licensia de conducir', 'licencia_conducir'],
  ['necesito renovar el dni', 'dni'],
  ['perdi mi documento', 'dni'],
  ['partida de nacimiento', 'partidas'],
  ['como habilito un local', 'habilitacion_comercial'],
  ['habilitasion comercial', 'habilitacion_comercial'],
  ['quiero abrir un negocio', 'habilitacion_comercial'],
  ['turno para el medico', 'salud_turnos'],
  ['necesito un turno en el centro de salud', 'salud_turnos'],
  ['hospital', 'hospitales'],
  ['donde me puedo vacunar', 'vacunacion'],
  ['anteojos a buen precio', 'opticas'],
  ['cuando pasa el camion de la basura', 'recoleccion'],
  ['no paso el camion hace 3 dias', 'reclamo_recoleccion'],
  ['hay un pozo enorme en mi calle', 'reclamo_bache'],
  ['la luminaria de mi cuadra esta apagada', 'reclamo_luminaria'],
  ['hay un basural en la esquina', 'reclamo_basural'],
  ['se cayo un arbol', 'reclamo_arbol'],
  ['quiero hacer un reclamo', 'reclamo_iniciar'],
  ['telefono del municipio', 'cav_contacto'],
  ['numero de wsp', 'cav_contacto'],
  ['a que hora atienden', 'cav_horarios'],
  ['cursos para adultos', 'cultura_cursos'],
  ['certificado de discapacidad', 'cud'],
  ['pase libre multimodal', 'pase_libre'],
  ['violencia de genero', 'violencia_genero'],
  ['numeros de emergencia', 'emergencias_numeros'],
  ['me llego una multa de transito', 'infracciones'],
  ['pagar la tasa municipal', 'tasas_pago'],
  ['como me registro en comunidad lomas', 'comunidad_registro'],
  ['estoy sin agua desde ayer', 'servicios_no_municipales'],
  ['quiero castrar a mi perro', 'mascotas'],
  ['fondo juventud', 'juventud_fondo'],
  ['congreso de la comunidad', 'congreso_comunidad'],
  ['escritura gratuita', 'escritura_gratuita'],
  ['pension no contributiva', 'pension_no_contributiva'],
  ['a que colegio anoto a mi hijo', 'escuelas_inscripcion'],
  ['quiero hablar con una persona', 'humano'],
  ['como me comunico con el cav', 'cav_contacto'],
  ['cuanto cuesta anotarse en un taller', 'cultura_cursos'],
]

describe('reconocimiento de intenciones', () => {
  for (const [text, expected] of CASES) {
    it(`"${text}" → ${expected}`, async () => {
      const { meta } = await ask(text)
      expect(meta.intentId ?? meta.candidates).toEqual(expect.anything())
      expect(meta.type === 'disambiguation' ? meta.candidates : meta.intentId).toSatisfy((v) => (Array.isArray(v) ? v.includes(expected) : v === expected))
    })
  }
})

describe('emergencias', () => {
  const E = [
    ['me esta pegando mi pareja', 'violencia'],
    ['quiero morir', 'crisis'],
    ['hay un incendio en mi casa', 'incendio'],
    ['mi papa no respira', 'salud'],
    ['me estan robando', 'delito'],
  ]
  for (const [text, rule] of E) {
    it(`"${text}" muestra números de emergencia`, async () => {
      const { meta, replies } = await ask(text)
      expect(meta).toMatchObject({ type: 'emergency', rule })
      expect(replies[0].actions.length).toBeGreaterThan(0)
      expect(replies[0].kind).toBe('emergency')
    })
  }
  it('un reclamo por basura quemada no dispara emergencia', async () => {
    const { meta } = await ask('hay un basural y queman basura')
    expect(meta.type).not.toBe('emergency')
  })
})

describe('contexto', () => {
  it('"cuánto cuesta" después de licencia responde costo', async () => {
    const first = await ask('quiero sacar la licencia de conducir')
    const second = await ask('cuanto cuesta', first.ctx)
    expect(second.meta.intentId).toBe('licencia_costo')
  })
  it('"cuánto cuesta" sin contexto no inventa un tema', async () => {
    const r = await ask('cuanto cuesta')
    expect(r.meta.intentId).not.toBe('licencia_costo')
  })
})

describe('flujo de reclamos', () => {
  it('completa un reclamo y arma el mensaje de WhatsApp', async () => {
    let r = await ask('hay un bache enorme')
    expect(r.meta.type).toBe('flow')
    expect(r.ctx.flow.step).toBe('barrio')
    r = await ask('Banfield', r.ctx)
    expect(r.ctx.flow.step).toBe('direccion')
    r = await ask('Laprida 1234', r.ctx)
    expect(r.ctx.flow.step).toBe('detalle')
    r = await ask('Es muy profundo', r.ctx)
    expect(r.meta.type).toBe('flow_done')
    expect(r.ctx.flow).toBeNull()
    const wa = r.replies[0].actions.find((a) => a.tipo === 'whatsapp')
    expect(wa.phone).toMatch(/^549\d+$/)
    expect(wa.text).toContain('Banfield')
    expect(wa.text).toContain('Laprida 1234')
    expect(wa.text).toContain('Bache')
    expect(r.replies[0].text).toContain('no fue enviado')
  })
  it('reclamo genérico pregunta el tipo y acepta el chip', async () => {
    let r = await ask('quiero hacer un reclamo')
    expect(r.ctx.flow.step).toBe('tipo')
    r = await ask('Luminaria apagada o rota', r.ctx)
    expect(r.ctx.flow.data.tipo).toBe('luminaria')
  })
  it('se puede cancelar', async () => {
    let r = await ask('hay un bache')
    r = await ask('cancelar', r.ctx)
    expect(r.meta.type).toBe('flow_cancel')
    expect(r.ctx.flow).toBeNull()
  })
  it('una dirección que parece emergencia no corta el flujo', async () => {
    let r = await ask('hay un bache')
    r = await ask('Banfield', r.ctx)
    r = await ask('Calle Incendio 123', r.ctx)
    expect(r.meta.type).toBe('flow')
  })
})

describe('fallback', () => {
  it('no entiende → ofrece temas, y a la segunda deriva a una persona', async () => {
    const a = await ask('asdfgh qwerty')
    expect(a.meta.type).toBe('fallback')
    expect(a.replies[0].chips.length).toBeGreaterThan(3)
    const b = await ask('zxcvbn', a.ctx)
    expect(b.replies[0].actions.some((x) => x.tipo === 'whatsapp')).toBe(true)
  })
  it('usa la IA solo si está habilitada', async () => {
    const k = loadLocalKnowledge({ ai: { enabled: true } })
    const e = createEngine(k, { aiFallback: async () => ({ text: 'respuesta IA' }) })
    const r = await e.handle({ text: 'asdfgh qwerty' }, {})
    expect(r.meta.type).toBe('ai')
    const off = await createEngine(knowledge, { aiFallback: async () => ({ text: 'x' }) }).handle({ text: 'asdfgh qwerty' }, {})
    expect(off.meta.type).toBe('fallback')
  })
})

describe('categorías y menú', () => {
  it('escribir "salud" muestra el submenú de salud', async () => {
    const r = await ask('salud')
    expect(r.meta).toMatchObject({ type: 'category', category: 'salud' })
    expect(r.replies[0].chips.length).toBeGreaterThan(2)
  })
  it('todas las categorías del menú se pueden abrir', async () => {
    for (const id of [...knowledge.categories.menu, ...knowledge.categories.menu_mas, 'mas']) {
      const r = await engine.handle({ category: id }, {})
      expect(r.replies[0].chips.length, id).toBeGreaterThan(0)
    }
  })
  it('bienvenida con menú principal', () => {
    expect(engine.welcome().replies[0].chips.length).toBe(9)
  })
})

describe('integridad de la base de conocimiento', () => {
  const ids = new Set(knowledge.intents.map((i) => i.id))
  const cats = new Set(knowledge.categories.categorias.map((c) => c.id))
  it('ids únicos, categorías válidas y relacionadas existentes', () => {
    expect(ids.size).toBe(knowledge.intents.length)
    for (const i of knowledge.intents) {
      expect(cats.has(i.categoria) || i.categoria === 'general', `${i.id} categoría`).toBe(true)
      expect(i.titulo, `${i.id} titulo`).toBeTruthy()
      expect(i.respuesta, `${i.id} respuesta`).toBeTruthy()
      expect(i.palabras_clave?.length, `${i.id} palabras_clave`).toBeGreaterThan(0)
      for (const r of i.relacionadas || []) expect(ids.has(r), `${i.id} → ${r}`).toBe(true)
    }
  })
  it('sin placeholders sin resolver y con enlaces seguros', () => {
    for (const i of knowledge.intents) {
      expect(JSON.stringify(i)).not.toContain('{{')
      for (const a of i.acciones) if (a.tipo === 'link') expect(a.url).toMatch(/^https:\/\//)
    }
  })
  it('las categorías del menú existen', () => {
    for (const c of [...knowledge.categories.menu, ...knowledge.categories.menu_mas]) expect(cats.has(c), c).toBe(true)
  })
})

describe('privacidad', () => {
  it('enmascara números largos y emails', () => {
    expect(maskPII('mi dni es 30.123.456 y mail a@b.com')).toBe('mi dni es [num] y mail [email]')
  })
})

describe('casos reales de vecinos', () => {
  const MORE = [
    ['donde hago el registro de mi bebe', 'partidas'],
    ['estoy deprimido', 'salud_mental'],
    ['se me inundo la calle', 'limpieza_barrido'],
    ['no tengo luz en mi casa', 'servicios_no_municipales'],
    ['quiero poner un kiosco', 'habilitacion_comercial'],
    ['necesito una constancia de domicilio', 'tramites_guia'],
    ['telefono del municipio', 'cav_contacto'],
    ['mi vecino tira basura en la vereda', 'reclamo_basural'],
    ['no hay luz en la calle', 'reclamo_luminaria'],
  ]
  for (const [text, expected] of MORE) {
    it(`"${text}" → ${expected}`, async () => {
      const { meta } = await ask(text)
      expect(meta.intentId).toBe(expected)
    })
  }
})
