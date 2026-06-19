-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ Bitácora — esquema de base de datos (Supabase / Postgres)                  ║
-- ║                                                                            ║
-- ║ Corré este archivo entero en: Supabase → SQL Editor → New query → Run.     ║
-- ║ Es idempotente: se puede correr varias veces sin romper nada.              ║
-- ║                                                                            ║
-- ║ Solo se guarda lo estructurado y mínimo. Nada sensible (sin datos          ║
-- ║ bancarios, jamás). El texto crudo del dump NO se persiste aquí.            ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ── Tabla: transactions (movimientos de caja) ───────────────────────────────
create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  tipo        text not null check (tipo in ('entrada', 'salida')),
  concepto    text not null,
  monto       numeric(12, 2) not null check (monto >= 0),
  moneda      text not null default 'GTQ',
  created_at  timestamptz not null default now()
);

-- Índice para "movimientos de hoy / de la semana" (por usuario y fecha).
create index if not exists transactions_user_created_idx
  on public.transactions (user_id, created_at desc);

-- ── Tabla: debts (fiados) ────────────────────────────────────────────────────
create table if not exists public.debts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  nombre      text not null,
  monto       numeric(12, 2) not null check (monto >= 0),
  estado      text not null default 'pendiente' check (estado in ('pendiente', 'pagado')),
  created_at  timestamptz not null default now()
);

create index if not exists debts_user_estado_idx
  on public.debts (user_id, estado);

-- ── Row Level Security ───────────────────────────────────────────────────────
-- Cada quien lee y escribe SOLO sus propias filas. Sin esto, la clave anon
-- pública del front-end podría ver datos de otros: la RLS es la que protege.

alter table public.transactions enable row level security;
alter table public.debts        enable row level security;

-- transactions ----------------------------------------------------------------
drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions for select
  using (auth.uid() = user_id);

drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own"
  on public.transactions for insert
  with check (auth.uid() = user_id);

drop policy if exists "transactions_update_own" on public.transactions;
create policy "transactions_update_own"
  on public.transactions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "transactions_delete_own" on public.transactions;
create policy "transactions_delete_own"
  on public.transactions for delete
  using (auth.uid() = user_id);

-- debts -----------------------------------------------------------------------
drop policy if exists "debts_select_own" on public.debts;
create policy "debts_select_own"
  on public.debts for select
  using (auth.uid() = user_id);

drop policy if exists "debts_insert_own" on public.debts;
create policy "debts_insert_own"
  on public.debts for insert
  with check (auth.uid() = user_id);

drop policy if exists "debts_update_own" on public.debts;
create policy "debts_update_own"
  on public.debts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "debts_delete_own" on public.debts;
create policy "debts_delete_own"
  on public.debts for delete
  using (auth.uid() = user_id);

-- ── Costuras para más adelante (no construir ahora) ──────────────────────────
-- • WhatsApp ingress: un webhook (Edge Function) insertaría en transactions
--   usando la service-role key, fijando user_id según el número que escribe.
-- • Capa de archivo/sellado: una tabla append-only o un hash encadenado podría
--   "sellar" periodos; leería transactions en lote. No existe todavía.
