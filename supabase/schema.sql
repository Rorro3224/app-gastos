create table if not exists public.records (
 owner uuid not null references auth.users(id) on delete cascade,
 id text not null,
 payload jsonb not null check (jsonb_typeof(payload)='object'),
 primary key(owner,id)
);
alter table public.records enable row level security;
revoke all on public.records from public, anon, authenticated;
grant select, insert, update on public.records to authenticated;
drop policy if exists personal on public.records;
create policy personal on public.records for all to authenticated
 using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
