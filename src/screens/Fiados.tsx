import { useCallback, useEffect, useState } from 'react'
import { agregarFiado, borrarFiado, cambiarEstadoFiado, listarFiados } from '../lib/db'
import { formatFechaCorta, formatQ } from '../lib/format'
import type { Fiado } from '../lib/types'
import { toast } from '../components/Toast'
import { IconBasura, IconCampana, IconCheck, IconMas } from '../components/Icons'

export function Fiados() {
  const [fiados, setFiados] = useState<Fiado[]>([])
  const [cargando, setCargando] = useState(true)
  const [agregando, setAgregando] = useState(false)
  const [nombre, setNombre] = useState('')
  const [monto, setMonto] = useState('')

  const cargar = useCallback(async () => {
    try {
      setFiados(await listarFiados())
    } catch {
      toast('No se pudieron cargar los fiados', 'error')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    const n = nombre.trim()
    const m = Number(monto)
    if (!n || !(m > 0)) {
      toast('Poné un nombre y un monto', 'error')
      return
    }
    try {
      await agregarFiado({ nombre: n, monto: m })
      setNombre('')
      setMonto('')
      setAgregando(false)
      toast('Fiado anotado', 'ok')
      void cargar()
    } catch {
      toast('No se pudo guardar', 'error')
    }
  }

  async function saldar(f: Fiado) {
    try {
      await cambiarEstadoFiado(f.id, f.estado === 'pendiente' ? 'pagado' : 'pendiente')
      void cargar()
    } catch {
      toast('No se pudo actualizar', 'error')
    }
  }

  async function eliminar(f: Fiado) {
    try {
      await borrarFiado(f.id)
      void cargar()
    } catch {
      toast('No se pudo borrar', 'error')
    }
  }

  const pendientes = fiados.filter((f) => f.estado === 'pendiente')
  const totalPendiente = pendientes.reduce((a, f) => a + Number(f.monto), 0)

  return (
    <div className="px-5 pb-8 pt-6">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Fiados</h1>
          <p className="text-sm text-muted">Quién te debe.</p>
        </div>
        <button
          onClick={() => setAgregando((v) => !v)}
          className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white active:bg-accent-ink"
        >
          <IconMas width={18} height={18} />
          Agregar
        </button>
      </header>

      {/* Total pendiente */}
      {pendientes.length > 0 && (
        <div className="card mb-4 px-5 py-4 text-center">
          <p className="text-sm text-muted">Te deben en total</p>
          <p className="tnum text-3xl font-bold text-ink">{formatQ(totalPendiente)}</p>
        </div>
      )}

      {/* Formulario agregar */}
      {agregando && (
        <form onSubmit={guardar} className="card mb-4 flex flex-col gap-3 p-4">
          <input
            autoFocus
            className="field py-3 text-base"
            placeholder="Nombre (ej. Doña María)"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
          <div className="flex items-center gap-2">
            <span className="text-lg text-muted">Q</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              className="field py-3 text-base"
              placeholder="0.00"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setAgregando(false)} className="btn-ghost flex-1">
              Cancelar
            </button>
            <button type="submit" className="btn-primary flex-1">
              Guardar
            </button>
          </div>
        </form>
      )}

      {/* Lista */}
      {cargando ? (
        <p className="py-8 text-center text-muted">Cargando…</p>
      ) : fiados.length === 0 ? (
        <div className="rounded-xl2 border border-dashed border-line px-4 py-10 text-center">
          <p className="text-ink">No hay fiados anotados.</p>
          <p className="mt-1 text-sm text-muted">Tocá «Agregar» cuando alguien te quede debiendo.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {fiados.map((f) => (
            <FilaFiado key={f.id} f={f} onSaldar={() => saldar(f)} onBorrar={() => eliminar(f)} />
          ))}
        </ul>
      )}
    </div>
  )
}

function FilaFiado({
  f,
  onSaldar,
  onBorrar,
}: {
  f: Fiado
  onSaldar: () => void
  onBorrar: () => void
}) {
  const pagado = f.estado === 'pagado'
  return (
    <li className={['card flex items-center gap-3 px-4 py-3', pagado ? 'opacity-60' : ''].join(' ')}>
      <div className="min-w-0 flex-1">
        <p className={['truncate font-medium', pagado ? 'text-muted line-through' : 'text-ink'].join(' ')}>
          {f.nombre}
        </p>
        <p className="text-xs text-muted">{formatFechaCorta(f.created_at)}</p>
      </div>
      <span className={['tnum font-semibold', pagado ? 'text-muted' : 'text-ink'].join(' ')}>
        {formatQ(Number(f.monto))}
      </span>

      {/* Recordar cobro — solo visual por ahora */}
      {!pagado && (
        <button
          onClick={() => toast('Pronto vas a poder mandar el recordatorio.', 'info')}
          aria-label="Recordar cobro"
          title="Recordar cobro (pronto)"
          className="rounded-full p-2 text-muted active:bg-line"
        >
          <IconCampana width={20} height={20} />
        </button>
      )}

      {/* Saldar / reabrir */}
      <button
        onClick={onSaldar}
        aria-label={pagado ? 'Marcar como pendiente' : 'Marcar como pagado'}
        className={[
          'flex h-9 w-9 items-center justify-center rounded-full',
          pagado ? 'bg-line text-muted' : 'bg-entrada-soft text-entrada',
        ].join(' ')}
      >
        <IconCheck width={20} height={20} />
      </button>

      {pagado && (
        <button
          onClick={onBorrar}
          aria-label="Borrar"
          className="rounded-full p-2 text-muted active:bg-line"
        >
          <IconBasura width={18} height={18} />
        </button>
      )}
    </li>
  )
}
