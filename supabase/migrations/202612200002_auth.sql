alter table public.users add column auth_id uuid unique;
create function public.schoolar_worker_valid(secret text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from schoolar_private.sync
    where secret_hash=encode(sha256(convert_to(secret,'UTF8')),'hex'))
$$;
revoke all on function public.schoolar_worker_valid(text) from public,anon,authenticated;
grant execute on function public.schoolar_worker_valid(text) to service_role;
update schoolar_private.sync set revision=revision+1 where id;
