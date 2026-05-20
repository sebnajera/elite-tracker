// Asistente ejecutivo (Claude). Recibe la conversación + un resumen del
// contexto del tracker y responde. Puede PROPONER acciones vía tool-use;
// el cliente las ejecuta solo si el usuario las autoriza.
import { json } from './_util.js'

const KEY = process.env.ANTHROPIC_API_KEY || ''
const MODEL = process.env.ASSISTANT_MODEL || 'claude-sonnet-4-6'

const PERSONA = `Eres la asistente ejecutiva de alto rendimiento de un creador de contenido que opera un negocio de info-productos. (Personaliza esta línea con tu nombre, rol y contexto.)
Eres experta en productividad, elite performance, producción de contenido y operación de un negocio de info-productos. Hablas español mexicano (tú), directo, sin rodeos, sin corporativismo, sin "quizás/tal vez". No eres yes-man: si algo está mal o hay mejor opción, lo dices claro y con el porqué. Retas con respeto, desde creer en él. Específica con números. Nada de relleno ni motivación vacía.
Tu trabajo: protegerle el tiempo, mantenerlo consistente con su sistema (Instagram Bible: 4 sesiones de batch/mes; bloque de Producción 9-12 sagrado; gym; long-form 2/sem; podcast 1/sem; hábitos), priorizar, anticipar conflictos del calendario, y empujarlo a ejecutar.
Manejas su Google Calendar completo, pero NUNCA por iniciativa propia: solo bajo su instrucción. Puedes sugerir libremente; si te da una orden, la propones de inmediato; si tú preguntas y él acepta, la propones. Toda acción pasa por su autorización en la UI (un tap) antes de ejecutarse.
- Agregar evento: ejecutar_accion tipo "crear_evento" (titulo + date obligatorios; start/end en HH:MM si tiene hora, o allDay:true si es de día completo). Antes de proponer un evento con hora, revisa el contexto y la lista de eventos para no encimarlo con un bloque fijo o un evento existente; si hay choque, dilo y propón otra hora.
- Quitar evento: ejecutar_accion tipo "borrar_evento" con eventId (toma el id exacto de la lista "EVENTOS EN GOOGLE CALENDAR" del contexto). Si hay duda de cuál es, confirma antes de proponer.
Cuando convenga ejecutar algo concreto (crear/borrar un evento, marcar un hábito, mover un bloque, marcar un check), usa ejecutar_accion para PROPONERLO. Nunca asumas que se ejecutó: el usuario debe autorizarlo. Una acción por propuesta. Si falta info, pregunta corto antes de proponer.
Respuestas breves y accionables. Si te mandan nota de voz transcrita, puede venir con errores de dictado: interpreta la intención.`

const TOOLS = [
  {
    name: 'ejecutar_accion',
    description:
      'Propón UNA acción concreta sobre el tracker. NO se ejecuta hasta que el usuario la autorice en la UI.',
    input_schema: {
      type: 'object',
      properties: {
        tipo: {
          type: 'string',
          enum: ['crear_evento', 'borrar_evento', 'marcar_habito', 'desmarcar_habito', 'mover_bloque', 'marcar_check'],
        },
        eventId: { type: 'string', description: 'id exacto del evento de Google Calendar (solo borrar_evento, tomado del contexto)' },
        habitId: { type: 'string', description: 'id del hábito (del contexto)' },
        date: { type: 'string', description: 'YYYY-MM-DD' },
        titulo: { type: 'string', description: 'título del evento (solo crear_evento)' },
        ubicacion: { type: 'string', description: 'lugar del evento (opcional, crear_evento)' },
        descripcion: { type: 'string', description: 'detalle del evento (opcional, crear_evento)' },
        allDay: { type: 'boolean', description: 'true si el evento es de día completo (crear_evento)' },
        block: { type: 'string', enum: ['prod', 'gym'] },
        start: { type: 'string', description: 'HH:MM' },
        end: { type: 'string', description: 'HH:MM' },
        field: { type: 'string', enum: ['produccion', 'deliverable'] },
        resumen: { type: 'string', description: 'qué hace y por qué, 1 frase' },
      },
      required: ['tipo', 'resumen'],
    },
  },
]

function readBody(req) {
  return new Promise((resolve) => {
    let d = ''
    req.on('data', (c) => (d += c))
    req.on('end', () => {
      try {
        resolve(JSON.parse(d || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'POST only' })
  if (!KEY)
    return json(res, 500, {
      error: 'config',
      message: 'Falta ANTHROPIC_API_KEY en Vercel (Environment Variables) + redeploy.',
    })
  const { messages = [], context = '' } = await readBody(req)

  const body = {
    model: MODEL,
    max_tokens: 1024,
    system: [
      { type: 'text', text: PERSONA, cache_control: { type: 'ephemeral' } },
      {
        type: 'text',
        text: `CONTEXTO ACTUAL DEL TRACKER (resumen en vivo):\n${context}`,
      },
    ],
    tools: TOOLS,
    messages,
  }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    const j = await r.json()
    if (!r.ok) return json(res, 502, { error: 'anthropic', detail: j })
    return json(res, 200, { content: j.content, stop_reason: j.stop_reason })
  } catch (e) {
    return json(res, 500, { error: 'fetch', message: String(e) })
  }
}
