// Aviso breve abajo de la pantalla. Mínimo: un emisor + un componente.
import { useEffect, useState } from 'react'

const EVENTO = 'bitacora:toast'

export type ToastTipo = 'ok' | 'info' | 'error'

/** Mostrar un aviso desde cualquier parte. */
export function toast(mensaje: string, tipo: ToastTipo = 'info'): void {
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: { mensaje, tipo } }))
}

interface Aviso {
  id: number
  mensaje: string
  tipo: ToastTipo
}

let contador = 0

export function Toaster() {
  const [avisos, setAvisos] = useState<Aviso[]>([])

  useEffect(() => {
    const handler = (e: Event) => {
      const { mensaje, tipo } = (e as CustomEvent).detail as { mensaje: string; tipo: ToastTipo }
      const id = ++contador
      setAvisos((prev) => [...prev, { id, mensaje, tipo }])
      setTimeout(() => setAvisos((prev) => prev.filter((a) => a.id !== id)), 3800)
    }
    window.addEventListener(EVENTO, handler)
    return () => window.removeEventListener(EVENTO, handler)
  }, [])

  if (avisos.length === 0) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4">
      {avisos.map((a) => (
        <div
          key={a.id}
          className={[
            'pointer-events-auto max-w-sm rounded-xl2 px-4 py-3 text-center text-sm font-medium shadow-card',
            a.tipo === 'ok'
              ? 'bg-entrada text-white'
              : a.tipo === 'error'
                ? 'bg-salida text-white'
                : 'bg-ink text-white',
          ].join(' ')}
        >
          {a.mensaje}
        </div>
      ))}
    </div>
  )
}
