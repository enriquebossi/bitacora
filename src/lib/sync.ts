// ┌─────────────────────────────────────────────────────────────────────────┐
// │ sync.ts — que un apunte NUNCA se sienta perdido por mala señal.            │
// │ Si el usuario anota sin internet, guardamos el texto crudo en el teléfono  │
// │ (localStorage) y, cuando vuelve la señal, lo pasamos por interpret() y lo  │
// │ guardamos solo. El texto crudo no se persiste en el servidor.             │
// └─────────────────────────────────────────────────────────────────────────┘
import { interpret } from './interpret'
import { guardarMovimiento } from './db'
import { InterpretError } from './types'

const CLAVE = 'bitacora:cola'
const EVENTO = 'bitacora:cola-cambio'

export interface DumpEnCola {
  id: string
  raw: string
  ts: number
  intentos: number
  /** 'pendiente' = esperando señal · 'error' = volvió señal pero no se entendió */
  estado: 'pendiente' | 'error'
}

function leer(): DumpEnCola[] {
  try {
    const cruda = localStorage.getItem(CLAVE)
    return cruda ? (JSON.parse(cruda) as DumpEnCola[]) : []
  } catch {
    return []
  }
}

function escribir(cola: DumpEnCola[]): void {
  localStorage.setItem(CLAVE, JSON.stringify(cola))
  window.dispatchEvent(new CustomEvent(EVENTO))
}

function nuevoId(): string {
  // Sin Math.random crítico; basta para una clave local.
  return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`
}

/** Avisar a la interfaz que la cola cambió (para refrescar contadores/listas). */
export function alCambiarCola(cb: () => void): () => void {
  const handler = () => cb()
  window.addEventListener(EVENTO, handler)
  return () => window.removeEventListener(EVENTO, handler)
}

export function colaActual(): DumpEnCola[] {
  return leer()
}

export function pendientes(): DumpEnCola[] {
  return leer().filter((d) => d.estado === 'pendiente')
}

export function conError(): DumpEnCola[] {
  return leer().filter((d) => d.estado === 'error')
}

/** Mete un texto crudo a la cola (caso sin señal). */
export function encolarDump(raw: string): DumpEnCola {
  const item: DumpEnCola = {
    id: nuevoId(),
    raw: raw.trim(),
    ts: Date.now(),
    intentos: 0,
    estado: 'pendiente',
  }
  const cola = leer()
  cola.push(item)
  escribir(cola)
  return item
}

export function descartar(id: string): void {
  escribir(leer().filter((d) => d.id !== id))
}

/** Re-marca un item con error como pendiente para volver a intentarlo. */
export function reintentar(id: string): void {
  const cola = leer().map((d) => (d.id === id ? { ...d, estado: 'pendiente' as const } : d))
  escribir(cola)
  void procesarCola()
}

let procesando = false

/**
 * Intenta vaciar la cola: cada texto → interpret() → guardarMovimiento().
 * - Éxito: se quita de la cola.
 * - Sin red / timeout / servidor: se deja para después (corta el lote).
 * - No entendido: se marca 'error' para que el usuario lo revise; sigue con el resto.
 */
export async function procesarCola(): Promise<void> {
  if (procesando) return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return

  procesando = true
  try {
    let cola = leer().filter((d) => d.estado === 'pendiente')
    for (const item of cola) {
      try {
        const m = await interpret(item.raw)
        await guardarMovimiento({
          tipo: m.tipo,
          concepto: m.concepto,
          monto: m.monto,
          moneda: m.moneda,
          fecha: m.fecha,
        })
        // Quitar este item (releer por si cambió mientras tanto).
        escribir(leer().filter((d) => d.id !== item.id))
      } catch (e) {
        const code = e instanceof InterpretError ? e.code : 'servidor'
        if (code === 'no_entendido') {
          // Falla permanente: marcar para revisión, no perderlo.
          escribir(
            leer().map((d) =>
              d.id === item.id ? { ...d, estado: 'error' as const, intentos: d.intentos + 1 } : d,
            ),
          )
        } else {
          // Falla transitoria (señal): subir intento y cortar; se reintenta luego.
          escribir(
            leer().map((d) =>
              d.id === item.id ? { ...d, intentos: d.intentos + 1 } : d,
            ),
          )
          break
        }
      }
    }
  } finally {
    procesando = false
  }
}

/** Engancha el reintento automático al volver la señal y al cargar la app. */
export function iniciarSync(): void {
  window.addEventListener('online', () => void procesarCola())
  // Intento inicial (por si quedó algo de una sesión anterior).
  if (typeof navigator === 'undefined' || navigator.onLine) void procesarCola()
}
