-- Certificate review inserts must not refresh the tutor reapply cooldown clock.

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
  if new.submission_type in ('onboarding', 'reapply') then
    update public.tutor_profiles
       set last_submitted_at = now()
     where user_id = new.tutor_id;
  end if;
  return new;
end
$$;
