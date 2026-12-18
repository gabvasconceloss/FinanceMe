-- ============================================================================
-- Caixa (FinanceMe) — esquema inicial
-- Tabelas: people, accounts, series, entries
-- Toda tabela: user_id (dono), created_at, updated_at, RLS por user_id = auth.uid()
-- ============================================================================

-- ---------- função utilitária: updated_at automático ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------- people: quem me deve / me paga ----------
create table if not exists public.people (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 80),
  color       text not null default '#0f9d74' check (color ~ '^#[0-9a-fA-F]{6}$'),
  phone       text,
  archived    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists people_user_name_uq on public.people (user_id, lower(name));

-- ---------- accounts: contas a pagar recorrentes (cartões, empréstimo…) ----------
create table if not exists public.accounts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 80),
  kind        text not null default 'outro' check (kind in ('cartao', 'emprestimo', 'outro')),
  due_day     smallint check (due_day between 1 and 31),
  color       text not null default '#5b5fd6' check (color ~ '^#[0-9a-fA-F]{6}$'),
  archived    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists accounts_user_name_uq on public.accounts (user_id, lower(name));

-- ---------- series: agrupa parcelamentos e lançamentos recorrentes ----------
create table if not exists public.series (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind                text not null check (kind in ('parcelamento', 'recorrente')),
  type                text not null check (type in ('receita', 'despesa')),
  description         text not null,
  person_id           uuid references public.people (id) on delete set null,
  account_id          uuid references public.accounts (id) on delete set null,
  amount              numeric(12, 2),
  total_installments  smallint check (total_installments is null or total_installments >= 2),
  start_month         date not null check (extract(day from start_month) = 1),
  end_month           date check (end_month is null or extract(day from end_month) = 1),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (end_month is null or end_month >= start_month)
);

-- ---------- entries: uma linha por lançamento ----------
create table if not exists public.entries (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type               text not null check (type in ('receita', 'despesa')),
  month              date not null check (extract(day from month) = 1),
  description        text not null default '',
  person_id          uuid references public.people (id) on delete set null,
  account_id         uuid references public.accounts (id) on delete set null,
  amount             numeric(12, 2),
  status             text not null default 'pendente' check (status in ('pendente', 'parcial', 'concluido')),
  settled_amount     numeric(12, 2) not null default 0,
  settled_at         date,
  due_date           date,
  series_id          uuid references public.series (id) on delete set null,
  installment_no     smallint check (installment_no is null or installment_no >= 1),
  installment_total  smallint check (installment_total is null or installment_total >= 1),
  notes              text,
  sort_order         integer not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists entries_user_month_idx on public.entries (user_id, month);
create index if not exists entries_person_idx on public.entries (person_id) where person_id is not null;
create index if not exists entries_account_idx on public.entries (account_id) where account_id is not null;
create index if not exists entries_series_idx on public.entries (series_id) where series_id is not null;
create index if not exists series_person_idx on public.series (person_id) where person_id is not null;
create index if not exists series_account_idx on public.series (account_id) where account_id is not null;

-- ---------- regra de status (garante coerência mesmo se o front errar) ----------
-- concluído ⇒ settled_amount = amount (se houver valor) e settled_at preenchido
-- pendente  ⇒ settled_amount = 0 e settled_at nulo
create or replace function public.entries_normalize_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'concluido' then
    if new.amount is not null then
      new.settled_amount := new.amount;
    end if;
    new.settled_at := coalesce(new.settled_at, current_date);
  elsif new.status = 'pendente' then
    new.settled_amount := 0;
    new.settled_at := null;
  end if;
  return new;
end;
$$;

-- ---------- triggers ----------
drop trigger if exists people_updated_at on public.people;
create trigger people_updated_at before update on public.people
  for each row execute function public.set_updated_at();

drop trigger if exists accounts_updated_at on public.accounts;
create trigger accounts_updated_at before update on public.accounts
  for each row execute function public.set_updated_at();

drop trigger if exists series_updated_at on public.series;
create trigger series_updated_at before update on public.series
  for each row execute function public.set_updated_at();

drop trigger if exists entries_updated_at on public.entries;
create trigger entries_updated_at before update on public.entries
  for each row execute function public.set_updated_at();

drop trigger if exists entries_status on public.entries;
create trigger entries_status before insert or update on public.entries
  for each row execute function public.entries_normalize_status();

-- ---------- Row Level Security ----------
alter table public.people   enable row level security;
alter table public.accounts enable row level security;
alter table public.series   enable row level security;
alter table public.entries  enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['people', 'accounts', 'series', 'entries'] loop
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_update_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I', t);

    execute format(
      'create policy "%1$s_select_own" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s_insert_own" on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s_update_own" on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s_delete_own" on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;

-- ---------- GRANTs explícitos para o Data API ----------
-- Projetos Supabase novos não expõem tabelas automaticamente: só o papel
-- "authenticated" recebe acesso. O papel "anon" não recebe nada.
revoke all on table public.people, public.accounts, public.series, public.entries from anon;
grant select, insert, update, delete on table public.people   to authenticated;
grant select, insert, update, delete on table public.accounts to authenticated;
grant select, insert, update, delete on table public.series   to authenticated;
grant select, insert, update, delete on table public.entries  to authenticated;
-- (não há sequences: todas as chaves são uuid)
