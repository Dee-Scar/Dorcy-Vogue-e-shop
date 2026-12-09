-- =====================================================================
-- Dorcy Vogue — performance, monitoring and security migration
-- Date: 2026-12-08
--
-- NOT YET APPLIED. Review, then run in Supabase → SQL Editor.
-- Nothing here deletes or rewrites existing rows. Each part is independent;
-- run them one at a time if you prefer.
--
-- BEFORE RUNNING PART C, run this and keep the output (it is your rollback
-- record of the current policies):
--
--   select tablename, policyname, cmd, roles, qual, with_check
--   from pg_policies
--   where schemaname = 'public'
--     and tablename in ('orders', 'order_items', 'cms_settings')
--   order by tablename, policyname;
-- =====================================================================


-- ---------------------------------------------------------------------
-- PART A — Indexes (safe, additive; speeds up the queries the site runs)
-- Tables are small today, so the gain is modest now and grows with orders.
-- ---------------------------------------------------------------------
create index if not exists products_status_created_idx on public.products (status, created_at desc);
create index if not exists products_name_idx           on public.products (name);          -- stock update by name
create index if not exists categories_status_idx       on public.categories (status);
create index if not exists orders_created_at_idx       on public.orders (created_at desc);
create index if not exists orders_user_id_idx          on public.orders (user_id);
create index if not exists orders_email_idx            on public.orders (email);
create index if not exists order_items_order_id_idx    on public.order_items (order_id);
-- archived_at exists in the live DB (admin "archive" feature)
do $$ begin
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='orders' and column_name='archived_at') then
    execute 'create index if not exists orders_archived_created_idx on public.orders (archived_at, created_at desc)';
  end if;
end $$;


-- ---------------------------------------------------------------------
-- PART B — Monitoring table (new; touches no existing table)
-- One row per day per metric. Written only by the server (service role)
-- through /api/metrics; RLS on with no policies = not readable/writable
-- with the public key.
-- ---------------------------------------------------------------------
create table if not exists public.site_metrics_daily (
  day    date   not null,
  metric text   not null,
  value  bigint not null default 0,
  primary key (day, metric)
);
alter table public.site_metrics_daily enable row level security;

create or replace function public.record_site_metrics(p_day date, p_metrics jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare k text; v bigint;
begin
  for k, v in select key, (value)::bigint from jsonb_each_text(p_metrics) loop
    if length(k) <= 120 and v between 0 and 100000000 then
      insert into public.site_metrics_daily (day, metric, value)
      values (p_day, k, v)
      on conflict (day, metric) do update set value = site_metrics_daily.value + excluded.value;
    end if;
  end loop;
end $$;

revoke all on function public.record_site_metrics(date, jsonb) from public, anon, authenticated;
grant execute on function public.record_site_metrics(date, jsonb) to service_role;


-- ---------------------------------------------------------------------
-- PART C — SECURITY: stop exposing customer orders to the public key
--
-- Verified 2026-12-08: with only the public anon key (visible in the site's
-- JavaScript) anyone can read all orders (names, emails, phones, addresses)
-- and all order items. The intended policies in supabase/schema.sql restrict
-- reads to the customer and the admin; the live DB has a looser policy.
--
-- REQUIRES the new code to be deployed FIRST (the Track Order page now uses
-- /api/track-order on the server instead of reading the table directly).
--
-- This drops every existing policy on orders / order_items and recreates the
-- complete intended set:
--   • anyone may INSERT (checkout as guest)
--   • customers may SELECT their own orders (by user id or email)
--   • the admin may SELECT / UPDATE / DELETE everything
-- ---------------------------------------------------------------------
do $$
declare pol record;
begin
  for pol in select policyname, tablename from pg_policies
             where schemaname = 'public' and tablename in ('orders', 'order_items') loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

alter table public.orders      enable row level security;
alter table public.order_items enable row level security;

create policy "orders_insert_anyone" on public.orders
  for insert to anon, authenticated with check (true);
create policy "orders_select_owner_or_admin" on public.orders
  for select to authenticated using (
    auth.uid() = user_id
    or lower(auth.jwt() ->> 'email') = lower(email)
    or auth.jwt() ->> 'email' = 'dorcyben001@gmail.com'
  );
create policy "orders_update_admin" on public.orders
  for update to authenticated
  using (auth.jwt() ->> 'email' = 'dorcyben001@gmail.com')
  with check (auth.jwt() ->> 'email' = 'dorcyben001@gmail.com');
create policy "orders_delete_admin" on public.orders
  for delete to authenticated using (auth.jwt() ->> 'email' = 'dorcyben001@gmail.com');

create policy "order_items_insert_anyone" on public.order_items
  for insert to anon, authenticated with check (true);
create policy "order_items_select_owner_or_admin" on public.order_items
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id and (
      o.user_id = auth.uid()
      or lower(auth.jwt() ->> 'email') = lower(o.email)
      or auth.jwt() ->> 'email' = 'dorcyben001@gmail.com'))
  );
create policy "order_items_update_admin" on public.order_items
  for update to authenticated
  using (auth.jwt() ->> 'email' = 'dorcyben001@gmail.com')
  with check (auth.jwt() ->> 'email' = 'dorcyben001@gmail.com');
create policy "order_items_delete_admin" on public.order_items
  for delete to authenticated using (auth.jwt() ->> 'email' = 'dorcyben001@gmail.com');


-- ---------------------------------------------------------------------
-- PART D — SECURITY: only the admin may change site settings
--
-- supabase-cms-fix.sql created "Allow anon update to CMS settings", which
-- lets anyone with the public key edit cms_settings (hero slides, contact
-- details, store_settings incl. delivery fees / payment details). This
-- replaces it with an admin-only update policy. Public read is unchanged.
-- ---------------------------------------------------------------------
drop policy if exists "Allow anon update to CMS settings" on public.cms_settings;
drop policy if exists "cms_settings_update_admin" on public.cms_settings;
create policy "cms_settings_update_admin" on public.cms_settings
  for update to authenticated
  using (auth.jwt() ->> 'email' = 'dorcyben001@gmail.com')
  with check (auth.jwt() ->> 'email' = 'dorcyben001@gmail.com');


-- ---------------------------------------------------------------------
-- ROLLBACK
--   Part A: drop index if exists <name>;   (any of the above)
--   Part B: drop function public.record_site_metrics(date, jsonb);
--           drop table public.site_metrics_daily;
--   Part C/D: drop the new policies and re-create the ones recorded by the
--           pg_policies query at the top of this file.
-- ---------------------------------------------------------------------
