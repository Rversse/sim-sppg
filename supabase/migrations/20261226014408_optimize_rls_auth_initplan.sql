-- Evaluate auth.uid() once per statement in RLS policies.
-- Predicates and role boundaries are otherwise unchanged.
drop policy if exists "kitchens koperasi select" on public.kitchens;
create policy "kitchens koperasi select"
  on public.kitchens for select to authenticated
  using (
    is_active
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'koperasi'
    )
  );

drop policy if exists "suppliers koperasi select" on public.suppliers;
create policy "suppliers koperasi select"
  on public.suppliers for select to authenticated
  using (
    lower(btrim(name)) = 'koperasi arutala'
    and is_active
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'koperasi'
    )
  );

drop policy if exists "income_suppliers select" on public.income_suppliers;
create policy "income_suppliers select"
  on public.income_suppliers for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'operator', 'viewer')
    )
  );

drop policy if exists "kitchen_vehicles admin operator insert" on public.kitchen_vehicles;
create policy "kitchen_vehicles admin operator insert"
  on public.kitchen_vehicles for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'operator')
    )
  );

drop policy if exists "kitchen_vehicles admin operator update" on public.kitchen_vehicles;
create policy "kitchen_vehicles admin operator update"
  on public.kitchen_vehicles for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'operator')
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'operator')
    )
  );

drop policy if exists "kitchen_vehicles admin operator delete" on public.kitchen_vehicles;
create policy "kitchen_vehicles admin operator delete"
  on public.kitchen_vehicles for delete to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'operator')
    )
  );
