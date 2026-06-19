// Marco común de las pantallas con pestañas (Caja, Consultar, Fiados).
// Columna a pantalla completa: el contenido scrollea dentro de <main> y la
// barra de abajo queda fija al pie sin taparlo. Anotar va aparte.
import { Outlet } from 'react-router-dom'
import { BottomNav } from './BottomNav'

export function Layout() {
  return (
    <div className="mx-auto flex h-[100dvh] max-w-md flex-col">
      <main className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
