import { useEffect, useRef, useState } from 'react'
import { PREGUNTAS_SUGERIDAS, responder } from '../lib/consultar'
import { toast } from '../components/Toast'
import { IconCopiar, IconEnviar } from '../components/Icons'

interface Burbuja {
  id: number
  de: 'usuario' | 'app'
  texto: string
}

let contador = 0

export function Consultar() {
  const [mensajes, setMensajes] = useState<Burbuja[]>([
    {
      id: ++contador,
      de: 'app',
      texto: 'Hola. Preguntame algo de tu día: «¿Cuánto hice hoy?», «¿Quién me debe?»…',
    },
  ])
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const finRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensajes, pensando])

  async function preguntar(pregunta: string) {
    const q = pregunta.trim()
    if (!q || pensando) return
    setMensajes((m) => [...m, { id: ++contador, de: 'usuario', texto: q }])
    setTexto('')
    setPensando(true)
    try {
      const r = await responder(q)
      setMensajes((m) => [...m, { id: ++contador, de: 'app', texto: r.texto }])
    } catch {
      setMensajes((m) => [
        ...m,
        { id: ++contador, de: 'app', texto: 'Algo falló al consultar. Probá otra vez.' },
      ])
    } finally {
      setPensando(false)
    }
  }

  async function copiar(t: string) {
    try {
      await navigator.clipboard.writeText(t)
      toast('Copiado para WhatsApp', 'ok')
    } catch {
      toast('No se pudo copiar', 'error')
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="px-5 pb-3 pt-6">
        <h1 className="text-xl font-bold tracking-tight text-ink">Consultar</h1>
        <p className="text-sm text-muted">Preguntá con tus palabras.</p>
      </header>

      {/* Conversación */}
      <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-5 py-2">
        {mensajes.map((m) =>
          m.de === 'usuario' ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-line rounded-xl2 rounded-br-md bg-accent px-4 py-2.5 text-white">
                {m.texto}
              </div>
            </div>
          ) : (
            <div key={m.id} className="flex flex-col items-start">
              <div className="max-w-[88%] whitespace-pre-line rounded-xl2 rounded-bl-md border border-line bg-surface px-4 py-2.5 text-ink shadow-card">
                {m.texto}
              </div>
              {m.id !== 1 && (
                <button
                  onClick={() => copiar(m.texto)}
                  className="mt-1 flex items-center gap-1.5 px-1 text-xs font-medium text-accent"
                >
                  <IconCopiar width={14} height={14} />
                  Copiar al chat
                </button>
              )}
            </div>
          ),
        )}
        {pensando && (
          <div className="flex justify-start">
            <div className="rounded-xl2 rounded-bl-md border border-line bg-surface px-4 py-3 shadow-card">
              <span className="flex gap-1">
                <Punto /> <Punto /> <Punto />
              </span>
            </div>
          </div>
        )}
        <div ref={finRef} />
      </div>

      {/* Sugerencias */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-2">
        {PREGUNTAS_SUGERIDAS.map((p) => (
          <button
            key={p}
            onClick={() => preguntar(p)}
            disabled={pensando}
            className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink active:bg-paper disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Entrada */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          preguntar(texto)
        }}
        className="flex items-center gap-2 border-t border-line bg-surface px-4 py-3"
      >
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escribí tu pregunta…"
          className="field flex-1 py-3 text-base"
        />
        <button
          type="submit"
          aria-label="Preguntar"
          disabled={!texto.trim() || pensando}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-white active:bg-accent-ink disabled:opacity-50"
        >
          <IconEnviar width={22} height={22} />
        </button>
      </form>
    </div>
  )
}

function Punto() {
  return <span className="h-2 w-2 animate-bounce rounded-full bg-muted [animation-delay:0ms]" />
}
