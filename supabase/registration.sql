-- One global, rolling quota for the beta. Only the registration service may use it.
create table if not exists public.virum_registrations (
 attempted_at timestamptz not null default now()
);
alter table public.virum_registrations enable row level security;
revoke all on public.virum_registrations from public, anon, authenticated;
grant select, insert, delete on public.virum_registrations to service_role;
create or replace function public.virum_registration_slot() returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(74010421);
 delete from public.virum_registrations where attempted_at < now() - interval '1 day';
 if (select count(*) from public.virum_registrations) >= 100 or
    (select count(*) from public.virum_registrations where attempted_at > now() - interval '10 minutes') >= 15
 then return false; end if;
 insert into public.virum_registrations default values;
 return true;
end;
$$;
revoke all on function public.virum_registration_slot() from public, anon, authenticated;
grant execute on function public.virum_registration_slot() to service_role;
