-- Return the edited profile without writing a second view_profile audit row.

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
