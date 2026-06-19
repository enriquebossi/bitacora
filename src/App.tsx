import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './store/auth'
import { iniciarSync } from './lib/sync'
import { Layout } from './components/Layout'
import { Toaster } from './components/Toast'
import { Entrar } from './screens/Entrar'
import { Caja } from './screens/Caja'
import { Anotar } from './screens/Anotar'
import { Consultar } from './screens/Consultar'
import { Fiados } from './screens/Fiados'

export default function App() {
  const { session, cargando, init } = useAuth()

  useEffect(() => {
    init()
    iniciarSync()
  }, [init])

  return (
    <>
      <Toaster />
      {cargando ? (
        <Splash />
      ) : !session ? (
        <Routes>
          <Route path="*" element={<Entrar />} />
        </Routes>
      ) : (
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Caja />} />
            <Route path="consultar" element={<Consultar />} />
            <Route path="fiados" element={<Fiados />} />
          </Route>
          <Route path="anotar" element={<Anotar />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  )
}

function Splash() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 text-muted">
      <div className="text-3xl font-bold tracking-tight text-ink">Bitácora</div>
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" />
    </div>
  )
}
