-- Admin inbox review, dashboard counts, settings, and certificate Storage reads.

alter table public.admin_audit_logs
  drop constraint if exists admin_audit_logs_action_check;

alter table public.admin_audit_logs
  add constraint admin_audit_logs_action_check
  check (
    action in (
      'view_profile',
      'ban_user',
      'unban_user',
      'edit_profile',
      'import_testers',
      'review_tutor',
      'set_tutor_published',
      'update_setting'
    )
  );

create index if not exists tutor_review_submissions_status_created_idx
  on public.tutor_review_submissions (status, created_at desc);

create policy certificates_select_admin
  on storage.objects for select to authenticated
  using (
    bucket_id = 'tutor-certificates'
    and (select schoolar_private.is_admin())
  );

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
  perform schoolar_private.require_admin();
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
  perform schoolar_private.require_admin();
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
  uid uuid := schoolar_private.require_admin();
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
  uid uuid := schoolar_private.require_admin();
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
begin
  perform schoolar_private.require_admin();
  return jsonb_build_object(
    'pending_inbox', (
      select count(*) from public.tutor_review_submissions where status = 'pending'
    ),
    'users', (select count(*) from public.profiles),
    'confirmed_tutors', (
      select count(*) from public.profiles
      where role = 'tutor' and tutor_status = 'confirmed'
    ),
    'testers', (select count(*) from public.profiles where role = 'tester'),
    'live_sittings', (
      select count(*) from public.tests where sitting_status = 'live'
    ),
    'recent_bookings', (
      select count(*) from public.bookings
      where created_at >= now() - interval '7 days'
    ),
    'recent_attempts', (
      select count(*) from public.test_attempts
      where created_at >= now() - interval '7 days'
    ),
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
  uid uuid := schoolar_private.require_admin();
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

revoke all on function public.admin_list_inbox(text) from public, anon;
revoke all on function public.admin_get_inbox_item(uuid) from public, anon;
revoke all on function public.admin_review_tutor_submission(uuid, text, text, boolean) from public, anon;
revoke all on function public.admin_set_tutor_published(uuid, boolean) from public, anon;
revoke all on function public.admin_dashboard() from public, anon;
revoke all on function public.admin_update_app_setting(text, jsonb) from public, anon;

grant execute on function public.admin_list_inbox(text) to authenticated;
grant execute on function public.admin_get_inbox_item(uuid) to authenticated;
grant execute on function public.admin_review_tutor_submission(uuid, text, text, boolean) to authenticated;
grant execute on function public.admin_set_tutor_published(uuid, boolean) to authenticated;
grant execute on function public.admin_dashboard() to authenticated;
grant execute on function public.admin_update_app_setting(text, jsonb) to authenticated;
