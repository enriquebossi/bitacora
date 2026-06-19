import { useState } from 'react'
import { entrarConCorreo } from '../lib/db'
import { supabaseConfigurado } from '../lib/supabase'

export function Entrar() {
  const [correo, setCorreo] = useState('')
  const [estado, setEstado] = useState<'idle' | 'enviando' | 'enviado' | 'error'>('idle')
  const [mensaje, setMensaje] = useState('')

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    const email = correo.trim()
    if (!email || !email.includes('@')) {
      setEstado('error')
      setMensaje('Escribí un correo válido.')
      return
    }
    setEstado('enviando')
    setMensaje('')
    try {
      await entrarConCorreo(email)
      setEstado('enviado')
    } catch {
      setEstado('error')
      setMensaje('No se pudo enviar. Probá de nuevo en un momento.')
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-6 py-10">
      <div className="mb-10">
        <h1 className="text-4xl font-bold tracking-tight text-ink">Bitácora</h1>
        <p className="mt-2 text-lg text-muted">Tu libro de cuentas, en tus palabras.</p>
      </div>

      {!supabaseConfigurado && (
        <div className="mb-6 rounded-xl2 border border-salida/30 bg-salida-soft px-4 py-3 text-sm text-salida">
          Falta configurar la conexión. Revisá el archivo <code>.env</code> (ver README).
        </div>
      )}

      {estado === 'enviado' ? (
        <div className="card p-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-entrada-soft text-2xl">
            ✉️
          </div>
          <h2 className="text-xl font-semibold text-ink">Revisá tu correo</h2>
          <p className="mt-2 text-muted">
            Te mandamos un enlace a <span className="font-medium text-ink">{correo}</span>. Abrilo
            desde este teléfono y entrás directo. Sin contraseñas.
          </p>
          <button
            onClick={() => setEstado('idle')}
            className="mt-5 text-sm font-medium text-accent underline-offset-2 hover:underline"
          >
            Usar otro correo
          </button>
        </div>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <label className="text-sm font-medium text-muted" htmlFor="correo">
            Tu correo
          </label>
          <input
            id="correo"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="vos@correo.com"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className="field"
          />
          {estado === 'error' && <p className="text-sm text-salida">{mensaje}</p>}
          <button type="submit" className="btn-primary" disabled={estado === 'enviando'}>
            {estado === 'enviando' ? 'Enviando…' : 'Enviarme el enlace'}
          </button>
          <p className="mt-2 text-center text-xs leading-relaxed text-muted">
            Te llega un enlace al correo. Lo abrís y listo. Tus apuntes son solo tuyos.
          </p>
        </form>
      )}
    </div>
  )
}
