-- Farha · gestion financière : transactions (revenus, charges fixes, charges variables, remboursements),
-- charges récurrentes avec échéances, réglages (devise de référence et taux de conversion).
-- À exécuter une fois dans l'éditeur SQL de Supabase (après les scripts précédents : is_admin() et orders doivent exister).
-- Le script peut être relancé sans risque (create … if not exists, create or replace, on conflict).
--
-- Principes :
--   · Toutes les tables sont réservées aux administrateurs (RLS + is_admin()).
--   · Chaque transaction garde son montant d'origine, sa devise et le taux appliqué (1 unité = fx_rate unités
--     de la devise de référence) ; amount_base est calculé par la base et n'est jamais saisi.
--   · Les revenus sont créés à partir des commandes (finance_sync_orders) et les échéances à partir des
--     charges récurrentes (finance_generate_recurring) ; une contrainte unique (source, source_ref)
--     empêche toute transaction en double.

-- ---------- Réglages (une seule ligne) ----------
create table if not exists public.finance_settings (
  id             smallint primary key default 1 check (id = 1),
  base_currency  text not null default 'TND' check (base_currency ~ '^[A-Z]{3}$'),
  -- valeur d'une unité de chaque devise dans la devise de référence, ex. {"USD": 3.1, "EUR": 3.35}
  rates          jsonb not null default '{}'::jsonb check (jsonb_typeof(rates) = 'object'),
  updated_at     timestamptz not null default now()
);
insert into public.finance_settings (id) values (1) on conflict (id) do nothing;

-- ---------- Charges récurrentes ----------
create table if not exists public.finance_recurring (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 120),
  amount      numeric(14,3) not null check (amount > 0 and amount < 100000000),
  currency    text not null default 'TND' check (currency ~ '^[A-Z]{3}$'),
  category    text not null default 'outils'
              check (category in ('marketing', 'hebergement', 'outils', 'publicite', 'autres')),
  frequency   text not null check (frequency in ('monthly', 'quarterly', 'yearly')),
  start_date  date not null,
  next_due    date not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint finance_recurring_due_after_start check (next_due >= start_date)
);

-- ---------- Transactions ----------
create table if not exists public.finance_transactions (
  id            uuid primary key default gen_random_uuid(),
  tx_date       date not null,
  description   text not null check (char_length(description) between 2 and 200),
  category      text not null check (category in ('vente', 'remboursement', 'marketing', 'hebergement', 'outils', 'publicite', 'autres')),
  -- revenue : vente (crédit) · refund : remboursement d'une commande (débit)
  -- fixed : échéance d'une charge récurrente (débit) · variable : dépense ponctuelle (débit)
  tx_type       text not null check (tx_type in ('revenue', 'refund', 'fixed', 'variable')),
  amount        numeric(14,3) not null check (amount > 0 and amount < 100000000),
  currency      text not null check (currency ~ '^[A-Z]{3}$'),
  base_currency text not null check (base_currency ~ '^[A-Z]{3}$'),
  fx_rate       numeric(18,8) check (fx_rate is null or fx_rate > 0),
  amount_base   numeric(16,3) generated always as (round(amount * fx_rate, 3)) stored,
  -- confirmed : comptée · pending : échéance à payer (pas encore comptée)
  status        text not null default 'confirmed' check (status in ('confirmed', 'pending')),
  source        text not null check (source in ('order', 'order_refund', 'recurring', 'manual')),
  source_ref    text check (source_ref is null or char_length(source_ref) <= 120),
  recurring_id  uuid references public.finance_recurring (id) on delete set null,
  comment       text check (comment is null or char_length(comment) <= 1000),
  receipt_path  text check (receipt_path is null or char_length(receipt_path) <= 300),
  created_by    uuid default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint finance_tx_type_category check (
    (tx_type = 'revenue'  and category = 'vente') or
    (tx_type = 'refund'   and category = 'remboursement') or
    (tx_type in ('fixed', 'variable') and category in ('marketing', 'hebergement', 'outils', 'publicite', 'autres'))
  ),
  constraint finance_tx_rate_needed check (status = 'pending' or fx_rate is not null),
  constraint finance_tx_source_ref check ((source = 'manual') = (source_ref is null))
);
create unique index if not exists finance_tx_source_unique on public.finance_transactions (source, source_ref) where source_ref is not null;
create index if not exists finance_tx_date_idx on public.finance_transactions (tx_date desc);

create or replace function public.finance_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists finance_recurring_touch on public.finance_recurring;
create trigger finance_recurring_touch before update on public.finance_recurring for each row execute function public.finance_touch();
drop trigger if exists finance_tx_touch on public.finance_transactions;
create trigger finance_tx_touch before update on public.finance_transactions for each row execute function public.finance_touch();
drop trigger if exists finance_settings_touch on public.finance_settings;
create trigger finance_settings_touch before update on public.finance_settings for each row execute function public.finance_touch();

-- ---------- Droits : administrateurs uniquement ----------
alter table public.finance_settings enable row level security;
alter table public.finance_recurring enable row level security;
alter table public.finance_transactions enable row level security;
revoke all on public.finance_settings, public.finance_recurring, public.finance_transactions from anon;
grant select, update on public.finance_settings to authenticated;
grant select, insert, update, delete on public.finance_recurring, public.finance_transactions to authenticated;

drop policy if exists finance_settings_admin on public.finance_settings;
create policy finance_settings_admin on public.finance_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists finance_recurring_admin on public.finance_recurring;
create policy finance_recurring_admin on public.finance_recurring for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- transactions : lecture et saisie des dépenses par les admins ; les revenus des commandes ne sont
-- créés et modifiés que par finance_sync_orders (pas d'insertion ou de modification manuelle de 'order*').
drop policy if exists finance_tx_admin_read on public.finance_transactions;
create policy finance_tx_admin_read on public.finance_transactions for select to authenticated using (public.is_admin());
drop policy if exists finance_tx_admin_insert on public.finance_transactions;
create policy finance_tx_admin_insert on public.finance_transactions for insert to authenticated
  with check (public.is_admin() and source in ('manual', 'recurring'));
drop policy if exists finance_tx_admin_update on public.finance_transactions;
create policy finance_tx_admin_update on public.finance_transactions for update to authenticated
  using (public.is_admin() and source in ('manual', 'recurring'))
  with check (public.is_admin() and source in ('manual', 'recurring'));
drop policy if exists finance_tx_admin_delete on public.finance_transactions;
create policy finance_tx_admin_delete on public.finance_transactions for delete to authenticated
  using (public.is_admin() and source in ('manual', 'recurring'));

-- Taux d'une devise vers la devise de référence (null si inconnu).
create or replace function public.finance_rate(p_currency text) returns numeric
language sql stable security definer set search_path = public as $$
  select case when p_currency = s.base_currency then 1::numeric
              else nullif(s.rates ->> p_currency, '')::numeric end
  from public.finance_settings s where s.id = 1
$$;
revoke all on function public.finance_rate(text) from public, anon;
grant execute on function public.finance_rate(text) to authenticated;

-- ---------- Revenus depuis les commandes ----------
-- Commande comptée : payée (ou payée puis remboursée), hors tests gratuits, hors commandes annulées, montant > 0.
--   · paid     → une transaction « vente » (crédit)
--   · refunded → la vente + un « remboursement » du même montant (débit) : le revenu net est déduit
-- Une transaction de commande qui ne remplit plus ces conditions (paiement annulé, commande annulée…) est retirée.
-- Le montant et la date suivent la commande ; le taux appliqué à la création est conservé.
create or replace function public.finance_sync_orders() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_base text; v_rate numeric; v_added int := 0; v_updated int := 0; v_removed int := 0; n int;
begin
  if not public.is_admin() then raise exception 'Accès refusé'; end if;
  select base_currency into v_base from finance_settings where id = 1;
  v_rate := finance_rate('TND');
  if v_rate is null then
    raise exception 'Taux de conversion TND → % manquant : renseignez-le dans les réglages financiers.', v_base;
  end if;

  create temporary table _fin_orders on commit drop as
    select o.id::text as ref, o.reference, o.customer_name, o.total_dt::numeric(14,3) as amount,
           coalesce(o.paid_at, o.created_at)::date as d, o.payment_status
    from orders o
    where o.payment_status in ('paid', 'refunded') and o.kind <> 'test'
      and o.processing_status <> 'cancelled' and coalesce(o.total_dt, 0) > 0;

  -- ventes
  insert into finance_transactions (tx_date, description, category, tx_type, amount, currency, base_currency, fx_rate, status, source, source_ref)
  select f.d, left('Commande ' || f.reference || ' · ' || coalesce(f.customer_name, ''), 200), 'vente', 'revenue', f.amount, 'TND', v_base, v_rate, 'confirmed', 'order', f.ref
  from _fin_orders f
  on conflict (source, source_ref) where source_ref is not null do nothing;
  get diagnostics n = row_count; v_added := v_added + n;

  -- remboursements
  insert into finance_transactions (tx_date, description, category, tx_type, amount, currency, base_currency, fx_rate, status, source, source_ref)
  select f.d, left('Remboursement ' || f.reference || ' · ' || coalesce(f.customer_name, ''), 200), 'remboursement', 'refund', f.amount, 'TND', v_base, v_rate, 'confirmed', 'order_refund', f.ref
  from _fin_orders f where f.payment_status = 'refunded'
  on conflict (source, source_ref) where source_ref is not null do nothing;
  get diagnostics n = row_count; v_added := v_added + n;

  -- montant ou date modifiés dans la commande
  update finance_transactions t set amount = f.amount, tx_date = f.d
  from _fin_orders f
  where t.source in ('order', 'order_refund') and t.source_ref = f.ref and (t.amount <> f.amount or t.tx_date <> f.d);
  get diagnostics n = row_count; v_updated := n;

  -- commandes qui ne comptent plus (ou plus remboursées)
  delete from finance_transactions t
  where (t.source = 'order' and not exists (select 1 from _fin_orders f where f.ref = t.source_ref))
     or (t.source = 'order_refund' and not exists (select 1 from _fin_orders f where f.ref = t.source_ref and f.payment_status = 'refunded'));
  get diagnostics n = row_count; v_removed := n;

  return jsonb_build_object('added', v_added, 'updated', v_updated, 'removed', v_removed);
end $$;
revoke all on function public.finance_sync_orders() from public, anon;
grant execute on function public.finance_sync_orders() to authenticated;

-- ---------- Échéances des charges récurrentes ----------
-- Crée une échéance « à payer » pour chaque date due jusqu'à aujourd'hui, puis avance la prochaine échéance.
-- source_ref = <id de la charge>:<date> : une même échéance n'est jamais créée deux fois.
create or replace function public.finance_generate_recurring() returns integer
language plpgsql security definer set search_path = public as $$
declare
  r record; d date; step interval; v_base text; n int := 0; c int; guard int;
begin
  if not public.is_admin() then raise exception 'Accès refusé'; end if;
  select base_currency into v_base from finance_settings where id = 1;
  for r in select * from finance_recurring where is_active and next_due <= current_date for update loop
    step := case r.frequency when 'monthly' then interval '1 month' when 'quarterly' then interval '3 months' else interval '1 year' end;
    d := r.next_due; guard := 0;
    while d <= current_date and guard < 400 loop
      insert into finance_transactions (tx_date, description, category, tx_type, amount, currency, base_currency, fx_rate, status, source, source_ref, recurring_id)
      values (d, r.name, r.category, 'fixed', r.amount, r.currency, v_base, finance_rate(r.currency), 'pending', 'recurring', r.id::text || ':' || d::text, r.id)
      on conflict (source, source_ref) where source_ref is not null do nothing;
      get diagnostics c = row_count; n := n + c;
      -- échéance suivante calculée depuis la première date due (pas de décalage : un 31 reste un 31 quand le mois le permet)
      guard := guard + 1;
      d := (r.next_due + step * guard)::date;
    end loop;
    update finance_recurring set next_due = d where id = r.id;
  end loop;
  return n;
end $$;
revoke all on function public.finance_generate_recurring() from public, anon;
grant execute on function public.finance_generate_recurring() to authenticated;

-- ---------- Première charge récurrente demandée ----------
insert into public.finance_recurring (name, amount, currency, category, frequency, start_date, next_due)
select 'Abonnement Claude', 20, 'USD', 'outils', 'monthly', date_trunc('month', current_date)::date, date_trunc('month', current_date)::date
where not exists (select 1 from public.finance_recurring where name = 'Abonnement Claude');

-- ---------- Justificatifs (bucket privé, administrateurs uniquement) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('finance-receipts', 'finance-receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists finance_receipts_admin_read on storage.objects;
create policy finance_receipts_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'finance-receipts' and public.is_admin());
drop policy if exists finance_receipts_admin_insert on storage.objects;
create policy finance_receipts_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'finance-receipts' and public.is_admin());
drop policy if exists finance_receipts_admin_update on storage.objects;
create policy finance_receipts_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'finance-receipts' and public.is_admin());
drop policy if exists finance_receipts_admin_delete on storage.objects;
create policy finance_receipts_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'finance-receipts' and public.is_admin());
