# Bitácora

**Tu libro de cuentas, en tus palabras.**

Una libreta de cuentas para vendedores y vendedoras del mercado informal en
Guatemala. Le hablás como a una persona: anotás lo que vendiste o gastaste con
tus propias palabras, y la app lo guarda y te lo lee cuando lo necesitás.

Todo se reduce a dos verbos:

- **Anotar (DUMP)** — le tirás el movimiento como salga ("Vendí 10 libras de
  tomate a Q5"). Un intérprete lo convierte en datos limpios que vos confirmás.
- **Consultar (RECALL)** — le preguntás ("¿Cuánto hice hoy?", "¿Quién me debe?")
  y te responde en texto listo para copiar a WhatsApp.

Calma, privada, rápida. Sin anuncios, sin jerga contable, sin venderte nada.

---

## Las cuatro pantallas

1. **Caja** (inicio) — el total de hoy en grande y los movimientos del día.
2. **Anotar** — un solo campo de texto → intérprete → tarjeta para confirmar o
   corregir antes de guardar. (Micrófono y cámara ya se ven, pero dicen "pronto".)
3. **Consultar** — chat con respuestas determinísticas a las preguntas de arranque.
4. **Fiados** — quién te debe; agregar, saldar, y "recordar cobro" (visual por ahora).

---

## Stack

- **React + Vite + TypeScript**, **Tailwind** (UI hecha a mano, sin librería de componentes)
- **React Router** (4 pantallas) · **Zustand** (solo la sesión; el resto, estado local)
- **Supabase**: Auth (enlace mágico), Postgres (con RLS) y una Edge Function (`interpret`)
- Toda llamada a Supabase pasa por [`src/lib/db.ts`](src/lib/db.ts) — el backend es reemplazable.

```
src/
  lib/
    supabase.ts    # crea el cliente (solo claves públicas)
    db.ts          # ÚNICA puerta a los datos (auth + transactions + debts)
    interpret.ts   # interpret(raw) -> ParsedMovement  (llama a la Edge Function)
    sync.ts        # cola offline en localStorage + reintento al volver la señal
    consultar.ts   # "recall" determinístico (sin modelo)
    format.ts      # fechas (zona Guatemala) y quetzales
    types.ts       # contratos compartidos
  store/auth.ts    # sesión (Zustand)
  screens/         # Entrar, Caja, Anotar, Consultar, Fiados
  components/      # Layout, BottomNav, Toast, Icons
supabase/
  schema.sql                 # tablas + RLS (idempotente)
  functions/interpret/       # la Edge Function (el intérprete)
  config.toml
```

---

## Puesta en marcha

### 0. Requisitos

- Node 18+ y npm
- Una cuenta de [Supabase](https://supabase.com) (plan gratis alcanza)
- La [CLI de Supabase](https://supabase.com/docs/guides/cli) (para la función y el schema)
- Una API key de [Anthropic](https://console.anthropic.com)

### 1. Instalar dependencias

```bash
npm install
```

### 2. Variables de entorno (front-end)

Copiá el ejemplo y completalo:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=TU_CLAVE_ANON_PUBLICA
```

Ambos valores están en Supabase → **Settings → API**. Son claves **públicas**:
es seguro que vivan en el navegador porque la RLS protege los datos. La
`ANTHROPIC_API_KEY` **NUNCA** va acá (ver más abajo).

### 3. Crear las tablas y la RLS

Pegá el contenido de [`supabase/schema.sql`](supabase/schema.sql) en
Supabase → **SQL Editor** → **New query** → **Run**. (Es idempotente: se puede
correr varias veces.)

Crea `transactions` y `debts`, sus índices, activa Row-Level Security y deja las
políticas para que **cada usuario solo lea/escriba sus propias filas**.

### 4. Configurar el secreto y desplegar la Edge Function

La `ANTHROPIC_API_KEY` vive **solo** como secreto de Supabase, leído únicamente
dentro de la función. Jamás llega al bundle del front-end.

```bash
# Conectar tu proyecto local con el de Supabase
supabase login
supabase link --project-ref TU_PROJECT_REF      # el ref está en la URL del proyecto

# Guardar el secreto (lo lee SOLO la Edge Function)
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...

# Desplegar la función `interpret`
supabase functions deploy interpret
```

> `SUPABASE_URL` y `SUPABASE_ANON_KEY` ya existen dentro del runtime de la
> función; no hace falta declararlos. La función exige sesión válida (JWT):
> `config.toml` tiene `verify_jwt = true` y, además, la función verifica el
> usuario en su propio código.

### 5. Auth (enlace mágico)

En Supabase → **Authentication → Providers → Email**, dejá habilitado el correo
con **magic link** (sin contraseñas). En **Authentication → URL Configuration**
agregá tu URL local (`http://localhost:5173`) y la de producción como
*redirect URLs*, para que el enlace devuelva a la app.

### 6. Correr en desarrollo

```bash
npm run dev
```

Abrí `http://localhost:5173`. Entrás con tu correo (te llega un enlace),
anotás un movimiento y lo ves en la Caja.

### Compilar para producción

```bash
npm run build      # tsc + vite build → dist/
npm run preview    # previsualizar el build
```

---

## Cómo encaja el intérprete

```
Anotar (UI)
   └─ src/lib/interpret.ts   interpret(raw): Promise<ParsedMovement>
        └─ supabase.functions.invoke('interpret', { body: { raw } })
             └─ Edge Function  supabase/functions/interpret/index.ts
                  ├─ verifica el JWT del usuario
                  ├─ llama a Anthropic (claude-haiku-4-5-20251001)
                  ├─ parsea y VALIDA el JSON del lado del servidor
                  └─ devuelve { tipo, concepto, monto, moneda, fecha, confidence }
```

El resto de la app depende solo de la firma `interpret(raw)`. El prompt del
sistema está como una constante fácil de afinar dentro de la función
([`supabase/functions/interpret/index.ts`](supabase/functions/interpret/index.ts)).

**¿Cambiar a OpenAI?** En esa función, cambiá la URL de la API, el header de
autorización y el nombre del modelo. El contrato de entrada/salida no cambia, así
que la interfaz no se toca.

---

## Resiliencia (offline)

Si anotás sin señal, el texto crudo se guarda en `localStorage` y se te avisa
"se guardó, se va a procesar cuando vuelva la señal". Al reconectar,
[`src/lib/sync.ts`](src/lib/sync.ts) lo pasa por `interpret` y lo guarda solo.
Lo que no se pueda leer queda marcado para que lo revises (no se pierde nada).

---

## Privacidad

- Solo se guarda lo estructurado y mínimo: tipo, concepto, monto, moneda, fecha.
- **Nada sensible. Sin datos bancarios, jamás.**
- El texto crudo del dump **no** se persiste en el servidor: solo el movimiento
  confirmado. (El crudo puede pasar transitoriamente por la función para
  interpretarlo, pero no se guarda aparte.)

---

## Dónde se conectan las capas que faltan (costuras, no features)

Marcadas con comentarios en el código. **No están construidas todavía** — son
puntos de enganche a propósito:

| Capa futura | Dónde engancha |
|---|---|
| **WhatsApp ingress** | un webhook escribiría vía `guardarMovimiento()` en [`src/lib/db.ts`](src/lib/db.ts); del lado server, usando la service-role key y fijando `user_id` por el número. Ver nota al pie de `db.ts` y de `schema.sql`. |
| **Voz (transcripción)** | el botón "Hablar" en [Anotar](src/screens/Anotar.tsx); alimentaría `interpret()` igual que el texto. |
| **Foto (OCR)** | el botón "Foto" en [Anotar](src/screens/Anotar.tsx); mismo destino: `interpret()`. |
| **Archivo / sellado** | leería `transactions` en lote; ver nota al pie de [`schema.sql`](supabase/schema.sql) y de `db.ts`. |
| **Recordar cobro** | la campana en cada fila de [Fiados](src/screens/Fiados.tsx) (hoy solo visual). |

---

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo (Vite) |
| `npm run build` | Typecheck + build de producción |
| `npm run preview` | Previsualiza el build |
| `npm run typecheck` | Solo el chequeo de tipos |
