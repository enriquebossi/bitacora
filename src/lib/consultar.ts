// ┌─────────────────────────────────────────────────────────────────────────┐
// │ consultar.ts — el "recall". TODO determinístico: consultas a los datos,    │
// │ sin modelo. Se reconocen unas cuantas preguntas de arranque; lo que no     │
// │ calza cae en un "todavía no entiendo esa" amable.                          │
// │ (El único lugar que llama al modelo es el intérprete del dump.)            │
// └─────────────────────────────────────────────────────────────────────────┘
import { fiadosPendientes, movimientosDeHoy, movimientosEntre } from './db'
import { formatQ, rangoSemana } from './format'
import type { Movimiento } from './types'

export interface Respuesta {
  texto: string
  /** true si fue el fallback (no se reconoció la pregunta). */
  fallback?: boolean
}

/** Preguntas que se muestran como botones de ayuda en Consultar. */
export const PREGUNTAS_SUGERIDAS = [
  '¿Cuánto hice hoy?',
  '¿Cuánto vendí hoy?',
  'Ventas de la semana',
  '¿Quién me debe?',
  'Gastos de hoy',
]

/** Quita acentos y baja a minúsculas para comparar sin tropezar. */
function normalizar(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

const tiene = (t: string, ...palabras: string[]) => palabras.some((p) => t.includes(p))

function sumar(movs: Movimiento[], tipo: 'entrada' | 'salida'): number {
  return movs.filter((m) => m.tipo === tipo).reduce((acc, m) => acc + Number(m.monto), 0)
}

/** Responde una pregunta de recall. Determinístico de punta a punta. */
export async function responder(pregunta: string): Promise<Respuesta> {
  const t = normalizar(pregunta)

  // ── Fiados: ¿quién me debe? / ¿cuánto me deben? ──────────────────────────
  if (tiene(t, 'debe', 'deben', 'fiado', 'fiados', 'deuda')) {
    const lista = await fiadosPendientes()
    if (lista.length === 0) {
      return { texto: 'Nadie te debe ahorita. Todo al día. 🙌' }
    }
    const total = lista.reduce((acc, f) => acc + Number(f.monto), 0)
    // Si solo pregunta el monto total ("cuánto me deben"), respuesta corta.
    if (tiene(t, 'cuanto') && !tiene(t, 'quien', 'quienes', 'lista')) {
      return { texto: `Te deben ${formatQ(total)} en total (${lista.length} fiado${lista.length === 1 ? '' : 's'}).` }
    }
    const filas = lista.map((f) => `• ${f.nombre}: ${formatQ(Number(f.monto))}`).join('\n')
    return {
      texto: `Te deben:\n${filas}\n\nTotal: ${formatQ(total)}`,
    }
  }

  // ── Semana ───────────────────────────────────────────────────────────────
  if (tiene(t, 'semana')) {
    const { desde, hasta } = rangoSemana()
    const movs = await movimientosEntre(desde, hasta)
    if (tiene(t, 'gasto', 'gaste', 'gastos', 'compra', 'compre')) {
      const gastos = sumar(movs, 'salida')
      return { texto: `Esta semana gastaste ${formatQ(gastos)}.` }
    }
    const ventas = sumar(movs, 'entrada')
    const nVentas = movs.filter((m) => m.tipo === 'entrada').length
    return {
      texto: `Esta semana llevás ${formatQ(ventas)} en ventas (${nVentas} movimiento${nVentas === 1 ? '' : 's'}).`,
    }
  }

  // ── Hoy (gastos / ventas / resumen) ──────────────────────────────────────
  // Casi todo lo demás se interpreta como "hoy".
  const movs = await movimientosDeHoy()

  if (tiene(t, 'gasto', 'gaste', 'gastos', 'compre', 'compra')) {
    const gastos = sumar(movs, 'salida')
    return { texto: `Hoy gastaste ${formatQ(gastos)}.` }
  }

  if (tiene(t, 'vend', 'venta', 'ventas')) {
    const ventas = sumar(movs, 'entrada')
    const nVentas = movs.filter((m) => m.tipo === 'entrada').length
    return {
      texto: `Hoy vendiste ${formatQ(ventas)} en ${nVentas} venta${nVentas === 1 ? '' : 's'}.`,
    }
  }

  if (tiene(t, 'hoy', 'hice', 'gane', 'llevo', 'caja', 'dia', 'resumen', 'total')) {
    const ventas = sumar(movs, 'entrada')
    const gastos = sumar(movs, 'salida')
    const neto = ventas - gastos
    return {
      texto:
        `Hoy:\n` +
        `• Ventas: ${formatQ(ventas)}\n` +
        `• Gastos: ${formatQ(gastos)}\n` +
        `• Te queda: ${formatQ(neto)}`,
    }
  }

  // ── No reconocida ─────────────────────────────────────────────────────────
  return {
    fallback: true,
    texto:
      'Todavía no entiendo esa. Probá con algo como:\n' +
      '«¿Cuánto hice hoy?», «¿Quién me debe?» o «Ventas de la semana».',
  }
}
