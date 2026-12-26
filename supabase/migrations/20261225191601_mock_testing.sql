-- Mock testing: IELTS/SAT sittings, isolated answer keys, tester RPCs, and RLS.

create table public.tests (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('ielts', 'sat')),
  title text not null,
  description text,
  details jsonb not null default '{}'::jsonb,
  test_code text not null unique,
  code_status text not null default 'active' check (code_status in ('active', 'locked', 'revoked')),
  sitting_status text not null default 'draft' check (
    sitting_status in ('draft', 'scheduled', 'live', 'paused', 'ended')
  ),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.test_sections (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests (id) on delete cascade,
  section_key text not null check (
    section_key in ('listening', 'reading', 'writing', 'ebrw_m1', 'ebrw_m2', 'math_m1', 'math_m2')
  ),
  order_index integer not null,
  duration_seconds integer not null check (duration_seconds > 0),
  payload jsonb not null default '{}'::jsonb,
  unique (test_id, section_key),
  unique (test_id, order_index)
);

create table public.test_answer_keys (
  section_id uuid primary key references public.test_sections (id) on delete cascade,
  answer_key jsonb not null default '{}'::jsonb
);

create table public.test_attempts (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests (id) on delete cascade,
  tester_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'in_progress' check (
    status in ('in_progress', 'paused', 'submitted', 'force_ended')
  ),
  current_section_key text,
  section_started_at timestamptz,
  section_ends_at timestamptz,
  answers jsonb not null default '{}'::jsonb,
  section_scores jsonb not null default '{}'::jsonb,
  total_score numeric,
  submitted_at timestamptz,
  last_heartbeat_at timestamptz,
  paused_remaining_seconds integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (test_id, tester_id)
);

create index tests_created_by_idx on public.tests (created_by);
create index test_sections_test_id_idx on public.test_sections (test_id);
create index test_attempts_tester_id_idx on public.test_attempts (tester_id);
create index test_attempts_test_id_idx on public.test_attempts (test_id);

create trigger tests_touch_updated_at
  before update on public.tests
  for each row execute function schoolar_private.touch_updated_at();
create trigger test_attempts_touch_updated_at
  before update on public.test_attempts
  for each row execute function schoolar_private.touch_updated_at();

create or replace function schoolar_private.is_tester()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'tester'
      and p.is_banned = false
  )
$$;

create or replace function schoolar_private.require_tester()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
begin
  if not schoolar_private.is_tester() then
    raise exception 'only testers can use mock tests';
  end if;
  return uid;
end
$$;

create or replace function schoolar_private.section_sequence(p_type text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_type
    when 'ielts' then array['listening', 'reading', 'writing']
    when 'sat' then array['ebrw_m1', 'ebrw_m2', 'math_m1', 'math_m2']
    else array[]::text[]
  end
$$;

create or replace function schoolar_private.sanitize_section(p_section_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', s.id,
    'section_key', s.section_key,
    'order_index', s.order_index,
    'duration_seconds', s.duration_seconds,
    'payload', s.payload
  )
  from public.test_sections s
  where s.id = p_section_id
$$;

create or replace function schoolar_private.normalize_answer(p_value jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(btrim(coalesce(
    case jsonb_typeof(p_value)
      when 'string' then p_value #>> '{}'
      when 'number' then p_value #>> '{}'
      when 'boolean' then p_value #>> '{}'
      else p_value::text
    end,
    ''
  )))
$$;

create or replace function schoolar_private.section_responses(p_section_answers jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when p_section_answers is null then '{}'::jsonb
    when jsonb_typeof(p_section_answers) <> 'object' then '{}'::jsonb
    when p_section_answers ? 'responses' then coalesce(p_section_answers -> 'responses', '{}'::jsonb)
    else p_section_answers - 'flags'
  end
$$;

create or replace function schoolar_private.score_objective(p_answers jsonb, p_key jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  responses jsonb := schoolar_private.section_responses(p_answers);
  keys jsonb := case
    when p_key is null then '{}'::jsonb
    when p_key ? 'responses' then coalesce(p_key -> 'responses', '{}'::jsonb)
    else p_key
  end;
  item record;
  given text;
  expected jsonb;
  matched boolean;
  correct integer := 0;
  total integer := 0;
begin
  for item in select key, value from jsonb_each(keys)
  loop
    total := total + 1;
    given := schoolar_private.normalize_answer(responses -> item.key);
    expected := item.value;
    matched := false;
    if jsonb_typeof(expected) = 'array' then
      matched := exists (
        select 1
        from jsonb_array_elements(expected) alt
        where schoolar_private.normalize_answer(alt) = given
      );
    else
      matched := schoolar_private.normalize_answer(expected) = given and given <> '';
    end if;
    if matched then
      correct := correct + 1;
    end if;
  end loop;
  return jsonb_build_object('correct', correct, 'total', total, 'raw', correct);
end
$$;

create or replace function schoolar_private.attempt_session_payload(p_attempt public.test_attempts)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  sitting public.tests;
  section public.test_sections;
  payload jsonb;
begin
  select * into sitting from public.tests where id = p_attempt.test_id;
  if p_attempt.current_section_key is not null then
    select * into section
    from public.test_sections
    where test_id = p_attempt.test_id
      and section_key = p_attempt.current_section_key;
  end if;
  payload := jsonb_build_object(
    'attempt_id', p_attempt.id,
    'status', p_attempt.status,
    'sitting_status', sitting.sitting_status,
    'code_status', sitting.code_status,
    'current_section_key', p_attempt.current_section_key,
    'section_started_at', p_attempt.section_started_at,
    'section_ends_at', p_attempt.section_ends_at,
    'answers', p_attempt.answers,
    'section_scores', p_attempt.section_scores,
    'total_score', p_attempt.total_score,
    'submitted_at', p_attempt.submitted_at,
    'test', jsonb_build_object(
      'id', sitting.id,
      'type', sitting.type,
      'title', sitting.title,
      'description', sitting.description,
      'details', sitting.details
    ),
    'section', case
      when section.id is null then null
      else schoolar_private.sanitize_section(section.id)
    end
  );
  return payload;
end
$$;

create or replace function schoolar_private.sync_sitting_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
    update public.test_attempts
    set status = 'force_ended'
    where test_id = new.id
      and status in ('in_progress', 'paused');
  end if;

  return new;
end
$$;

create trigger tests_sync_sitting_status
  after update of sitting_status on public.tests
  for each row execute function schoolar_private.sync_sitting_status();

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

  select * into attempt
  from public.test_attempts
  where test_id = sitting.id
    and tester_id = uid
  for update;

  if attempt.id is not null and attempt.status in ('submitted', 'force_ended') then
    return schoolar_private.attempt_session_payload(attempt);
  end if;

  if sitting.code_status <> 'active' then
    raise exception 'this test code is not active';
  end if;
  if sitting.sitting_status <> 'live' then
    raise exception 'this sitting is not live';
  end if;

  sequence := schoolar_private.section_sequence(sitting.type);
  if coalesce(array_length(sequence, 1), 0) = 0 then
    raise exception 'unsupported test type';
  end if;

  if attempt.id is null then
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
  elsif attempt.status = 'paused' then
    raise exception 'this sitting is paused';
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
  if sitting.sitting_status = 'live' and attempt.status = 'in_progress' then
    update public.test_attempts
    set last_heartbeat_at = now()
    where id = attempt.id
    returning * into attempt;
  end if;

  return schoolar_private.attempt_session_payload(attempt);
end
$$;

create or replace function public.list_my_attempts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_tester();
begin
  return coalesce(
    (
      select jsonb_agg(row_payload order by created_at desc)
      from (
        select
          a.created_at,
          jsonb_build_object(
            'id', a.id,
            'test_id', a.test_id,
            'status', a.status,
            'current_section_key', a.current_section_key,
            'section_scores', a.section_scores,
            'total_score', a.total_score,
            'submitted_at', a.submitted_at,
            'created_at', a.created_at,
            'title', t.title,
            'type', t.type,
            'sitting_status', t.sitting_status
          ) as row_payload
        from public.test_attempts a
        join public.tests t on t.id = a.test_id
        where a.tester_id = uid
      ) listed
    ),
    '[]'::jsonb
  );
end
$$;

revoke all on function schoolar_private.is_tester() from public, anon;
revoke all on function schoolar_private.require_tester() from public, anon, authenticated;
revoke all on function schoolar_private.section_sequence(text) from public, anon, authenticated;
revoke all on function schoolar_private.sanitize_section(uuid) from public, anon, authenticated;
revoke all on function schoolar_private.normalize_answer(jsonb) from public, anon, authenticated;
revoke all on function schoolar_private.section_responses(jsonb) from public, anon, authenticated;
revoke all on function schoolar_private.score_objective(jsonb, jsonb) from public, anon, authenticated;
revoke all on function schoolar_private.attempt_session_payload(public.test_attempts) from public, anon, authenticated;
revoke all on function schoolar_private.sync_sitting_status() from public, anon, authenticated;

grant execute on function schoolar_private.is_tester() to authenticated;

revoke all on function public.enter_test_by_code(text) from public, anon;
revoke all on function public.save_attempt_answers(uuid, text, jsonb) from public, anon;
revoke all on function public.advance_or_submit_section(uuid, text) from public, anon;
revoke all on function public.get_attempt_session(uuid) from public, anon;
revoke all on function public.list_my_attempts() from public, anon;

grant execute on function public.enter_test_by_code(text) to authenticated;
grant execute on function public.save_attempt_answers(uuid, text, jsonb) to authenticated;
grant execute on function public.advance_or_submit_section(uuid, text) to authenticated;
grant execute on function public.get_attempt_session(uuid) to authenticated;
grant execute on function public.list_my_attempts() to authenticated;

alter table public.tests enable row level security;
alter table public.test_sections enable row level security;
alter table public.test_answer_keys enable row level security;
alter table public.test_attempts enable row level security;

revoke all on table public.tests from public, anon, authenticated;
revoke all on table public.test_sections from public, anon, authenticated;
revoke all on table public.test_answer_keys from public, anon, authenticated;
revoke all on table public.test_attempts from public, anon, authenticated;

grant select, insert, update, delete on table public.tests to authenticated;
grant select, insert, update, delete on table public.test_sections to authenticated;
grant select, insert, update, delete on table public.test_answer_keys to authenticated;
grant select on table public.test_attempts to authenticated;

grant select, insert, update, delete on table public.tests to service_role;
grant select, insert, update, delete on table public.test_sections to service_role;
grant select, insert, update, delete on table public.test_answer_keys to service_role;
grant select, insert, update, delete on table public.test_attempts to service_role;

create policy tests_admin_all
  on public.tests for all to authenticated
  using ((select schoolar_private.is_admin()))
  with check ((select schoolar_private.is_admin()));

create policy test_sections_admin_all
  on public.test_sections for all to authenticated
  using ((select schoolar_private.is_admin()))
  with check ((select schoolar_private.is_admin()));

create policy test_answer_keys_admin_all
  on public.test_answer_keys for all to authenticated
  using ((select schoolar_private.is_admin()))
  with check ((select schoolar_private.is_admin()));

create policy test_attempts_select_own
  on public.test_attempts for select to authenticated
  using (
    (select schoolar_private.is_tester())
    and (select auth.uid()) = tester_id
  );

create policy test_attempts_select_admin
  on public.test_attempts for select to authenticated
  using ((select schoolar_private.is_admin()));
