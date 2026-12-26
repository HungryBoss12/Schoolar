-- Split the flat admin role into master_admin, padmin, and tadmin.

alter table public.profiles drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('user', 'tester', 'tutor', 'admin', 'master_admin', 'padmin', 'tadmin'));

do $$
declare
  admin_count integer;
begin
  select count(*) into admin_count from public.profiles where role = 'admin';
  if admin_count = 1 then
    update public.profiles
    set role = 'master_admin', tutor_status = null
    where role = 'admin';
  else
    update public.profiles
    set role = 'padmin', tutor_status = null
    where role = 'admin';
  end if;
end
$$;

alter table public.profiles drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('user', 'tester', 'tutor', 'master_admin', 'padmin', 'tadmin'));

create unique index if not exists profiles_single_master_admin_idx
  on public.profiles (role)
  where role = 'master_admin';

create or replace function schoolar_private.staff_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_banned = false
    and p.role in ('master_admin', 'padmin', 'tadmin')
$$;

create or replace function schoolar_private.is_master_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select schoolar_private.staff_role() = 'master_admin'
$$;

create or replace function schoolar_private.is_padmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select schoolar_private.staff_role() = 'padmin'
$$;

create or replace function schoolar_private.is_tadmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select schoolar_private.staff_role() = 'tadmin'
$$;

create or replace function schoolar_private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select schoolar_private.staff_role() is not null
$$;

create or replace function schoolar_private.can_manage_tutoring()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select schoolar_private.staff_role() in ('master_admin', 'padmin')
$$;

create or replace function schoolar_private.can_manage_testing()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select schoolar_private.staff_role() in ('master_admin', 'tadmin')
$$;

create or replace function schoolar_private.can_manage_target(p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (schoolar_private.is_master_admin() and p_role in ('user', 'tutor', 'tester'))
    or (schoolar_private.is_padmin() and p_role in ('user', 'tutor'))
    or (schoolar_private.is_tadmin() and p_role = 'tester')
$$;

create or replace function schoolar_private.require_master_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
begin
  if not schoolar_private.is_master_admin() then
    raise exception 'only the master admin can manage admins';
  end if;
  return uid;
end
$$;

create or replace function schoolar_private.require_tutoring_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
begin
  if not schoolar_private.can_manage_tutoring() then
    raise exception 'only tutoring admins can manage tutoring';
  end if;
  return uid;
end
$$;

create or replace function schoolar_private.require_testing_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
begin
  if not schoolar_private.can_manage_testing() then
    raise exception 'only testing admins can manage tests';
  end if;
  return uid;
end
$$;

create or replace function schoolar_private.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return schoolar_private.require_testing_admin();
end
$$;

grant execute on function schoolar_private.staff_role() to authenticated;
grant execute on function schoolar_private.is_master_admin() to authenticated;
grant execute on function schoolar_private.is_padmin() to authenticated;
grant execute on function schoolar_private.is_tadmin() to authenticated;
grant execute on function schoolar_private.can_manage_tutoring() to authenticated;
grant execute on function schoolar_private.can_manage_testing() to authenticated;
grant execute on function schoolar_private.can_manage_target(text) to authenticated;

revoke all on function schoolar_private.require_master_admin() from public, anon, authenticated;
revoke all on function schoolar_private.require_tutoring_admin() from public, anon, authenticated;
revoke all on function schoolar_private.require_testing_admin() from public, anon, authenticated;

create or replace function schoolar_private.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if new.id is distinct from old.id then
    raise exception 'protected profile fields cannot be changed';
  end if;
  if old.id = (select auth.uid())
     and old.role = 'master_admin'
     and (new.role is distinct from old.role or new.is_banned is distinct from old.is_banned) then
    raise exception 'the master admin cannot ban or demote themselves';
  end if;
  if new.role is distinct from old.role and not schoolar_private.is_master_admin() then
    raise exception 'only the master admin can change roles';
  end if;
  if schoolar_private.is_admin() then
    return new;
  end if;
  if new.is_banned is distinct from old.is_banned then
    raise exception 'protected profile fields cannot be changed';
  end if;
  if new.tutor_status is distinct from old.tutor_status
     and new.tutor_status is distinct from 'unconfirmed' then
    raise exception 'tutors cannot confirm themselves';
  end if;
  if old.role <> 'tutor' and new.tutor_status is not null then
    raise exception 'only tutors have tutor_status';
  end if;
  return new;
end
$$;

create or replace function schoolar_private.protect_tutor_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or schoolar_private.can_manage_tutoring() then
    return new;
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'tutor profile owner cannot change';
  end if;
  if new.published is true and old.published is not true then
    raise exception 'tutors cannot publish themselves';
  end if;
  return new;
end
$$;

create or replace function schoolar_private.protect_certificate_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or schoolar_private.can_manage_tutoring() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.review_note := null;
    return new;
  end if;
  if new.status is distinct from old.status
     or new.review_note is distinct from old.review_note
     or new.tutor_id is distinct from old.tutor_id then
    raise exception 'tutors cannot review certificates';
  end if;
  return new;
end
$$;

create or replace function schoolar_private.enforce_review_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cooldown_hours integer;
  last_submitted timestamptz;
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if schoolar_private.can_manage_tutoring() then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    raise exception 'tutors cannot review submissions';
  end if;
  new.status := 'pending';
  new.admin_reason := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  if new.tutor_id is distinct from (select auth.uid()) then
    raise exception 'submission tutor mismatch';
  end if;
  if new.submission_type = 'reapply' then
    select coalesce((s.value #>> '{}')::integer, 24)
      into cooldown_hours
    from public.app_settings s
    where s.key = 'tutor_reapply_cooldown_hours';
    select t.last_submitted_at
      into last_submitted
    from public.tutor_profiles t
    where t.user_id = new.tutor_id;
    if last_submitted is not null
       and last_submitted > now() - make_interval(hours => cooldown_hours) then
      raise exception 'tutor reapply cooldown active';
    end if;
  end if;
  update public.tutor_profiles
     set last_submitted_at = now()
   where user_id = new.tutor_id;
  return new;
end
$$;

create or replace function schoolar_private.review_certificate_file()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.bucket_id = 'tutor-certificates'
     and (select auth.uid()) is not null
     and not schoolar_private.can_manage_tutoring() then
    update public.tutor_certificates
       set status = 'pending',
           review_note = null
     where tutor_id = (select auth.uid())
       and file_url = new.name
       and status = 'approved';
  end if;
  return new;
end
$$;

drop policy if exists profiles_select_admin on public.profiles;
create policy profiles_select_admin
  on public.profiles for select to authenticated
  using (
    (select schoolar_private.is_master_admin())
    or ((select schoolar_private.can_manage_tutoring()) and role in ('user', 'tutor'))
    or ((select schoolar_private.can_manage_testing()) and role = 'tester')
  );

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin
  on public.profiles for update to authenticated
  using (
    (select schoolar_private.is_master_admin())
    or ((select schoolar_private.can_manage_tutoring()) and role in ('user', 'tutor'))
    or ((select schoolar_private.can_manage_testing()) and role = 'tester')
  )
  with check (
    (select schoolar_private.is_master_admin())
    or ((select schoolar_private.can_manage_tutoring()) and role in ('user', 'tutor'))
    or ((select schoolar_private.can_manage_testing()) and role = 'tester')
  );

drop policy if exists tutor_profiles_select_admin on public.tutor_profiles;
create policy tutor_profiles_select_admin
  on public.tutor_profiles for select to authenticated
  using ((select schoolar_private.can_manage_tutoring()));

drop policy if exists tutor_profiles_update_admin on public.tutor_profiles;
create policy tutor_profiles_update_admin
  on public.tutor_profiles for update to authenticated
  using ((select schoolar_private.can_manage_tutoring()))
  with check ((select schoolar_private.can_manage_tutoring()));

drop policy if exists tutor_certificates_select_admin on public.tutor_certificates;
create policy tutor_certificates_select_admin
  on public.tutor_certificates for select to authenticated
  using ((select schoolar_private.can_manage_tutoring()));

drop policy if exists tutor_certificates_admin_write on public.tutor_certificates;
create policy tutor_certificates_admin_write
  on public.tutor_certificates for update to authenticated
  using ((select schoolar_private.can_manage_tutoring()))
  with check ((select schoolar_private.can_manage_tutoring()));

drop policy if exists tutor_review_select_admin on public.tutor_review_submissions;
create policy tutor_review_select_admin
  on public.tutor_review_submissions for select to authenticated
  using ((select schoolar_private.can_manage_tutoring()));

drop policy if exists tutor_review_update_admin on public.tutor_review_submissions;
create policy tutor_review_update_admin
  on public.tutor_review_submissions for update to authenticated
  using ((select schoolar_private.can_manage_tutoring()))
  with check ((select schoolar_private.can_manage_tutoring()));

drop policy if exists app_settings_admin_write on public.app_settings;
create policy app_settings_admin_write
  on public.app_settings for all to authenticated
  using (
    (select schoolar_private.is_master_admin())
    or (
      (select schoolar_private.is_padmin())
      and key = 'tutor_reapply_cooldown_hours'
    )
  )
  with check (
    (select schoolar_private.is_master_admin())
    or (
      (select schoolar_private.is_padmin())
      and key = 'tutor_reapply_cooldown_hours'
    )
  );

drop policy if exists bookings_select_participant on public.bookings;
create policy bookings_select_participant
  on public.bookings for select to authenticated
  using (
    (select schoolar_private.is_banned()) = false
    and (
      (
        (select schoolar_private.is_tutoring_user())
        and (select auth.uid()) = student_id
      )
      or (
        (select schoolar_private.is_active_tutor())
        and (select auth.uid()) = tutor_id
      )
      or (select schoolar_private.can_manage_tutoring())
    )
  );

drop policy if exists bookings_update_participant on public.bookings;
create policy bookings_update_participant
  on public.bookings for update to authenticated
  using (
    (select schoolar_private.is_banned()) = false
    and (
      ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = student_id)
      or ((select schoolar_private.is_active_tutor()) and (select auth.uid()) = tutor_id)
      or (select schoolar_private.can_manage_tutoring())
    )
  )
  with check (
    (select schoolar_private.is_banned()) = false
    and (
      ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = student_id)
      or ((select schoolar_private.is_active_tutor()) and (select auth.uid()) = tutor_id)
      or (select schoolar_private.can_manage_tutoring())
    )
  );

drop policy if exists conversations_select_participant on public.conversations;
create policy conversations_select_participant
  on public.conversations for select to authenticated
  using (
    (select schoolar_private.is_banned()) = false
    and (
      ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = student_id)
      or ((select schoolar_private.is_confirmed_tutor()) and (select auth.uid()) = tutor_id)
      or (select schoolar_private.can_manage_tutoring())
    )
  );

drop policy if exists messages_select_participant on public.messages;
create policy messages_select_participant
  on public.messages for select to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (select schoolar_private.is_banned()) = false
        and (
          ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = c.student_id)
          or ((select schoolar_private.is_confirmed_tutor()) and (select auth.uid()) = c.tutor_id)
          or (select schoolar_private.can_manage_tutoring())
        )
    )
  );

drop policy if exists tests_admin_all on public.tests;
create policy tests_admin_all
  on public.tests for all to authenticated
  using ((select schoolar_private.can_manage_testing()))
  with check ((select schoolar_private.can_manage_testing()));

drop policy if exists test_sections_admin_all on public.test_sections;
create policy test_sections_admin_all
  on public.test_sections for all to authenticated
  using ((select schoolar_private.can_manage_testing()))
  with check ((select schoolar_private.can_manage_testing()));

drop policy if exists test_answer_keys_admin_all on public.test_answer_keys;
create policy test_answer_keys_admin_all
  on public.test_answer_keys for all to authenticated
  using ((select schoolar_private.can_manage_testing()))
  with check ((select schoolar_private.can_manage_testing()));

drop policy if exists test_attempts_select_admin on public.test_attempts;
create policy test_attempts_select_admin
  on public.test_attempts for select to authenticated
  using ((select schoolar_private.can_manage_testing()));

drop policy if exists test_media_admin_all on storage.objects;
create policy test_media_admin_all
  on storage.objects for all to authenticated
  using (
    bucket_id = 'test-media'
    and (select schoolar_private.can_manage_testing())
  )
  with check (
    bucket_id = 'test-media'
    and (select schoolar_private.can_manage_testing())
  );

drop policy if exists certificates_select_admin on storage.objects;
create policy certificates_select_admin
  on storage.objects for select to authenticated
  using (
    bucket_id = 'tutor-certificates'
    and (select schoolar_private.can_manage_tutoring())
  );

drop policy if exists admin_audit_logs_select_admin on public.admin_audit_logs;
create policy admin_audit_logs_select_admin
  on public.admin_audit_logs for select to authenticated
  using (
    (select schoolar_private.is_master_admin())
    or (
      (select schoolar_private.is_padmin())
      and action in (
        'view_profile', 'ban_user', 'unban_user', 'edit_profile',
        'review_tutor', 'set_tutor_published', 'update_setting'
      )
    )
    or (
      (select schoolar_private.is_tadmin())
      and action in ('view_profile', 'ban_user', 'unban_user', 'edit_profile', 'import_testers')
    )
  );

alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_action_check;
alter table public.admin_audit_logs
  add constraint admin_audit_logs_action_check
  check (
    action in (
      'view_profile', 'ban_user', 'unban_user', 'edit_profile', 'import_testers',
      'review_tutor', 'set_tutor_published', 'update_setting',
      'create_admin', 'promote_admin', 'switch_admin', 'revoke_admin', 'ban_admin'
    )
  );

create or replace function public.expire_stale_booking_locks()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if (select auth.uid()) is not null
     and not schoolar_private.is_tutoring_user()
     and not schoolar_private.is_confirmed_tutor()
     and not schoolar_private.can_manage_tutoring() then
    raise exception 'not allowed';
  end if;
  update public.bookings
     set status = 'cancelled',
         cancel_reason = coalesce(cancel_reason, 'lock expired')
   where (
           status = 'pending_tutor'
           and lock_expires_at is not null
           and lock_expires_at < now()
         )
      or (
           status = 'accepted'
           and lock_expires_at is not null
           and lock_expires_at < now()
         );
  get diagnostics changed = row_count;
  return changed;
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
  if not schoolar_private.is_admin() then
    raise exception 'only admins can list users';
  end if;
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
        where schoolar_private.can_manage_target(p.role)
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
  uid uuid := schoolar_private.require_uid();
  target public.profiles;
  email text;
  booking_count integer := 0;
  attempt_count integer := 0;
begin
  if not schoolar_private.is_admin() then
    raise exception 'only admins can view profiles';
  end if;
  select * into target from public.profiles where id = p_target_user_id;
  if target.id is null then
    raise exception 'user was not found';
  end if;
  if not schoolar_private.can_manage_target(target.role) then
    raise exception 'this account is outside your admin scope';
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
  uid uuid := schoolar_private.require_uid();
  target public.profiles;
begin
  if not schoolar_private.is_admin() then
    raise exception 'only admins can ban users';
  end if;
  if p_target_user_id = uid then
    raise exception 'admins cannot ban themselves';
  end if;
  select * into target from public.profiles where id = p_target_user_id for update;
  if target.id is null then
    raise exception 'user was not found';
  end if;
  if not schoolar_private.can_manage_target(target.role) then
    raise exception 'this account is outside your admin scope';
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
  uid uuid := schoolar_private.require_uid();
  target public.profiles;
  changed text[] := '{}';
  tutor_patch jsonb;
begin
  if not schoolar_private.is_admin() then
    raise exception 'only admins can edit profiles';
  end if;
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
  if not schoolar_private.can_manage_target(target.role) then
    raise exception 'this account is outside your admin scope';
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
    if not schoolar_private.can_manage_tutoring() then
      raise exception 'this account is outside your admin scope';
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
  uid uuid := schoolar_private.require_testing_admin();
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

create or replace function public.admin_list_inbox(p_filter text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  filter_key text := lower(btrim(coalesce(p_filter, 'all')));
begin
  perform schoolar_private.require_tutoring_admin();
  if filter_key in ('', 'pending') then
    filter_key := 'all';
  end if;
  if filter_key not in ('all', 'onboarding', 'reapply', 'certificates', 'history') then
    raise exception 'unknown inbox filter';
  end if;

  return coalesce(
    (
      select jsonb_agg(row_payload order by sort_at desc)
      from (
        select
          case when filter_key = 'history' then s.reviewed_at else s.created_at end as sort_at,
          jsonb_build_object(
            'id', s.id,
            'tutor_id', s.tutor_id,
            'submission_type', s.submission_type,
            'status', s.status,
            'full_name', p.full_name,
            'subjects', p.subjects,
            'created_at', s.created_at,
            'reviewed_at', s.reviewed_at,
            'admin_reason', s.admin_reason
          ) as row_payload
        from public.tutor_review_submissions s
        join public.profiles p on p.id = s.tutor_id
        where
          (
            filter_key = 'history'
            and s.status in ('approved', 'rejected')
          )
          or (
            filter_key <> 'history'
            and s.status = 'pending'
            and (
              filter_key = 'all'
              or (filter_key = 'onboarding' and s.submission_type = 'onboarding')
              or (filter_key = 'reapply' and s.submission_type = 'reapply')
              or (filter_key = 'certificates' and s.submission_type = 'certificate_update')
            )
          )
      ) listed
    ),
    '[]'::jsonb
  );
end
$$;

create or replace function public.admin_get_inbox_item(p_submission_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  submission public.tutor_review_submissions;
  target public.profiles;
  tutor public.tutor_profiles;
begin
  perform schoolar_private.require_tutoring_admin();
  select * into submission
  from public.tutor_review_submissions
  where id = p_submission_id;
  if submission.id is null then
    raise exception 'submission was not found';
  end if;
  select * into target from public.profiles where id = submission.tutor_id;
  select * into tutor from public.tutor_profiles where user_id = submission.tutor_id;

  return jsonb_build_object(
    'id', submission.id,
    'tutor_id', submission.tutor_id,
    'submission_type', submission.submission_type,
    'status', submission.status,
    'admin_reason', submission.admin_reason,
    'reviewed_at', submission.reviewed_at,
    'created_at', submission.created_at,
    'full_name', target.full_name,
    'avatar_url', target.avatar_url,
    'bio', target.bio,
    'subjects', target.subjects,
    'contact_details', target.contact_details,
    'tutor_status', target.tutor_status,
    'hourly_rate', tutor.hourly_rate,
    'currency', tutor.currency,
    'availability', tutor.availability,
    'misc_details', tutor.misc_details,
    'published', coalesce(tutor.published, false),
    'certificates', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', c.id,
            'title', c.title,
            'file_url', c.file_url,
            'status', c.status,
            'review_note', c.review_note
          )
          order by c.created_at
        )
        from public.tutor_certificates c
        where c.tutor_id = submission.tutor_id
      ),
      '[]'::jsonb
    ),
    'rejections', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', prior.id,
            'submission_type', prior.submission_type,
            'admin_reason', prior.admin_reason,
            'reviewed_at', prior.reviewed_at
          )
          order by prior.reviewed_at desc nulls last
        )
        from public.tutor_review_submissions prior
        where prior.tutor_id = submission.tutor_id
          and prior.status = 'rejected'
          and prior.id is distinct from submission.id
      ),
      '[]'::jsonb
    )
  );
end
$$;

create or replace function public.admin_review_tutor_submission(
  p_submission_id uuid,
  p_decision text,
  p_reason text,
  p_publish boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_tutoring_admin();
  submission public.tutor_review_submissions;
  decision text := lower(btrim(coalesce(p_decision, '')));
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
  cert_status text;
begin
  if decision not in ('approved', 'rejected') then
    raise exception 'decision must be approved or rejected';
  end if;
  if decision = 'rejected' and reason is null then
    raise exception 'rejection requires a reason';
  end if;

  select * into submission
  from public.tutor_review_submissions
  where id = p_submission_id
  for update;
  if submission.id is null then
    raise exception 'submission was not found';
  end if;
  if submission.status <> 'pending' then
    raise exception 'submission is already reviewed';
  end if;

  cert_status := case when decision = 'approved' then 'approved' else 'rejected' end;

  update public.tutor_review_submissions
  set
    status = decision,
    admin_reason = reason,
    reviewed_by = uid,
    reviewed_at = now()
  where id = submission.id;

  if submission.submission_type in ('onboarding', 'reapply') then
    if decision = 'approved' then
      update public.profiles
      set tutor_status = 'confirmed'
      where id = submission.tutor_id
        and role = 'tutor';
      update public.tutor_profiles
      set published = coalesce(p_publish, false)
      where user_id = submission.tutor_id;
    else
      update public.profiles
      set tutor_status = 'unconfirmed'
      where id = submission.tutor_id
        and role = 'tutor';
      update public.tutor_profiles
      set published = false
      where user_id = submission.tutor_id;
    end if;
  end if;

  update public.tutor_certificates
  set
    status = cert_status,
    review_note = reason
  where tutor_id = submission.tutor_id
    and status = 'pending';

  perform schoolar_private.write_audit_log(
    uid,
    submission.tutor_id,
    'review_tutor',
    jsonb_build_object(
      'submission_id', submission.id,
      'submission_type', submission.submission_type,
      'decision', decision
    )
  );

  return public.admin_get_inbox_item(submission.id);
end
$$;

create or replace function public.admin_set_tutor_published(
  p_tutor_id uuid,
  p_published boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_tutoring_admin();
  target public.profiles;
begin
  select * into target from public.profiles where id = p_tutor_id for update;
  if target.id is null or target.role <> 'tutor' then
    raise exception 'tutor was not found';
  end if;
  if target.tutor_status <> 'confirmed' then
    raise exception 'only confirmed tutors can be published';
  end if;

  update public.tutor_profiles
  set published = coalesce(p_published, false)
  where user_id = target.id;

  perform schoolar_private.write_audit_log(
    uid,
    target.id,
    'set_tutor_published',
    jsonb_build_object('published', coalesce(p_published, false))
  );

  return jsonb_build_object(
    'tutor_id', target.id,
    'published', coalesce(p_published, false)
  );
end
$$;

create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tutoring boolean := schoolar_private.can_manage_tutoring();
  testing boolean := schoolar_private.can_manage_testing();
begin
  if not schoolar_private.is_admin() then
    raise exception 'only admins can read the dashboard';
  end if;
  return jsonb_build_object(
    'pending_inbox', case when tutoring then (
      select count(*) from public.tutor_review_submissions where status = 'pending'
    ) else null end,
    'users', case when tutoring then (
      select count(*) from public.profiles where role in ('user', 'tutor')
    ) else null end,
    'confirmed_tutors', case when tutoring then (
      select count(*) from public.profiles
      where role = 'tutor' and tutor_status = 'confirmed'
    ) else null end,
    'testers', case when testing then (
      select count(*) from public.profiles where role = 'tester'
    ) else null end,
    'live_sittings', case when testing then (
      select count(*) from public.tests where sitting_status = 'live'
    ) else null end,
    'recent_bookings', case when tutoring then (
      select count(*) from public.bookings
      where created_at >= now() - interval '7 days'
    ) else null end,
    'recent_attempts', case when testing then (
      select count(*) from public.test_attempts
      where created_at >= now() - interval '7 days'
    ) else null end,
    'audit', coalesce(
      (
        select jsonb_agg(row_payload order by created_at desc)
        from (
          select
            l.created_at,
            jsonb_build_object(
              'id', l.id,
              'action', l.action,
              'admin_id', l.admin_id,
              'target_user_id', l.target_user_id,
              'metadata', l.metadata,
              'created_at', l.created_at
            ) as row_payload
          from public.admin_audit_logs l
          where schoolar_private.is_master_admin()
             or (
               schoolar_private.is_padmin()
               and l.action in (
                 'view_profile', 'ban_user', 'unban_user', 'edit_profile',
                 'review_tutor', 'set_tutor_published', 'update_setting'
               )
             )
             or (
               schoolar_private.is_tadmin()
               and l.action in ('view_profile', 'ban_user', 'unban_user', 'edit_profile', 'import_testers')
             )
          order by l.created_at desc
          limit 15
        ) latest
      ),
      '[]'::jsonb
    )
  );
end
$$;

create or replace function public.admin_update_app_setting(
  p_key text,
  p_value jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_tutoring_admin();
  hours integer;
begin
  if p_key is distinct from 'tutor_reapply_cooldown_hours' then
    raise exception 'only tutor_reapply_cooldown_hours can be updated';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'number' then
    raise exception 'cooldown hours must be a positive integer';
  end if;
  if (p_value #>> '{}') !~ '^[1-9][0-9]*$' then
    raise exception 'cooldown hours must be a positive integer';
  end if;
  hours := (p_value #>> '{}')::integer;

  insert into public.app_settings (key, value)
  values (p_key, to_jsonb(hours))
  on conflict (key) do update
  set value = excluded.value;

  perform schoolar_private.write_audit_log(
    uid,
    null,
    'update_setting',
    jsonb_build_object('key', p_key, 'value', hours)
  );

  return jsonb_build_object('key', p_key, 'value', hours);
end
$$;

create or replace function public.admin_list_admins()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform schoolar_private.require_master_admin();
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
            'is_banned', p.is_banned,
            'last_sign_in_at', u.last_sign_in_at,
            'created_at', p.created_at
          ) as row_payload
        from public.profiles p
        join auth.users u on u.id = p.id
        where p.role in ('padmin', 'tadmin')
      ) listed
    ),
    '[]'::jsonb
  );
end
$$;

create or replace function public.admin_promote_admin(p_user_id uuid, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_master_admin();
  target public.profiles;
begin
  if p_role not in ('padmin', 'tadmin') then
    raise exception 'admin role must be padmin or tadmin';
  end if;
  select * into target from public.profiles where id = p_user_id for update;
  if target.id is null then
    raise exception 'user was not found';
  end if;
  if target.role = 'master_admin' or target.id = uid then
    raise exception 'the master admin cannot be changed';
  end if;
  if target.role not in ('user', 'tutor', 'tester') then
    raise exception 'only end-user accounts can be promoted';
  end if;
  update public.profiles
  set role = p_role, tutor_status = null, onboarding_completed = true
  where id = target.id
  returning * into target;
  perform schoolar_private.write_audit_log(
    uid, target.id, 'promote_admin', jsonb_build_object('role', p_role)
  );
  return jsonb_build_object('id', target.id, 'role', target.role);
end
$$;

create or replace function public.admin_switch_admin(p_user_id uuid, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_master_admin();
  target public.profiles;
begin
  if p_role not in ('padmin', 'tadmin') then
    raise exception 'admin role must be padmin or tadmin';
  end if;
  select * into target from public.profiles where id = p_user_id for update;
  if target.id is null or target.role not in ('padmin', 'tadmin') then
    raise exception 'admin account was not found';
  end if;
  update public.profiles
  set role = p_role, tutor_status = null
  where id = target.id
  returning * into target;
  perform schoolar_private.write_audit_log(
    uid, target.id, 'switch_admin', jsonb_build_object('role', p_role)
  );
  return jsonb_build_object('id', target.id, 'role', target.role);
end
$$;

create or replace function public.admin_set_admin_ban(
  p_user_id uuid,
  p_is_banned boolean,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_master_admin();
  target public.profiles;
begin
  if p_user_id = uid then
    raise exception 'the master admin cannot ban themselves';
  end if;
  select * into target from public.profiles where id = p_user_id for update;
  if target.id is null or target.role not in ('padmin', 'tadmin') then
    raise exception 'admin account was not found';
  end if;
  update public.profiles
  set is_banned = p_is_banned
  where id = target.id
  returning * into target;
  perform schoolar_private.write_audit_log(
    uid,
    target.id,
    'ban_admin',
    jsonb_build_object(
      'is_banned', p_is_banned,
      'reason', nullif(btrim(coalesce(p_reason, '')), '')
    )
  );
  return jsonb_build_object('id', target.id, 'is_banned', target.is_banned);
end
$$;

create or replace function public.admin_revoke_admin(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_master_admin();
  target public.profiles;
begin
  select * into target from public.profiles where id = p_user_id for update;
  if target.id is null or target.role not in ('padmin', 'tadmin') then
    raise exception 'admin account was not found';
  end if;
  update public.profiles
  set role = 'user', tutor_status = null, onboarding_completed = true
  where id = target.id
  returning * into target;
  perform schoolar_private.write_audit_log(
    uid, target.id, 'revoke_admin', jsonb_build_object('role', 'user')
  );
  return jsonb_build_object('id', target.id, 'role', target.role);
end
$$;

create or replace function public.admin_record_admin_create(
  p_user_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_master_admin();
begin
  if p_role not in ('padmin', 'tadmin') then
    raise exception 'admin role must be padmin or tadmin';
  end if;
  perform schoolar_private.write_audit_log(
    uid, p_user_id, 'create_admin', jsonb_build_object('role', p_role)
  );
end
$$;

create or replace function public.admin_list_audit()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not schoolar_private.is_admin() then
    raise exception 'only admins can read audit logs';
  end if;
  return coalesce(
    (
      select jsonb_agg(row_payload order by created_at desc)
      from (
        select
          l.created_at,
          jsonb_build_object(
            'id', l.id,
            'action', l.action,
            'admin_id', l.admin_id,
            'target_user_id', l.target_user_id,
            'metadata', l.metadata,
            'created_at', l.created_at
          ) as row_payload
        from public.admin_audit_logs l
        where schoolar_private.is_master_admin()
           or (
             schoolar_private.is_padmin()
             and l.action in (
               'view_profile', 'ban_user', 'unban_user', 'edit_profile',
               'review_tutor', 'set_tutor_published', 'update_setting'
             )
           )
           or (
             schoolar_private.is_tadmin()
             and l.action in ('view_profile', 'ban_user', 'unban_user', 'edit_profile', 'import_testers')
           )
        order by l.created_at desc
        limit 100
      ) listed
    ),
    '[]'::jsonb
  );
end
$$;

revoke all on function public.admin_list_admins() from public, anon;
revoke all on function public.admin_promote_admin(uuid, text) from public, anon;
revoke all on function public.admin_switch_admin(uuid, text) from public, anon;
revoke all on function public.admin_set_admin_ban(uuid, boolean, text) from public, anon;
revoke all on function public.admin_revoke_admin(uuid) from public, anon;
revoke all on function public.admin_record_admin_create(uuid, text) from public, anon;
revoke all on function public.admin_list_audit() from public, anon;

grant execute on function public.admin_list_admins() to authenticated;
grant execute on function public.admin_promote_admin(uuid, text) to authenticated;
grant execute on function public.admin_switch_admin(uuid, text) to authenticated;
grant execute on function public.admin_set_admin_ban(uuid, boolean, text) to authenticated;
grant execute on function public.admin_revoke_admin(uuid) to authenticated;
grant execute on function public.admin_record_admin_create(uuid, text) to authenticated;
grant execute on function public.admin_list_audit() to authenticated;

