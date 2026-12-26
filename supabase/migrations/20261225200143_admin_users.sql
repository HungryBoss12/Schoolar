-- Admin user lists, audit-logged profile actions, and tester import logging.

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles (id),
  target_user_id uuid references public.profiles (id),
  action text not null check (
    action in ('view_profile', 'ban_user', 'unban_user', 'edit_profile', 'import_testers')
  ),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index admin_audit_logs_admin_id_idx on public.admin_audit_logs (admin_id);
create index admin_audit_logs_target_user_id_idx on public.admin_audit_logs (target_user_id);
create index admin_audit_logs_created_at_idx on public.admin_audit_logs (created_at desc);

alter table public.admin_audit_logs enable row level security;

revoke all on table public.admin_audit_logs from public, anon, authenticated;
grant select on table public.admin_audit_logs to authenticated;
grant select, insert, update, delete on table public.admin_audit_logs to service_role;

create policy admin_audit_logs_select_admin
  on public.admin_audit_logs for select to authenticated
  using ((select schoolar_private.is_admin()));

create or replace function schoolar_private.write_audit_log(
  p_admin_id uuid,
  p_target_user_id uuid,
  p_action text,
  p_metadata jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_audit_logs (admin_id, target_user_id, action, metadata)
  values (p_admin_id, p_target_user_id, p_action, coalesce(p_metadata, '{}'::jsonb));
end
$$;

create or replace function public.admin_list_users()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform schoolar_private.require_admin();
  return coalesce(
    (
      select jsonb_agg(row_payload order by created_at desc)
      from (
        select
          p.created_at,
          jsonb_build_object(
            'id', p.id,
            'email', u.email,
            'full_name', p.full_name,
            'role', p.role,
            'tutor_status', p.tutor_status,
            'is_banned', p.is_banned,
            'created_at', p.created_at
          ) as row_payload
        from public.profiles p
        join auth.users u on u.id = p.id
      ) listed
    ),
    '[]'::jsonb
  );
end
$$;

create or replace function public.admin_view_profile(p_target_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_admin();
  target public.profiles;
  email text;
  booking_count integer := 0;
  attempt_count integer := 0;
begin
  select * into target from public.profiles where id = p_target_user_id;
  if target.id is null then
    raise exception 'user was not found';
  end if;
  select u.email into email from auth.users u where u.id = target.id;

  if target.role in ('user', 'tutor') then
    select count(*) into booking_count
    from public.bookings b
    where b.student_id = target.id or b.tutor_id = target.id;
  elsif target.role = 'tester' then
    select count(*) into attempt_count
    from public.test_attempts a
    where a.tester_id = target.id;
  end if;

  perform schoolar_private.write_audit_log(
    uid,
    target.id,
    'view_profile',
    jsonb_build_object('role', target.role)
  );

  return jsonb_build_object(
    'id', target.id,
    'email', email,
    'role', target.role,
    'tutor_status', target.tutor_status,
    'is_banned', target.is_banned,
    'full_name', target.full_name,
    'avatar_url', target.avatar_url,
    'bio', target.bio,
    'contact_details', target.contact_details,
    'subjects', target.subjects,
    'onboarding_completed', target.onboarding_completed,
    'booking_count', booking_count,
    'attempt_count', attempt_count
  );
end
$$;

create or replace function public.admin_set_user_ban(
  p_target_user_id uuid,
  p_is_banned boolean,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_admin();
  target public.profiles;
begin
  if p_target_user_id = uid then
    raise exception 'admins cannot ban themselves';
  end if;
  select * into target from public.profiles where id = p_target_user_id for update;
  if target.id is null then
    raise exception 'user was not found';
  end if;
  update public.profiles
  set is_banned = p_is_banned
  where id = target.id
  returning * into target;

  perform schoolar_private.write_audit_log(
    uid,
    target.id,
    case when p_is_banned then 'ban_user' else 'unban_user' end,
    jsonb_build_object('reason', nullif(btrim(coalesce(p_reason, '')), ''))
  );

  return jsonb_build_object('id', target.id, 'is_banned', target.is_banned);
end
$$;

create or replace function public.admin_update_user_profile(
  p_target_user_id uuid,
  p_patch jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_admin();
  target public.profiles;
  changed text[] := '{}';
  tutor_patch jsonb;
begin
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'profile patch is required';
  end if;
  if p_patch ? 'role' or p_patch ? 'is_banned' or p_patch ? 'tutor_status' or p_patch ? 'published' then
    raise exception 'protected profile fields cannot be changed';
  end if;

  select * into target from public.profiles where id = p_target_user_id for update;
  if target.id is null then
    raise exception 'user was not found';
  end if;

  if p_patch ? 'full_name' then
    update public.profiles set full_name = nullif(btrim(p_patch ->> 'full_name'), '') where id = target.id;
    changed := array_append(changed, 'full_name');
  end if;
  if p_patch ? 'bio' then
    update public.profiles set bio = nullif(btrim(p_patch ->> 'bio'), '') where id = target.id;
    changed := array_append(changed, 'bio');
  end if;
  if p_patch ? 'avatar_url' then
    update public.profiles set avatar_url = nullif(btrim(p_patch ->> 'avatar_url'), '') where id = target.id;
    changed := array_append(changed, 'avatar_url');
  end if;
  if p_patch ? 'contact_details' then
    if jsonb_typeof(p_patch -> 'contact_details') <> 'object' then
      raise exception 'contact_details must be an object';
    end if;
    update public.profiles set contact_details = p_patch -> 'contact_details' where id = target.id;
    changed := array_append(changed, 'contact_details');
  end if;
  if p_patch ? 'subjects' then
    if jsonb_typeof(p_patch -> 'subjects') <> 'array' then
      raise exception 'subjects must be an array';
    end if;
    update public.profiles
    set subjects = array(select jsonb_array_elements_text(p_patch -> 'subjects'))
    where id = target.id;
    changed := array_append(changed, 'subjects');
  end if;

  tutor_patch := p_patch -> 'tutor_profile';
  if tutor_patch is not null then
    if target.role <> 'tutor' then
      raise exception 'tutor profile fields apply only to tutors';
    end if;
    if jsonb_typeof(tutor_patch) <> 'object' then
      raise exception 'tutor_profile must be an object';
    end if;
    if tutor_patch ? 'published' then
      raise exception 'protected profile fields cannot be changed';
    end if;
    insert into public.tutor_profiles (user_id)
    values (target.id)
    on conflict (user_id) do nothing;
    if tutor_patch ? 'teaching_subjects' then
      update public.tutor_profiles
      set teaching_subjects = array(select jsonb_array_elements_text(tutor_patch -> 'teaching_subjects'))
      where user_id = target.id;
      changed := array_append(changed, 'teaching_subjects');
    end if;
    if tutor_patch ? 'hourly_rate' then
      update public.tutor_profiles
      set hourly_rate = nullif(tutor_patch ->> 'hourly_rate', '')::numeric
      where user_id = target.id;
      changed := array_append(changed, 'hourly_rate');
    end if;
    if tutor_patch ? 'availability' then
      update public.tutor_profiles
      set availability = coalesce(tutor_patch -> 'availability', '{}'::jsonb)
      where user_id = target.id;
      changed := array_append(changed, 'availability');
    end if;
    if tutor_patch ? 'misc_details' then
      update public.tutor_profiles
      set misc_details = coalesce(tutor_patch -> 'misc_details', '{}'::jsonb)
      where user_id = target.id;
      changed := array_append(changed, 'misc_details');
    end if;
  end if;

  perform schoolar_private.write_audit_log(
    uid,
    target.id,
    'edit_profile',
    jsonb_build_object('fields', to_jsonb(changed))
  );

  select * into target from public.profiles where id = p_target_user_id;
  return jsonb_build_object(
    'id', target.id,
    'full_name', target.full_name,
    'bio', target.bio,
    'subjects', target.subjects,
    'contact_details', target.contact_details,
    'avatar_url', target.avatar_url
  );
end
$$;

create or replace function public.admin_record_tester_import(
  p_created_count integer,
  p_skipped_count integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_admin();
begin
  perform schoolar_private.write_audit_log(
    uid,
    null,
    'import_testers',
    jsonb_build_object(
      'created_count', coalesce(p_created_count, 0),
      'skipped_count', coalesce(p_skipped_count, 0)
    )
  );
end
$$;

revoke all on function schoolar_private.write_audit_log(uuid, uuid, text, jsonb) from public, anon, authenticated;

revoke all on function public.admin_list_users() from public, anon;
revoke all on function public.admin_view_profile(uuid) from public, anon;
revoke all on function public.admin_set_user_ban(uuid, boolean, text) from public, anon;
revoke all on function public.admin_update_user_profile(uuid, jsonb) from public, anon;
revoke all on function public.admin_record_tester_import(integer, integer) from public, anon;

grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_view_profile(uuid) to authenticated;
grant execute on function public.admin_set_user_ban(uuid, boolean, text) to authenticated;
grant execute on function public.admin_update_user_profile(uuid, jsonb) to authenticated;
grant execute on function public.admin_record_tester_import(integer, integer) to authenticated;
