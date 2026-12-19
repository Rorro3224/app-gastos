-- Account contacts are identifiers only. They are never proof of ownership.
create table public.virum_recovery (
 owner uuid primary key references auth.users(id) on delete cascade,
 email text,
 phone text,
 backup_hash text unique,
 check (email is not null or phone is not null),
 check (backup_hash is null or backup_hash ~ '^[0-9a-f]{64}$')
);
alter table public.virum_recovery enable row level security;
revoke all on public.virum_recovery from public, anon, authenticated;
grant select, insert, update on public.virum_recovery to service_role;

-- Compare and consume in one statement, even if two devices submit simultaneously.
create function public.virum_claim_backup(digest_hex text, identifier text)
returns uuid language sql security invoker set search_path = '' as $$
 update public.virum_recovery set backup_hash=null
 where backup_hash=digest_hex and (email=identifier or phone=identifier)
 returning owner
$$;
revoke all on function public.virum_claim_backup(text,text) from public, anon, authenticated;
grant execute on function public.virum_claim_backup(text,text) to service_role;
