import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { interpret } from '../lib/interpret'
import { guardarMovimiento } from '../lib/db'
import { encolarDump } from '../lib/sync'
import { InterpretError, type ParsedMovement, type Tipo } from '../lib/types'
import { formatFechaCorta, formatQ } from '../lib/format'
import { toast } from '../components/Toast'
import { IconAtras, IconCamara, IconCheck, IconLapiz, IconMic } from '../components/Icons'

type Modo = 'escribir' | 'leyendo' | 'confirmar' | 'guardando'

export function Anotar() {
  const navigate = useNavigate()
  const [modo, setModo] = useState<Modo>('escribir')
  const [raw, setRaw] = useState('')
  const [parsed, setParsed] = useState<ParsedMovement | null>(null)
  const [error, setError] = useState<{ msg: string; reintentable: boolean } | null>(null)

  async function leer() {
    const texto = raw.trim()
    if (!texto) return
    setModo('leyendo')
    setError(null)
    try {
      const m = await interpret(texto)
      setParsed(m)
      setModo('confirmar')
    } catch (e) {
      const code = e instanceof InterpretError ? e.code : 'servidor'
      if (code === 'sin_red') {
        // Sin señal: guardar el texto crudo y procesar al reconectar.
        encolarDump(texto)
        toast('Se guardó. Se va a procesar cuando vuelva la señal.', 'ok')
        navigate('/')
        return
      }
      setModo('escribir')
      if (code === 'no_entendido') {
        setError({ msg: 'No entendí, escribilo de otra forma.', reintentable: false })
      } else if (code === 'tiempo_agotado') {
        setError({ msg: 'Tardó demasiado. Probá de nuevo.', reintentable: true })
      } else {
        setError({ msg: 'No se pudo procesar ahora. Probá de nuevo.', reintentable: true })
      }
    }
  }

  function guardarParaDespues() {
    const texto = raw.trim()
    if (!texto) return
    encolarDump(texto)
    toast('Se guardó. Se va a procesar más tarde.', 'ok')
    navigate('/')
  }

  async function confirmar() {
    if (!parsed) return
    setModo('guardando')
    try {
      await guardarMovimiento({
        tipo: parsed.tipo,
        concepto: parsed.concepto,
        monto: parsed.monto,
        moneda: parsed.moneda,
        fecha: parsed.fecha,
      })
      toast('Anotado ✓', 'ok')
      navigate('/')
    } catch {
      setModo('confirmar')
      toast('No se pudo guardar. Probá de nuevo.', 'error')
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-8 pt-6">
      <header className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate('/')}
          aria-label="Volver"
          className="rounded-full p-2 text-ink active:bg-line"
        >
          <IconAtras width={24} height={24} />
        </button>
        <h1 className="text-xl font-bold tracking-tight text-ink">Anotar</h1>
      </header>

      {modo === 'confirmar' && parsed ? (
        <TarjetaConfirmar
          parsed={parsed}
          onCambio={setParsed}
          onGuardar={confirmar}
          onVolver={() => {
            setParsed(null)
            setModo('escribir')
          }}
        />
      ) : modo === 'guardando' && parsed ? (
        <TarjetaConfirmar parsed={parsed} guardando onCambio={() => {}} onGuardar={() => {}} onVolver={() => {}} />
      ) : (
        <>
          <label htmlFor="dump" className="mb-2 text-base text-muted">
            Contame qué pasó, como lo dirías vos:
          </label>
          <textarea
            id="dump"
            autoFocus
            rows={4}
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value)
              if (error) setError(null)
            }}
            placeholder="Vendí 10 libras de tomate a Q5"
            className="field resize-none text-xl leading-relaxed"
            disabled={modo === 'leyendo'}
          />

          {/* Mic y cámara — todavía no, pero ya se ven */}
          <div className="mt-3 flex gap-3">
            <BotonPronto label="Hablar">
              <IconMic width={22} height={22} />
            </BotonPronto>
            <BotonPronto label="Foto">
              <IconCamara width={22} height={22} />
            </BotonPronto>
          </div>

          {error && (
            <div className="mt-4 rounded-xl2 border border-salida/30 bg-salida-soft px-4 py-3 text-sm text-salida">
              {error.msg}
            </div>
          )}

          <div className="mt-auto pt-6">
            {error?.reintentable && (
              <button onClick={guardarParaDespues} className="btn-ghost mb-3 w-full">
                Guardar para después
              </button>
            )}
            <button onClick={leer} className="btn-primary" disabled={modo === 'leyendo' || !raw.trim()}>
              {modo === 'leyendo' ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Leyendo…
                </>
              ) : (
                'Listo'
              )}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function TarjetaConfirmar({
  parsed,
  onCambio,
  onGuardar,
  onVolver,
  guardando = false,
}: {
  parsed: ParsedMovement
  onCambio: (m: ParsedMovement) => void
  onGuardar: () => void
  onVolver: () => void
  guardando?: boolean
}) {
  const [editando, setEditando] = useState(false)
  const set = (cambio: Partial<ParsedMovement>) => onCambio({ ...parsed, ...cambio })
  const dudoso = parsed.confidence < 0.6

  return (
    <div className="flex flex-1 flex-col">
      <p className="mb-3 text-base text-muted">¿Así está bien? Tocá para corregir.</p>

      <div className="card p-5">
        {/* Tipo: entrada / salida */}
        <div className="mb-5 grid grid-cols-2 gap-2">
          {(['entrada', 'salida'] as Tipo[]).map((t) => {
            const activo = parsed.tipo === t
            return (
              <button
                key={t}
                disabled={guardando}
                onClick={() => set({ tipo: t })}
                className={[
                  'rounded-xl2 border px-3 py-3 text-center font-semibold capitalize transition',
                  activo && t === 'entrada'
                    ? 'border-entrada bg-entrada-soft text-entrada'
                    : activo && t === 'salida'
                      ? 'border-salida bg-salida-soft text-salida'
                      : 'border-line bg-surface text-muted',
                ].join(' ')}
              >
                {t === 'entrada' ? 'Entrada' : 'Salida'}
              </button>
            )
          })}
        </div>

        {/* Concepto */}
        <Campo etiqueta="Concepto">
          {editando ? (
            <input
              className="field py-3 text-lg"
              value={parsed.concepto}
              onChange={(e) => set({ concepto: e.target.value })}
            />
          ) : (
            <p className="text-xl font-medium text-ink">{parsed.concepto}</p>
          )}
        </Campo>

        {/* Monto */}
        <Campo etiqueta="Monto">
          {editando ? (
            <div className="flex items-center gap-2">
              <span className="text-lg text-muted">Q</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                className="field py-3 text-lg"
                value={parsed.monto}
                onChange={(e) => set({ monto: Number(e.target.value) })}
              />
            </div>
          ) : (
            <p
              className={[
                'tnum text-2xl font-bold',
                parsed.tipo === 'entrada' ? 'text-entrada' : 'text-salida',
              ].join(' ')}
            >
              {formatQ(parsed.monto)}
            </p>
          )}
        </Campo>

        {/* Fecha */}
        <Campo etiqueta="Fecha">
          {editando ? (
            <input
              type="date"
              className="field py-3 text-lg"
              value={parsed.fecha}
              onChange={(e) => set({ fecha: e.target.value })}
            />
          ) : (
            <p className="text-lg text-ink">{formatFechaCorta(`${parsed.fecha}T12:00:00-06:00`)}</p>
          )}
        </Campo>

        {dudoso && !editando && (
          <p className="mt-3 text-sm text-salida">Revisá que esté bien, no estoy seguro.</p>
        )}

        {!guardando && (
          <button
            onClick={() => setEditando((v) => !v)}
            className="mt-4 flex items-center gap-1.5 text-sm font-medium text-accent"
          >
            <IconLapiz width={16} height={16} />
            {editando ? 'Dejar de editar' : 'Editar'}
          </button>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        <button onClick={onGuardar} className="btn-primary" disabled={guardando || !parsed.concepto.trim() || !(parsed.monto > 0)}>
          {guardando ? (
            <>
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              Guardando…
            </>
          ) : (
            <>
              <IconCheck width={22} height={22} />
              Guardar
            </>
          )}
        </button>
        {!guardando && (
          <button onClick={onVolver} className="text-center text-sm font-medium text-muted">
            Volver a escribir
          </button>
        )}
      </div>
    </div>
  )
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 last:mb-0">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{etiqueta}</p>
      {children}
    </div>
  )
}

function BotonPronto({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-1 rounded-xl2 border border-dashed border-line bg-paper py-3 text-muted opacity-70">
      {children}
      <span className="text-xs">{label}</span>
      <span className="absolute -top-2 right-2 rounded-full bg-line px-2 py-0.5 text-[10px] font-semibold text-muted">
        pronto
      </span>
    </div>
  )
}
