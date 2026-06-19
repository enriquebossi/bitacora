// Estado global mínimo: solo la sesión. El resto de las pantallas piden sus
// datos cuando los necesitan (mantener el estado chico a propósito).
import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { alCambiarSesion, getSesion } from '../lib/db'

interface AuthState {
  session: Session | null
  user: User | null
  cargando: boolean
  init: () => void
}

let yaInicializado = false

export const useAuth = create<AuthState>((set) => ({
  session: null,
  user: null,
  cargando: true,
  init: () => {
    if (yaInicializado) return
    yaInicializado = true

    // Sesión guardada en el teléfono (si la hay).
    void getSesion().then((session) => {
      set({ session, user: session?.user ?? null, cargando: false })
    })

    // Cambios en vivo (enlace mágico, salir, refresco de token).
    alCambiarSesion((session, user) => {
      set({ session, user, cargando: false })
    })
  },
}))
