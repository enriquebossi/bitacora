// Helpers de fecha (zona Guatemala) y de plata (quetzales).
// Guatemala no cambia de hora: siempre es UTC-6. Por eso podemos fijar el offset.

export const GUATEMALA_TZ = 'America/Guatemala'
const GT_OFFSET = '-06:00'

/** Fecha de hoy en Guatemala, como 'YYYY-MM-DD'. */
export function hoyGuatemala(): string {
  // en-CA da el formato YYYY-MM-DD directo.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: GUATEMALA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** Rango [desde, hasta] que cubre un día completo en Guatemala, en ISO. */
export function rangoDelDia(fecha: string = hoyGuatemala()): { desde: string; hasta: string } {
  return {
    desde: `${fecha}T00:00:00.000${GT_OFFSET}`,
    hasta: `${fecha}T23:59:59.999${GT_OFFSET}`,
  }
}

/** Rango de la semana en curso (desde el lunes 00:00 Guatemala hasta ahora). */
export function rangoSemana(): { desde: string; hasta: string } {
  const hoy = hoyGuatemala()
  // Día de la semana en Guatemala (0=dom ... 6=sáb)
  const diaSemana = new Date(`${hoy}T12:00:00${GT_OFFSET}`).getUTCDay()
  // Cuántos días retroceder para llegar al lunes
  const retroceso = (diaSemana + 6) % 7
  const lunes = correrDias(hoy, -retroceso)
  return {
    desde: `${lunes}T00:00:00.000${GT_OFFSET}`,
    hasta: rangoDelDia(hoy).hasta,
  }
}

/** Suma (o resta) días a una fecha 'YYYY-MM-DD' y devuelve 'YYYY-MM-DD'. */
export function correrDias(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T12:00:00${GT_OFFSET}`)
  base.setUTCDate(base.getUTCDate() + dias)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: GUATEMALA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(base)
}

/** Hora corta y amable: "3:05 p. m." en Guatemala. */
export function formatHora(iso: string): string {
  return new Intl.DateTimeFormat('es-GT', {
    timeZone: GUATEMALA_TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso))
}

/** Fecha corta y amable: "19 jun". */
export function formatFechaCorta(iso: string): string {
  return new Intl.DateTimeFormat('es-GT', {
    timeZone: GUATEMALA_TZ,
    day: 'numeric',
    month: 'short',
  }).format(new Date(iso))
}

/** Plata en quetzales: 1234.5 → "Q1,234.50". Siempre 2 decimales. */
export function formatQ(monto: number): string {
  const n = Number.isFinite(monto) ? monto : 0
  const cuerpo = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${n < 0 ? '−' : ''}Q${cuerpo}`
}

/** Solo el número con separador de miles, sin símbolo (para el total gigante). */
export function formatMonto(monto: number): string {
  const n = Number.isFinite(monto) ? monto : 0
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}
