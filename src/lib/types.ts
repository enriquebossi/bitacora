// Tipos compartidos por toda la app. Son el "contrato" entre la base de datos,
// el intérprete y la interfaz. Si algún día cambia el backend, esto se queda.

export type Tipo = 'entrada' | 'salida'
export type EstadoFiado = 'pendiente' | 'pagado'

/** Una fila de la tabla `transactions` (un movimiento de caja ya guardado). */
export interface Movimiento {
  id: string
  user_id: string
  tipo: Tipo
  concepto: string
  monto: number
  moneda: string
  created_at: string
}

/** Una fila de la tabla `debts` (un fiado). */
export interface Fiado {
  id: string
  user_id: string
  nombre: string
  monto: number
  estado: EstadoFiado
  created_at: string
}

/**
 * Lo que devuelve el intérprete (la Edge Function `interpret`) cuando entiende
 * un texto. Todavía NO está guardado: el usuario lo confirma o edita primero.
 */
export interface ParsedMovement {
  tipo: Tipo
  concepto: string
  monto: number
  moneda: string // 'GTQ' por defecto
  fecha: string // YYYY-MM-DD en zona America/Guatemala
  confidence: number // 0–1
}

/** Error con forma conocida que el intérprete puede devolver para mostrarlo bonito. */
export class InterpretError extends Error {
  constructor(
    message: string,
    public code: 'no_entendido' | 'sin_red' | 'tiempo_agotado' | 'servidor' = 'servidor',
  ) {
    super(message)
    this.name = 'InterpretError'
  }
}
