-- =====================================================================
-- ROLLBACK for Part C + D of migrations/20261208_performance_and_security.sql
--
-- Restores the orders / order_items / cms_settings access rules exactly as
-- they were on 2026-12-09, before the security migration was run (recorded
-- from pg_policies). Only run this if the new rules break something.
--
-- WARNING: the old rules let anyone with the public key read and change
-- every order. Re-applying them re-opens that hole.
-- =====================================================================

-- Remove the new rules
drop policy if exists "orders_insert_anyone"              on public.orders;
drop policy if exists "orders_select_owner_or_admin"      on public.orders;
drop policy if exists "orders_update_admin"               on public.orders;
drop policy if exists "orders_delete_admin"               on public.orders;
drop policy if exists "order_items_insert_anyone"         on public.order_items;
drop policy if exists "order_items_select_owner_or_admin" on public.order_items;
drop policy if exists "order_items_update_admin"          on public.order_items;
drop policy if exists "order_items_delete_admin"          on public.order_items;
drop policy if exists "cms_settings_update_admin"         on public.cms_settings;

-- orders (as before)
create policy "Allow admin delete on orders" on public.orders
  for delete to public using ((auth.jwt() ->> 'email') = 'dorcyben001@gmail.com');
create policy "Allow admin update on orders" on public.orders
  for update to public using ((auth.jwt() ->> 'email') = 'dorcyben001@gmail.com');
create policy "Allow public insert on orders" on public.orders
  for insert to public with check (true);
create policy "Allow public read on orders" on public.orders
  for select to public using (true);
create policy "Allow public update on orders" on public.orders
  for update to public using (true);

-- order_items (as before)
create policy "Allow public insert on order_items" on public.order_items
  for insert to public with check (true);
create policy "Allow public read on order_items" on public.order_items
  for select to public using (true);

-- cms_settings: only this one was removed by Part D
-- (the other three cms_settings rules are untouched by the migration)
create policy "Allow anon update to CMS settings" on public.cms_settings
  for update to anon, authenticated using (true) with check (true);
