import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { movimientosDeHoy, salir } from '../lib/db'
import { alCambiarCola, conError, pendientes, procesarCola } from '../lib/sync'
import { formatHora, formatMonto, formatQ } from '../lib/format'
import type { Movimiento } from '../lib/types'
import { IconMas, IconReloj, IconSalir } from '../components/Icons'

export function Caja() {
  const navigate = useNavigate()
  const [movs, setMovs] = useState<Movimiento[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(false)
  const [enCola, setEnCola] = useState(pendientes().length)
  const [conProblema, setConProblema] = useState(conError().length)

  const cargar = useCallback(async () => {
    try {
      setError(false)
      const data = await movimientosDeHoy()
      setMovs(data)
    } catch {
      setError(true)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargar()
    const refrescar = () => {
      setEnCola(pendientes().length)
      setConProblema(conError().length)
      void cargar()
    }
    // Refrescar al volver a la pantalla, al reconectar y cuando la cola cambia.
    window.addEventListener('focus', refrescar)
    window.addEventListener('online', refrescar)
    const off = alCambiarCola(() => {
      setEnCola(pendientes().length)
      setConProblema(conError().length)
      void cargar()
    })
    return () => {
      window.removeEventListener('focus', refrescar)
      window.removeEventListener('online', refrescar)
      off()
    }
  }, [cargar])

  const ventas = movs.filter((m) => m.tipo === 'entrada').reduce((a, m) => a + Number(m.monto), 0)
  const gastos = movs.filter((m) => m.tipo === 'salida').reduce((a, m) => a + Number(m.monto), 0)
  const neto = ventas - gastos

  return (
    <div className="px-5 pb-8 pt-6">
      {/* Cabecera */}
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-ink">Bitácora</h1>
          <p className="text-sm capitalize text-muted">{hoyTexto()}</p>
        </div>
        <button
          onClick={async () => {
            await salir()
          }}
          aria-label="Salir"
          className="rounded-full p-2 text-muted active:bg-line"
        >
          <IconSalir width={22} height={22} />
        </button>
      </header>

      {/* Total grande y calmo */}
      <section className="card mb-5 px-6 py-8 text-center">
        <p className="text-base text-muted">Hoy llevás</p>
        <p
          className={[
            'tnum mt-1 text-6xl font-bold leading-none tracking-tight',
            neto < 0 ? 'text-salida' : 'text-ink',
          ].join(' ')}
        >
          {neto < 0 ? '−' : ''}Q{formatMonto(Math.abs(neto))}
        </p>
        <div className="mt-5 flex items-center justify-center gap-6 text-sm">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-entrada" />
            <span className="text-muted">Ventas</span>
            <span className="tnum font-semibold text-ink">{formatQ(ventas)}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-salida" />
            <span className="text-muted">Gastos</span>
            <span className="tnum font-semibold text-ink">{formatQ(gastos)}</span>
          </span>
        </div>
      </section>

      {/* Avisos de la cola sin señal / por revisar */}
      {enCola > 0 && (
        <div className="mb-3 flex items-center gap-2 rounded-xl2 border border-line bg-paper px-4 py-3 text-sm text-muted">
          <IconReloj width={18} height={18} />
          <span>
            {enCola} apunte{enCola === 1 ? '' : 's'} esperando señal. Se guardan solos cuando vuelva.
          </span>
        </div>
      )}
      {conProblema > 0 && (
        <button
          onClick={() => void procesarCola()}
          className="mb-3 flex w-full items-center gap-2 rounded-xl2 border border-salida/30 bg-salida-soft px-4 py-3 text-left text-sm text-salida"
        >
          <span>
            {conProblema} apunte{conProblema === 1 ? ' no se' : 's no se'} pudo leer. Tocá para
            reintentar.
          </span>
        </button>
      )}

      {/* Botón principal */}
      <button onClick={() => navigate('/anotar')} className="btn-primary mb-6">
        <IconMas width={24} height={24} />
        Anotar
      </button>

      {/* Movimientos de hoy */}
      <section>
        <h2 className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-muted">
          Movimientos de hoy
        </h2>

        {cargando ? (
          <ListaCargando />
        ) : error ? (
          <p className="rounded-xl2 bg-paper px-4 py-6 text-center text-muted">
            No se pudieron cargar. Bajá para reintentar.
          </p>
        ) : movs.length === 0 ? (
          <div className="rounded-xl2 border border-dashed border-line px-4 py-10 text-center">
            <p className="text-ink">Todavía no anotás nada hoy.</p>
            <p className="mt-1 text-sm text-muted">Tocá «Anotar» y contame qué vendiste o gastaste.</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {movs.map((m) => (
              <FilaMovimiento key={m.id} m={m} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function FilaMovimiento({ m }: { m: Movimiento }) {
  const esEntrada = m.tipo === 'entrada'
  return (
    <li className="card flex items-center gap-3 px-4 py-3">
      <span
        className={[
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-bold',
          esEntrada ? 'bg-entrada-soft text-entrada' : 'bg-salida-soft text-salida',
        ].join(' ')}
        aria-hidden
      >
        {esEntrada ? '↓' : '↑'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{m.concepto}</p>
        <p className="text-xs text-muted">{formatHora(m.created_at)}</p>
      </div>
      <span
        className={[
          'tnum shrink-0 font-semibold',
          esEntrada ? 'text-entrada' : 'text-salida',
        ].join(' ')}
      >
        {esEntrada ? '+' : '−'}
        {formatQ(Number(m.monto))}
      </span>
    </li>
  )
}

function ListaCargando() {
  return (
    <ul className="flex flex-col gap-2">
      {[0, 1, 2].map((i) => (
        <li key={i} className="card flex items-center gap-3 px-4 py-3">
          <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-line" />
          <span className="h-4 flex-1 animate-pulse rounded bg-line" />
          <span className="h-4 w-12 animate-pulse rounded bg-line" />
        </li>
      ))}
    </ul>
  )
}

function hoyTexto(): string {
  const f = new Intl.DateTimeFormat('es-GT', {
    timeZone: 'America/Guatemala',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())
  return f
}
