// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ Edge Function: interpret                                                    ║
// ║                                                                            ║
// ║ El corazón de Bitácora. Recibe { raw: "Vendí 10 libras de tomate a Q5" }   ║
// ║ y devuelve un movimiento estructurado y validado:                          ║
// ║   { tipo, concepto, monto, moneda, fecha, confidence }                     ║
// ║                                                                            ║
// ║ • Verifica el JWT del usuario (solo gente con sesión puede invocarla).     ║
// ║ • Llama al modelo de Anthropic (claude-haiku-4-5-20251001).                ║
// ║ • Parsea y valida el JSON DEL LADO DEL SERVIDOR (nunca confía en el crudo).║
// ║ • La ANTHROPIC_API_KEY vive solo aquí, como secreto. Jamás en el front.    ║
// ╚══════════════════════════════════════════════════════════════════════════╝
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

// ── Configuración ─────────────────────────────────────────────────────────────
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages'
const MODEL = 'claude-haiku-4-5-20251001'

// Para usar OpenAI en lugar de Anthropic: cambiá ANTHROPIC_API_URL, el header de
// autorización (más abajo) y el nombre del modelo. El contrato de entrada/salida
// de esta función queda idéntico, así que el front-end no se entera.

// ── Prompt del sistema (constante fácil de afinar) ───────────────────────────
// Acá se ajusta cómo "entiende" el modelo. Mantenerlo corto y firme.
function systemPrompt(hoyGT: string): string {
  return `Sos el intérprete de una libreta de cuentas para un vendedor o vendedora de mercado en Guatemala. Recibís una frase en español guatemalteco, dicha como la diría cualquier persona, y la convertís en UN movimiento de dinero.

Devolvé EXCLUSIVAMENTE un objeto JSON válido, sin texto antes ni después, sin markdown, con EXACTAMENTE estos campos:
{
  "tipo": "entrada" | "salida",
  "concepto": string,
  "monto": number,
  "moneda": "GTQ",
  "fecha": "YYYY-MM-DD",
  "confidence": number
}

Reglas:
- "tipo": "entrada" si entró plata (vendió, le pagaron, cobró). "salida" si salió plata (compró, pagó, gastó).
- "concepto": corto y claro, en las palabras de la persona. Ej: "10 libras de tomate", "pago de luz", "abono de Doña María". Sin la palabra "Vendí/Compré" al inicio si se puede.
- "monto": el total en número, sin símbolos. Si dice "10 libras a Q5", el total es 50. Si solo dice un precio unitario y una cantidad, multiplicá. Si no hay forma de saber el total, poné el número que mencionen.
- "moneda": siempre "GTQ" (quetzales), salvo que claramente diga otra.
- "fecha": ${hoyGT} salvo que la frase diga otra cosa ("ayer", "el lunes", una fecha). Usá formato YYYY-MM-DD.
- "confidence": qué tan seguro estás, de 0 a 1. Bajalo si tuviste que adivinar el monto o el tipo.

Si la frase no describe un movimiento de dinero, igual devolvé el JSON con confidence baja (menor a 0.3) y tu mejor intento.`
}

// ── CORS ──────────────────────────────────────────────────────────────────────
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// Hoy en Guatemala (UTC-6, sin horario de verano).
function hoyGuatemala(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guatemala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

// ── Handler ───────────────────────────────────────────────────────────────────
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ ok: false, code: 'servidor', message: 'Método no permitido' }, 405)

  // 1) Verificar la sesión del usuario (JWT). Solo gente con sesión entra.
  const authHeader = req.headers.get('Authorization') ?? ''
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) {
      return json({ ok: false, code: 'servidor', message: 'No autorizado' }, 401)
    }
  } catch {
    return json({ ok: false, code: 'servidor', message: 'No autorizado' }, 401)
  }

  // 2) Leer la entrada.
  let raw = ''
  try {
    const body = await req.json()
    raw = typeof body?.raw === 'string' ? body.raw.trim() : ''
  } catch {
    return json({ ok: false, code: 'no_entendido', message: 'Entrada inválida.' })
  }
  if (!raw) {
    return json({ ok: false, code: 'no_entendido', message: 'No mandaste texto.' })
  }

  // 3) Llamar al modelo.
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
  if (!apiKey) {
    console.error('Falta el secreto ANTHROPIC_API_KEY')
    return json({ ok: false, code: 'servidor', message: 'No configurado en el servidor.' }, 500)
  }

  let textoModelo = ''
  try {
    const resp = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        temperature: 0,
        system: systemPrompt(hoyGuatemala()),
        messages: [{ role: 'user', content: raw }],
      }),
    })

    if (!resp.ok) {
      const detalle = await resp.text()
      console.error('Anthropic respondió', resp.status, detalle)
      return json({ ok: false, code: 'servidor', message: 'El intérprete no respondió bien.' }, 502)
    }

    const data = await resp.json()
    // La respuesta trae content: [{ type: 'text', text: '...' }]
    textoModelo = (data?.content ?? [])
      .filter((b: { type: string }) => b.type === 'text')
      .map((b: { text: string }) => b.text)
      .join('')
      .trim()
  } catch (e) {
    console.error('Error llamando a Anthropic', e)
    return json({ ok: false, code: 'servidor', message: 'No se pudo contactar el intérprete.' }, 502)
  }

  // 4) Parsear y VALIDAR del lado del servidor (nunca confiar en el crudo).
  const parsed = extraerYValidar(textoModelo)
  if (!parsed) {
    return json({ ok: false, code: 'no_entendido', message: 'No entendí, escribilo de otra forma.' })
  }

  return json({ ok: true, movimiento: parsed })
})

// Extrae el primer objeto JSON del texto (por si el modelo agregó algo) y valida
// que tenga forma de movimiento. Devuelve null si no sirve.
function extraerYValidar(texto: string): null | {
  tipo: 'entrada' | 'salida'
  concepto: string
  monto: number
  moneda: string
  fecha: string
  confidence: number
} {
  if (!texto) return null

  // Quitar posibles ```json ... ``` y aislar el objeto { ... }.
  let limpio = texto.replace(/```json/gi, '').replace(/```/g, '').trim()
  const inicio = limpio.indexOf('{')
  const fin = limpio.lastIndexOf('}')
  if (inicio === -1 || fin === -1 || fin < inicio) return null
  limpio = limpio.slice(inicio, fin + 1)

  let obj: Record<string, unknown>
  try {
    obj = JSON.parse(limpio)
  } catch {
    return null
  }

  const tipo = obj.tipo === 'salida' ? 'salida' : obj.tipo === 'entrada' ? 'entrada' : null
  const monto = typeof obj.monto === 'number' ? obj.monto : Number(obj.monto)
  const concepto = typeof obj.concepto === 'string' ? obj.concepto.trim() : ''

  if (!tipo) return null
  if (!concepto) return null
  if (!Number.isFinite(monto)) return null

  const fechaOk =
    typeof obj.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.fecha)
      ? obj.fecha
      : hoyGuatemala()

  let confidence = typeof obj.confidence === 'number' ? obj.confidence : Number(obj.confidence)
  if (!Number.isFinite(confidence)) confidence = 0.5
  confidence = Math.max(0, Math.min(1, confidence))

  return {
    tipo,
    concepto: concepto.slice(0, 120),
    monto: Math.abs(monto),
    moneda: typeof obj.moneda === 'string' && obj.moneda ? obj.moneda : 'GTQ',
    fecha: fechaOk,
    confidence,
  }
}
