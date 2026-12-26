-- Admin test builders, live sitting controls, Stats, and tester media access.

insert into storage.buckets (id, name, public)
values ('test-media', 'test-media', false)
on conflict (id) do nothing;

create policy test_media_admin_all
  on storage.objects for all to authenticated
  using (
    bucket_id = 'test-media'
    and (select schoolar_private.is_admin())
  )
  with check (
    bucket_id = 'test-media'
    and (select schoolar_private.is_admin())
  );

create policy test_media_tester_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'test-media'
    and (select schoolar_private.is_tester())
    and exists (
      select 1
      from public.test_attempts a
      where a.tester_id = (select auth.uid())
        and a.test_id::text = (storage.foldername(name))[1]
    )
  );

create or replace function schoolar_private.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
begin
  if not schoolar_private.is_admin() then
    raise exception 'only admins can manage tests';
  end if;
  return uid;
end
$$;

create or replace function schoolar_private.generate_test_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  code text;
begin
  loop
    code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.tests t where t.test_code = code);
  end loop;
  return code;
end
$$;

create or replace function schoolar_private.score_attempt(p_attempt_id uuid)
returns public.test_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt public.test_attempts;
  sitting public.tests;
  section public.test_sections;
  key_row public.test_answer_keys;
  scores jsonb;
  scored jsonb;
  total numeric := 0;
  score_item record;
  section_key text;
begin
  select * into attempt from public.test_attempts where id = p_attempt_id for update;
  if attempt.id is null then
    raise exception 'attempt was not found';
  end if;
  select * into sitting from public.tests where id = attempt.test_id;
  scores := coalesce(attempt.section_scores, '{}'::jsonb);

  for section in
    select * from public.test_sections s
    where s.test_id = sitting.id
    order by s.order_index
  loop
    section_key := section.section_key;
    if sitting.type = 'ielts' and section_key = 'writing' then
      if scores -> 'writing' is null or not (scores -> 'writing' ? 'band') then
        scores := scores || jsonb_build_object('writing', jsonb_build_object('status', 'pending_review'));
      end if;
    else
      select * into key_row from public.test_answer_keys k where k.section_id = section.id;
      scored := schoolar_private.score_objective(
        attempt.answers -> section_key,
        coalesce(key_row.answer_key, '{}'::jsonb)
      );
      scores := scores || jsonb_build_object(section_key, scored);
    end if;
  end loop;

  for score_item in select key, value from jsonb_each(scores)
  loop
    if jsonb_typeof(score_item.value) = 'object' and score_item.value ? 'raw' then
      total := total + coalesce((score_item.value ->> 'raw')::numeric, 0);
    end if;
  end loop;

  update public.test_attempts
  set
    section_scores = scores,
    total_score = total,
    status = 'submitted',
    submitted_at = coalesce(submitted_at, now()),
    last_heartbeat_at = now()
  where id = attempt.id
  returning * into attempt;

  return attempt;
end
$$;

create or replace function schoolar_private.sync_sitting_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  open_attempt public.test_attempts;
begin
  if old.sitting_status = 'live' and new.sitting_status = 'paused' then
    update public.test_attempts
    set
      status = 'paused',
      paused_remaining_seconds = greatest(
        0,
        floor(extract(epoch from (section_ends_at - now())))::integer
      )
    where test_id = new.id
      and status = 'in_progress';
  elsif old.sitting_status = 'paused' and new.sitting_status = 'live' then
    update public.test_attempts
    set
      status = 'in_progress',
      section_ends_at = now() + make_interval(secs => coalesce(paused_remaining_seconds, 0)),
      paused_remaining_seconds = null
    where test_id = new.id
      and status = 'paused';
  end if;

  if new.sitting_status = 'ended' and old.sitting_status is distinct from 'ended' then
    for open_attempt in
      select * from public.test_attempts
      where test_id = new.id
        and status in ('in_progress', 'paused')
    loop
      begin
        perform schoolar_private.score_attempt(open_attempt.id);
      exception
        when others then
          update public.test_attempts
          set status = 'force_ended'
          where id = open_attempt.id;
      end;
    end loop;
  end if;

  return new;
end
$$;

create or replace function schoolar_private.assert_code_open(p_sitting public.tests)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_sitting.code_status = 'revoked' then
    raise exception 'this test code is revoked';
  end if;
end
$$;

create or replace function public.enter_test_by_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_tester();
  sitting public.tests;
  attempt public.test_attempts;
  first_section public.test_sections;
  sequence text[];
begin
  if p_code is null or btrim(p_code) = '' then
    raise exception 'enter a test code';
  end if;

  select * into sitting
  from public.tests
  where upper(btrim(test_code)) = upper(btrim(p_code));

  if sitting.id is null then
    raise exception 'test code was not found';
  end if;

  perform schoolar_private.assert_code_open(sitting);

  select * into attempt
  from public.test_attempts
  where test_id = sitting.id
    and tester_id = uid
  for update;

  if attempt.id is not null and attempt.status in ('submitted', 'force_ended') then
    return schoolar_private.attempt_session_payload(attempt);
  end if;

  if sitting.code_status = 'locked' and attempt.id is null then
    raise exception 'this test code is locked';
  end if;
  if sitting.code_status not in ('active', 'locked') then
    raise exception 'this test code is not active';
  end if;
  if sitting.sitting_status <> 'live' and not (sitting.sitting_status = 'paused' and attempt.id is not null) then
    raise exception 'this sitting is not live';
  end if;

  sequence := schoolar_private.section_sequence(sitting.type);
  if coalesce(array_length(sequence, 1), 0) = 0 then
    raise exception 'unsupported test type';
  end if;

  if attempt.id is null then
    if sitting.code_status <> 'active' then
      raise exception 'this test code is locked';
    end if;
    select * into first_section
    from public.test_sections
    where test_id = sitting.id
      and section_key = sequence[1];
    if first_section.id is null then
      raise exception 'this test is missing its first section';
    end if;
    insert into public.test_attempts (
      test_id, tester_id, status, current_section_key,
      section_started_at, section_ends_at, last_heartbeat_at
    ) values (
      sitting.id, uid, 'in_progress', first_section.section_key,
      now(), now() + make_interval(secs => first_section.duration_seconds), now()
    )
    returning * into attempt;
  end if;

  return schoolar_private.attempt_session_payload(attempt);
end
$$;

create or replace function public.save_attempt_answers(
  p_attempt_id uuid,
  p_section_key text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_tester();
  attempt public.test_attempts;
  sitting public.tests;
begin
  select * into attempt
  from public.test_attempts
  where id = p_attempt_id
    and tester_id = uid
  for update;
  if attempt.id is null then
    raise exception 'attempt was not found';
  end if;

  select * into sitting from public.tests where id = attempt.test_id;
  perform schoolar_private.assert_code_open(sitting);
  if sitting.sitting_status <> 'live' or attempt.status <> 'in_progress' then
    raise exception 'this sitting is not live';
  end if;
  if attempt.current_section_key is distinct from p_section_key then
    raise exception 'answers can only be saved for the current section';
  end if;
  if attempt.section_ends_at is not null and now() > attempt.section_ends_at then
    raise exception 'section time is over';
  end if;

  update public.test_attempts
  set
    answers = coalesce(answers, '{}'::jsonb) || jsonb_build_object(p_section_key, coalesce(p_answers, '{}'::jsonb)),
    last_heartbeat_at = now()
  where id = attempt.id
  returning * into attempt;

  return schoolar_private.attempt_session_payload(attempt);
end
$$;

create or replace function public.advance_or_submit_section(
  p_attempt_id uuid,
  p_section_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_tester();
  attempt public.test_attempts;
  sitting public.tests;
  sequence text[];
  current_index integer;
  next_key text;
  next_section public.test_sections;
  current_section public.test_sections;
  key_row public.test_answer_keys;
  scored jsonb;
  scores jsonb;
  total numeric := 0;
  score_item record;
begin
  select * into attempt
  from public.test_attempts
  where id = p_attempt_id
    and tester_id = uid
  for update;
  if attempt.id is null then
    raise exception 'attempt was not found';
  end if;

  select * into sitting from public.tests where id = attempt.test_id;
  perform schoolar_private.assert_code_open(sitting);
  if sitting.sitting_status <> 'live' or attempt.status <> 'in_progress' then
    raise exception 'this sitting is not live';
  end if;
  if attempt.current_section_key is distinct from p_section_key then
    raise exception 'submit the current section only';
  end if;

  sequence := schoolar_private.section_sequence(sitting.type);
  current_index := array_position(sequence, p_section_key);
  if current_index is null then
    raise exception 'unknown section';
  end if;

  select * into current_section
  from public.test_sections
  where test_id = sitting.id
    and section_key = p_section_key;

  scores := coalesce(attempt.section_scores, '{}'::jsonb);
  if sitting.type = 'ielts' and p_section_key = 'writing' then
    scores := scores || jsonb_build_object('writing', jsonb_build_object('status', 'pending_review'));
  else
    select * into key_row from public.test_answer_keys where section_id = current_section.id;
    scored := schoolar_private.score_objective(attempt.answers -> p_section_key, coalesce(key_row.answer_key, '{}'::jsonb));
    scores := scores || jsonb_build_object(p_section_key, scored);
  end if;

  if current_index < array_length(sequence, 1) then
    next_key := sequence[current_index + 1];
    select * into next_section
    from public.test_sections
    where test_id = sitting.id
      and section_key = next_key;
    if next_section.id is null then
      raise exception 'next section is missing';
    end if;
    update public.test_attempts
    set
      current_section_key = next_section.section_key,
      section_started_at = now(),
      section_ends_at = now() + make_interval(secs => next_section.duration_seconds),
      section_scores = scores,
      last_heartbeat_at = now()
    where id = attempt.id
    returning * into attempt;
    return schoolar_private.attempt_session_payload(attempt);
  end if;

  for score_item in select key, value from jsonb_each(scores)
  loop
    if jsonb_typeof(score_item.value) = 'object' and score_item.value ? 'raw' then
      total := total + coalesce((score_item.value ->> 'raw')::numeric, 0);
    end if;
  end loop;

  update public.test_attempts
  set
    status = 'submitted',
    submitted_at = now(),
    section_scores = scores,
    total_score = total,
    last_heartbeat_at = now(),
    current_section_key = p_section_key
  where id = attempt.id
  returning * into attempt;

  return schoolar_private.attempt_session_payload(attempt);
end
$$;

create or replace function public.get_attempt_session(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_tester();
  attempt public.test_attempts;
  sitting public.tests;
begin
  select * into attempt
  from public.test_attempts
  where id = p_attempt_id
    and tester_id = uid
  for update;
  if attempt.id is null then
    raise exception 'attempt was not found';
  end if;

  select * into sitting from public.tests where id = attempt.test_id;
  perform schoolar_private.assert_code_open(sitting);
  if sitting.sitting_status = 'live' and attempt.status = 'in_progress' then
    update public.test_attempts
    set last_heartbeat_at = now()
    where id = attempt.id
    returning * into attempt;
  end if;

  return schoolar_private.attempt_session_payload(attempt);
end
$$;

create or replace function schoolar_private.upsert_section(
  p_test_id uuid,
  p_section_key text,
  p_order integer,
  p_duration integer,
  p_payload jsonb,
  p_answer_key jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_section_id uuid;
begin
  if p_duration is null or p_duration <= 0 then
    raise exception 'section duration must be positive';
  end if;
  insert into public.test_sections (test_id, section_key, order_index, duration_seconds, payload)
  values (p_test_id, p_section_key, p_order, p_duration, coalesce(p_payload, '{}'::jsonb))
  on conflict (test_id, section_key) do update
  set
    order_index = excluded.order_index,
    duration_seconds = excluded.duration_seconds,
    payload = excluded.payload
  returning id into v_section_id;

  insert into public.test_answer_keys (section_id, answer_key)
  values (v_section_id, coalesce(p_answer_key, '{}'::jsonb))
  on conflict (section_id) do update
  set answer_key = excluded.answer_key;
end
$$;

create or replace function schoolar_private.require_editable_test(p_test public.tests)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_test.sitting_status in ('live', 'paused', 'ended') then
    raise exception 'this test can no longer be edited';
  end if;
end
$$;

create or replace function public.admin_save_ielts_test(p_test_id uuid, p_test jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_admin();
  sitting public.tests;
  sections jsonb := coalesce(p_test -> 'sections', '{}'::jsonb);
  item jsonb;
  key text;
  order_index integer;
begin
  if p_test is null or jsonb_typeof(p_test) <> 'object' then
    raise exception 'test payload is required';
  end if;
  if coalesce(btrim(p_test ->> 'title'), '') = '' then
    raise exception 'title is required';
  end if;

  if p_test_id is null then
    insert into public.tests (type, title, description, details, test_code, sitting_status, created_by)
    values (
      'ielts',
      btrim(p_test ->> 'title'),
      nullif(btrim(coalesce(p_test ->> 'description', '')), ''),
      coalesce(p_test -> 'details', '{}'::jsonb),
      schoolar_private.generate_test_code(),
      'draft',
      uid
    )
    returning * into sitting;
  else
    select * into sitting from public.tests where id = p_test_id for update;
    if sitting.id is null or sitting.type <> 'ielts' then
      raise exception 'IELTS test was not found';
    end if;
    perform schoolar_private.require_editable_test(sitting);
    update public.tests
    set
      title = btrim(p_test ->> 'title'),
      description = nullif(btrim(coalesce(p_test ->> 'description', '')), ''),
      details = coalesce(p_test -> 'details', '{}'::jsonb)
    where id = sitting.id
    returning * into sitting;
  end if;

  order_index := 0;
  foreach key in array array['listening', 'reading', 'writing']
  loop
    order_index := order_index + 1;
    item := sections -> key;
    if item is null or jsonb_typeof(item) <> 'object' then
      raise exception 'missing IELTS section %', key;
    end if;
    perform schoolar_private.upsert_section(
      sitting.id,
      key,
      order_index,
      coalesce((item ->> 'duration_seconds')::integer, 0),
      coalesce(item -> 'payload', '{}'::jsonb),
      case when key = 'writing' then '{}'::jsonb else coalesce(item -> 'answer_key', '{}'::jsonb) end
    );
  end loop;

  return sitting.id;
end
$$;

create or replace function public.admin_save_sat_test(p_test_id uuid, p_test jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_admin();
  sitting public.tests;
  modules jsonb := coalesce(p_test -> 'modules', '{}'::jsonb);
  item jsonb;
  key text;
  order_index integer;
  question jsonb;
  qid text;
  answers jsonb;
begin
  if p_test is null or jsonb_typeof(p_test) <> 'object' then
    raise exception 'test payload is required';
  end if;
  if coalesce(btrim(p_test ->> 'title'), '') = '' then
    raise exception 'title is required';
  end if;

  if p_test_id is null then
    insert into public.tests (type, title, description, details, test_code, sitting_status, created_by)
    values (
      'sat',
      btrim(p_test ->> 'title'),
      nullif(btrim(coalesce(p_test ->> 'description', '')), ''),
      coalesce(p_test -> 'details', '{}'::jsonb),
      schoolar_private.generate_test_code(),
      'draft',
      uid
    )
    returning * into sitting;
  else
    select * into sitting from public.tests where id = p_test_id for update;
    if sitting.id is null or sitting.type <> 'sat' then
      raise exception 'SAT test was not found';
    end if;
    perform schoolar_private.require_editable_test(sitting);
    update public.tests
    set
      title = btrim(p_test ->> 'title'),
      description = nullif(btrim(coalesce(p_test ->> 'description', '')), ''),
      details = coalesce(p_test -> 'details', '{}'::jsonb)
    where id = sitting.id
    returning * into sitting;
  end if;

  order_index := 0;
  foreach key in array array['ebrw_m1', 'ebrw_m2', 'math_m1', 'math_m2']
  loop
    order_index := order_index + 1;
    item := modules -> key;
    if item is null or jsonb_typeof(item) <> 'object' then
      raise exception 'missing SAT module %', key;
    end if;
    answers := coalesce(item -> 'answer_key', '{}'::jsonb);
    if jsonb_typeof(item -> 'payload' -> 'questions') <> 'array' then
      raise exception 'SAT module % needs questions', key;
    end if;
    for question in select value from jsonb_array_elements(item -> 'payload' -> 'questions')
    loop
      qid := question ->> 'id';
      if qid is null or btrim(qid) = '' then
        raise exception 'SAT module % has a question without an id', key;
      end if;
      if not (answers ? qid) or coalesce(btrim(answers ->> qid), '') = '' then
        raise exception 'SAT module % is missing an answer for %', key, qid;
      end if;
    end loop;
    perform schoolar_private.upsert_section(
      sitting.id,
      key,
      order_index,
      coalesce((item ->> 'duration_seconds')::integer, 0),
      coalesce(item -> 'payload', '{}'::jsonb),
      answers
    );
  end loop;

  return sitting.id;
end
$$;

create or replace function public.admin_publish_test(p_test_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  sitting public.tests;
  needed text[];
  missing integer;
begin
  perform schoolar_private.require_admin();
  select * into sitting from public.tests where id = p_test_id for update;
  if sitting.id is null then
    raise exception 'test was not found';
  end if;
  needed := schoolar_private.section_sequence(sitting.type);
  select count(*) into missing
  from unnest(needed) as required(section_key)
  where not exists (
    select 1 from public.test_sections s
    where s.test_id = sitting.id and s.section_key = required.section_key
  );
  if missing > 0 then
    raise exception 'this test is missing required sections';
  end if;
  update public.tests
  set
    test_code = case when coalesce(btrim(test_code), '') = '' then schoolar_private.generate_test_code() else test_code end,
    code_status = 'active',
    sitting_status = case when sitting_status = 'draft' then 'scheduled' else sitting_status end
  where id = sitting.id
  returning * into sitting;
  return jsonb_build_object(
    'id', sitting.id,
    'test_code', sitting.test_code,
    'code_status', sitting.code_status,
    'sitting_status', sitting.sitting_status
  );
end
$$;

create or replace function public.admin_start_test(p_test_id uuid)
returns public.tests
language plpgsql
security definer
set search_path = ''
as $$
declare
  sitting public.tests;
begin
  perform schoolar_private.require_admin();
  select * into sitting from public.tests where id = p_test_id for update;
  if sitting.id is null then
    raise exception 'test was not found';
  end if;
  if sitting.sitting_status not in ('draft', 'scheduled', 'paused') then
    raise exception 'this sitting cannot be started';
  end if;
  update public.tests set sitting_status = 'live' where id = sitting.id returning * into sitting;
  return sitting;
end
$$;

create or replace function public.admin_pause_test(p_test_id uuid)
returns public.tests
language plpgsql
security definer
set search_path = ''
as $$
declare
  sitting public.tests;
begin
  perform schoolar_private.require_admin();
  select * into sitting from public.tests where id = p_test_id for update;
  if sitting.id is null then
    raise exception 'test was not found';
  end if;
  if sitting.sitting_status <> 'live' then
    raise exception 'only a live sitting can be paused';
  end if;
  update public.tests set sitting_status = 'paused' where id = sitting.id returning * into sitting;
  return sitting;
end
$$;

create or replace function public.admin_end_test(p_test_id uuid)
returns public.tests
language plpgsql
security definer
set search_path = ''
as $$
declare
  sitting public.tests;
begin
  perform schoolar_private.require_admin();
  select * into sitting from public.tests where id = p_test_id for update;
  if sitting.id is null then
    raise exception 'test was not found';
  end if;
  if sitting.sitting_status = 'ended' then
    return sitting;
  end if;
  update public.tests set sitting_status = 'ended' where id = sitting.id returning * into sitting;
  return sitting;
end
$$;

create or replace function public.admin_set_code_status(p_test_id uuid, p_status text)
returns public.tests
language plpgsql
security definer
set search_path = ''
as $$
declare
  sitting public.tests;
begin
  perform schoolar_private.require_admin();
  if p_status not in ('active', 'locked', 'revoked') then
    raise exception 'invalid code status';
  end if;
  update public.tests
  set code_status = p_status
  where id = p_test_id
  returning * into sitting;
  if sitting.id is null then
    raise exception 'test was not found';
  end if;
  return sitting;
end
$$;

create or replace function public.admin_live_monitor(p_test_id uuid)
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
      select jsonb_agg(row_payload order by full_name)
      from (
        select
          coalesce(p.full_name, 'Tester') as full_name,
          jsonb_build_object(
            'attempt_id', a.id,
            'tester_id', a.tester_id,
            'tester_name', coalesce(p.full_name, 'Tester'),
            'current_section_key', a.current_section_key,
            'answered_count', (
              select coalesce(sum(
                case
                  when jsonb_typeof(section_answers.value -> 'responses') = 'object'
                    then (select count(*) from jsonb_object_keys(section_answers.value -> 'responses'))
                  when jsonb_typeof(section_answers.value) = 'object'
                    then (select count(*) from jsonb_object_keys(section_answers.value - 'flags'))
                  else 0
                end
              ), 0)
              from jsonb_each(a.answers) as section_answers
            ),
            'remaining_seconds', case
              when a.status = 'paused' then coalesce(a.paused_remaining_seconds, 0)
              when a.section_ends_at is null then null
              else greatest(0, floor(extract(epoch from (a.section_ends_at - now())))::integer)
            end,
            'last_heartbeat_at', a.last_heartbeat_at,
            'status', a.status
          ) as row_payload
        from public.test_attempts a
        join public.profiles p on p.id = a.tester_id
        where a.test_id = p_test_id
      ) listed
    ),
    '[]'::jsonb
  );
end
$$;

create or replace function public.admin_stats(
  p_test_id uuid,
  p_type text,
  p_from timestamptz,
  p_to timestamptz
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  sittings integer;
  attempts integer;
  completed integer;
  ielts_avg numeric;
  sat_avg numeric;
  ebrw_avg numeric;
  math_avg numeric;
  rows jsonb;
begin
  perform schoolar_private.require_admin();

  select count(*) into sittings
  from public.tests t
  where t.sitting_status in ('live', 'paused', 'ended')
    and (p_test_id is null or t.id = p_test_id)
    and (p_type is null or t.type = p_type)
    and (p_from is null or t.created_at >= p_from)
    and (p_to is null or t.created_at <= p_to);

  select
    count(*),
    count(*) filter (where a.status = 'submitted')
  into attempts, completed
  from public.test_attempts a
  join public.tests t on t.id = a.test_id
  where (p_test_id is null or t.id = p_test_id)
    and (p_type is null or t.type = p_type)
    and (p_from is null or a.created_at >= p_from)
    and (p_to is null or a.created_at <= p_to);

  select avg(a.total_score) into ielts_avg
  from public.test_attempts a
  join public.tests t on t.id = a.test_id
  where t.type = 'ielts'
    and a.status = 'submitted'
    and (p_test_id is null or t.id = p_test_id)
    and (p_type is null or p_type = 'ielts')
    and (p_from is null or a.created_at >= p_from)
    and (p_to is null or a.created_at <= p_to);

  select avg(a.total_score) into sat_avg
  from public.test_attempts a
  join public.tests t on t.id = a.test_id
  where t.type = 'sat'
    and a.status = 'submitted'
    and (p_test_id is null or t.id = p_test_id)
    and (p_type is null or p_type = 'sat')
    and (p_from is null or a.created_at >= p_from)
    and (p_to is null or a.created_at <= p_to);

  select avg(
    coalesce((a.section_scores -> 'ebrw_m1' ->> 'raw')::numeric, 0)
    + coalesce((a.section_scores -> 'ebrw_m2' ->> 'raw')::numeric, 0)
  ) into ebrw_avg
  from public.test_attempts a
  join public.tests t on t.id = a.test_id
  where t.type = 'sat'
    and a.status = 'submitted'
    and (p_test_id is null or t.id = p_test_id)
    and (p_type is null or p_type = 'sat')
    and (p_from is null or a.created_at >= p_from)
    and (p_to is null or a.created_at <= p_to);

  select avg(
    coalesce((a.section_scores -> 'math_m1' ->> 'raw')::numeric, 0)
    + coalesce((a.section_scores -> 'math_m2' ->> 'raw')::numeric, 0)
  ) into math_avg
  from public.test_attempts a
  join public.tests t on t.id = a.test_id
  where t.type = 'sat'
    and a.status = 'submitted'
    and (p_test_id is null or t.id = p_test_id)
    and (p_type is null or p_type = 'sat')
    and (p_from is null or a.created_at >= p_from)
    and (p_to is null or a.created_at <= p_to);

  select coalesce(jsonb_agg(row_payload order by created_at desc), '[]'::jsonb)
  into rows
  from (
    select
      a.created_at,
      jsonb_build_object(
        'attempt_id', a.id,
        'test_id', t.id,
        'title', t.title,
        'type', t.type,
        'tester_name', coalesce(p.full_name, 'Tester'),
        'status', a.status,
        'total_score', a.total_score,
        'section_scores', a.section_scores,
        'submitted_at', a.submitted_at,
        'created_at', a.created_at
      ) as row_payload
    from public.test_attempts a
    join public.tests t on t.id = a.test_id
    join public.profiles p on p.id = a.tester_id
    where (p_test_id is null or t.id = p_test_id)
      and (p_type is null or t.type = p_type)
      and (p_from is null or a.created_at >= p_from)
      and (p_to is null or a.created_at <= p_to)
  ) listed;

  return jsonb_build_object(
    'sittings', sittings,
    'attempts', attempts,
    'completion_rate', case when attempts = 0 then null else round((completed::numeric / attempts::numeric) * 100, 1) end,
    'ielts_average', ielts_avg,
    'sat_average', sat_avg,
    'sat_ebrw_average', ebrw_avg,
    'sat_math_average', math_avg,
    'results', rows
  );
end
$$;

create or replace function public.admin_get_writing_review(p_attempt_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  attempt public.test_attempts;
  sitting public.tests;
  tester_name text;
begin
  perform schoolar_private.require_admin();
  select * into attempt from public.test_attempts where id = p_attempt_id;
  if attempt.id is null then
    raise exception 'attempt was not found';
  end if;
  select * into sitting from public.tests where id = attempt.test_id;
  if sitting.type <> 'ielts' then
    raise exception 'writing review is only for IELTS';
  end if;
  select coalesce(full_name, 'Tester') into tester_name from public.profiles where id = attempt.tester_id;
  return jsonb_build_object(
    'attempt_id', attempt.id,
    'tester_name', tester_name,
    'title', sitting.title,
    'writing', coalesce(attempt.answers -> 'writing', '{}'::jsonb),
    'writing_score', coalesce(attempt.section_scores -> 'writing', '{}'::jsonb)
  );
end
$$;

create or replace function public.admin_set_writing_band(
  p_attempt_id uuid,
  p_task1 numeric,
  p_task2 numeric,
  p_band numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt public.test_attempts;
  sitting public.tests;
begin
  perform schoolar_private.require_admin();
  select * into attempt from public.test_attempts where id = p_attempt_id for update;
  if attempt.id is null then
    raise exception 'attempt was not found';
  end if;
  select * into sitting from public.tests where id = attempt.test_id;
  if sitting.type <> 'ielts' then
    raise exception 'writing bands are only for IELTS';
  end if;
  if p_band is null then
    raise exception 'writing band is required';
  end if;
  update public.test_attempts
  set section_scores = coalesce(section_scores, '{}'::jsonb) || jsonb_build_object(
    'writing',
    jsonb_build_object(
      'status', 'reviewed',
      'task1', p_task1,
      'task2', p_task2,
      'band', p_band
    )
  )
  where id = attempt.id
  returning * into attempt;
  return attempt.section_scores -> 'writing';
end
$$;

revoke all on function schoolar_private.require_admin() from public, anon, authenticated;
revoke all on function schoolar_private.generate_test_code() from public, anon, authenticated;
revoke all on function schoolar_private.score_attempt(uuid) from public, anon, authenticated;
revoke all on function schoolar_private.assert_code_open(public.tests) from public, anon, authenticated;
revoke all on function schoolar_private.upsert_section(uuid, text, integer, integer, jsonb, jsonb) from public, anon, authenticated;
revoke all on function schoolar_private.require_editable_test(public.tests) from public, anon, authenticated;

revoke all on function public.admin_save_ielts_test(uuid, jsonb) from public, anon;
revoke all on function public.admin_save_sat_test(uuid, jsonb) from public, anon;
revoke all on function public.admin_publish_test(uuid) from public, anon;
revoke all on function public.admin_start_test(uuid) from public, anon;
revoke all on function public.admin_pause_test(uuid) from public, anon;
revoke all on function public.admin_end_test(uuid) from public, anon;
revoke all on function public.admin_set_code_status(uuid, text) from public, anon;
revoke all on function public.admin_live_monitor(uuid) from public, anon;
revoke all on function public.admin_stats(uuid, text, timestamptz, timestamptz) from public, anon;
revoke all on function public.admin_get_writing_review(uuid) from public, anon;
revoke all on function public.admin_set_writing_band(uuid, numeric, numeric, numeric) from public, anon;

grant execute on function public.admin_save_ielts_test(uuid, jsonb) to authenticated;
grant execute on function public.admin_save_sat_test(uuid, jsonb) to authenticated;
grant execute on function public.admin_publish_test(uuid) to authenticated;
grant execute on function public.admin_start_test(uuid) to authenticated;
grant execute on function public.admin_pause_test(uuid) to authenticated;
grant execute on function public.admin_end_test(uuid) to authenticated;
grant execute on function public.admin_set_code_status(uuid, text) to authenticated;
grant execute on function public.admin_live_monitor(uuid) to authenticated;
grant execute on function public.admin_stats(uuid, text, timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_get_writing_review(uuid) to authenticated;
grant execute on function public.admin_set_writing_band(uuid, numeric, numeric, numeric) to authenticated;
