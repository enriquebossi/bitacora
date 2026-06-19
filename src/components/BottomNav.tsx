// Barra de abajo: pensada para el pulgar. Tres pestañas grandes y, al centro,
// el botón "Anotar" levantado — la acción más importante, siempre a la mano.
import { NavLink, useNavigate } from 'react-router-dom'
import { IconCaja, IconChat, IconFiados, IconMas } from './Icons'

function Tab({
  to,
  label,
  children,
}: {
  to: string
  label: string
  children: React.ReactNode
}) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        [
          'flex flex-1 flex-col items-center justify-center gap-1 py-2 text-xs font-medium transition',
          isActive ? 'text-accent' : 'text-muted',
        ].join(' ')
      }
    >
      {children}
      <span>{label}</span>
    </NavLink>
  )
}

export function BottomNav() {
  const navigate = useNavigate()
  return (
    <nav
      className="z-40 shrink-0 border-t border-line bg-surface/95 backdrop-blur"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto flex max-w-md items-stretch">
        <Tab to="/" label="Caja">
          <IconCaja width={26} height={26} />
        </Tab>
        <Tab to="/consultar" label="Consultar">
          <IconChat width={26} height={26} />
        </Tab>

        {/* Columna central: botón "Anotar" levantado + su etiqueta */}
        <div className="flex w-24 flex-col items-center">
          <button
            onClick={() => navigate('/anotar')}
            aria-label="Anotar"
            className="-mt-7 flex h-16 w-16 items-center justify-center rounded-full
              bg-accent text-white shadow-lift transition active:scale-95 active:bg-accent-ink"
          >
            <IconMas width={30} height={30} />
          </button>
          <span className="mt-1 pb-2 text-xs font-semibold text-accent">Anotar</span>
        </div>

        <Tab to="/fiados" label="Fiados">
          <IconFiados width={26} height={26} />
        </Tab>
      </div>
    </nav>
  )
}
