import { createClient } from '@supabase/supabase-js'

// Único lugar donde se crea el cliente de Supabase.
// Solo claves PÚBLICAS llegan al navegador. La ANTHROPIC_API_KEY jamás vive
// aquí: solo existe como secreto dentro de la Edge Function `interpret`.

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  // Mensaje claro en desarrollo si faltan las variables (.env).
  // No revienta la app en blanco sin explicación.
  console.warn(
    '[Bitácora] Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY. ' +
      'Copiá .env.example como .env y completalas (ver README).',
  )
}

// Si faltan, usamos valores de relleno VÁLIDOS en forma (no vacíos) para que
// createClient no reviente y la app pueda mostrar el aviso de "falta configurar"
// en vez de quedar en blanco. Cualquier llamada real fallará y se maneja arriba.
export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  anonKey || 'placeholder-anon-key',
  {
    auth: {
      // Sesión persistente en el teléfono: el usuario no vuelve a entrar cada vez.
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)

/** ¿Están configuradas las variables mínimas para hablar con Supabase? */
export const supabaseConfigurado = Boolean(url && anonKey)
