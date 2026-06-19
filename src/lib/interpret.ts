// ┌─────────────────────────────────────────────────────────────────────────┐
// │ interpret.ts — única función que el resto de la app conoce para "entender" │
// │ un texto. Por dentro llama a la Edge Function `interpret` (que a su vez    │
// │ llama al modelo). Si mañana cambia el modelo o el proveedor, NADA de la    │
// │ interfaz se entera: la firma `interpret(raw) => ParsedMovement` no cambia. │
// └─────────────────────────────────────────────────────────────────────────┘
import { supabase } from './supabase'
import { InterpretError, type ParsedMovement, type Tipo } from './types'
import { hoyGuatemala } from './format'

const TIMEOUT_MS = 15_000

/**
 * Convierte un texto en lenguaje natural en un movimiento estructurado.
 * Lanza `InterpretError` (con código legible) si no se pudo.
 */
export async function interpret(raw: string): Promise<ParsedMovement> {
  const texto = raw.trim()
  if (!texto) throw new InterpretError('Escribí algo primero.', 'no_entendido')

  // Si no hay red, ni lo intentamos: el llamador decide encolar (ver sync.ts).
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new InterpretError('Sin conexión.', 'sin_red')
  }

  const llamada = supabase.functions.invoke('interpret', { body: { raw: texto } })

  const conTimeout = Promise.race([
    llamada,
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new InterpretError('Tardó demasiado.', 'tiempo_agotado')),
        TIMEOUT_MS,
      ),
    ),
  ])

  let data: unknown
  let error: unknown
  try {
    const res = (await conTimeout) as { data: unknown; error: unknown }
    data = res.data
    error = res.error
  } catch (e) {
    if (e instanceof InterpretError) throw e
    throw new InterpretError('No se pudo conectar.', 'sin_red')
  }

  if (error) {
    // Error de transporte o respuesta no-2xx (p. ej. 401 sin sesión).
    throw new InterpretError('No se pudo procesar ahora.', 'servidor')
  }

  // La función SIEMPRE responde 200 con un discriminador `ok`.
  const cuerpo = data as
    | { ok: true; movimiento: ParsedMovement }
    | { ok: false; code?: string; message?: string }
    | null

  if (!cuerpo || cuerpo.ok !== true) {
    const code = (cuerpo && 'code' in cuerpo && cuerpo.code) || 'no_entendido'
    const message =
      (cuerpo && 'message' in cuerpo && cuerpo.message) ||
      'No entendí, escribilo de otra forma.'
    throw new InterpretError(message, code === 'servidor' ? 'servidor' : 'no_entendido')
  }

  return normalizar(cuerpo.movimiento)
}

/** Segunda barrera de seguridad en el cliente (el servidor ya validó primero). */
function normalizar(m: ParsedMovement): ParsedMovement {
  const tipo: Tipo = m.tipo === 'entrada' ? 'entrada' : m.tipo === 'salida' ? 'salida' : 'entrada'
  const monto = Number(m.monto)
  if (!m.concepto || !Number.isFinite(monto)) {
    throw new InterpretError('No entendí, escribilo de otra forma.', 'no_entendido')
  }
  return {
    tipo,
    concepto: String(m.concepto).slice(0, 120),
    monto: Math.abs(monto),
    moneda: m.moneda || 'GTQ',
    fecha: m.fecha || hoyGuatemala(),
    confidence: typeof m.confidence === 'number' ? m.confidence : 0.5,
  }
}
