// ┌─────────────────────────────────────────────────────────────────────────┐
// │ db.ts — la ÚNICA puerta entre la app y el backend.                         │
// │ Toda lectura/escritura pasa por aquí. Si mañana se cambia Supabase por     │
// │ otra cosa, solo se reescribe este archivo; las pantallas no se tocan.      │
// └─────────────────────────────────────────────────────────────────────────┘
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { rangoDelDia } from './format'
import type { EstadoFiado, Fiado, Movimiento, Tipo } from './types'

// ── Autenticación ──────────────────────────────────────────────────────────

/** Manda el "enlace mágico" al correo. Sin contraseñas. */
export async function entrarConCorreo(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      // Al volver del enlace, que caiga en la app.
      emailRedirectTo: window.location.origin,
    },
  })
  if (error) throw error
}

export async function salir(): Promise<void> {
  await supabase.auth.signOut()
}

export async function getSesion(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession()
  return data.session
}

/** Avisa cada vez que cambia la sesión (entró, salió, refrescó token). */
export function alCambiarSesion(cb: (session: Session | null, user: User | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    cb(session, session?.user ?? null)
  })
  return () => data.subscription.unsubscribe()
}

// ── Movimientos (tabla transactions) ─────────────────────────────────────────

/** Guarda un movimiento ya confirmado. Solo persiste lo estructurado. */
export async function guardarMovimiento(input: {
  tipo: Tipo
  concepto: string
  monto: number
  moneda?: string
  // Fecha opcional: si viene del intérprete (YYYY-MM-DD) se respeta como created_at.
  fecha?: string
}): Promise<Movimiento> {
  const { data: userData } = await supabase.auth.getUser()
  const user_id = userData.user?.id
  if (!user_id) throw new Error('No hay sesión activa.')

  const fila: Record<string, unknown> = {
    user_id,
    tipo: input.tipo,
    concepto: input.concepto.trim(),
    monto: input.monto,
    moneda: input.moneda ?? 'GTQ',
  }
  // Si el intérprete dio una fecha distinta de hoy, la honramos al mediodía
  // Guatemala (evita saltos de día por zona horaria).
  if (input.fecha) fila.created_at = `${input.fecha}T12:00:00-06:00`

  const { data, error } = await supabase
    .from('transactions')
    .insert(fila)
    .select()
    .single()
  if (error) throw error
  return data as Movimiento
}

/** Movimientos de hoy (Guatemala), del más reciente al más viejo. */
export async function movimientosDeHoy(): Promise<Movimiento[]> {
  const { desde, hasta } = rangoDelDia()
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .gte('created_at', desde)
    .lte('created_at', hasta)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Movimiento[]
}

/** Movimientos entre dos instantes ISO (para Consultar). */
export async function movimientosEntre(desde: string, hasta: string): Promise<Movimiento[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .gte('created_at', desde)
    .lte('created_at', hasta)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Movimiento[]
}

// ── Fiados (tabla debts) ─────────────────────────────────────────────────────

/** Todos los fiados del usuario. Pendientes primero, luego por fecha. */
export async function listarFiados(): Promise<Fiado[]> {
  const { data, error } = await supabase
    .from('debts')
    .select('*')
    .order('estado', { ascending: true }) // 'pagado' < 'pendiente' alfabéticamente → invertimos abajo
    .order('created_at', { ascending: false })
  if (error) throw error
  const filas = (data ?? []) as Fiado[]
  // Pendientes arriba siempre.
  return filas.sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === 'pendiente' ? -1 : 1
    return a.created_at < b.created_at ? 1 : -1
  })
}

/** Solo los fiados pendientes (para "¿quién me debe?"). */
export async function fiadosPendientes(): Promise<Fiado[]> {
  const { data, error } = await supabase
    .from('debts')
    .select('*')
    .eq('estado', 'pendiente')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Fiado[]
}

export async function agregarFiado(input: { nombre: string; monto: number }): Promise<Fiado> {
  const { data: userData } = await supabase.auth.getUser()
  const user_id = userData.user?.id
  if (!user_id) throw new Error('No hay sesión activa.')

  const { data, error } = await supabase
    .from('debts')
    .insert({
      user_id,
      nombre: input.nombre.trim(),
      monto: input.monto,
      estado: 'pendiente' as EstadoFiado,
    })
    .select()
    .single()
  if (error) throw error
  return data as Fiado
}

export async function cambiarEstadoFiado(id: string, estado: EstadoFiado): Promise<void> {
  const { error } = await supabase.from('debts').update({ estado }).eq('id', id)
  if (error) throw error
}

export async function borrarFiado(id: string): Promise<void> {
  const { error } = await supabase.from('debts').delete().eq('id', id)
  if (error) throw error
}

// ── Integración futura (costuras, no features) ────────────────────────────────
// • WhatsApp ingress: un webhook escribiría aquí mismo vía guardarMovimiento().
// • Voz / foto: alimentarían interpret() igual que el texto; este archivo no cambia.
// • Capa de archivo/sellado: leería transactions en lote; agregar aquí su lectura.
