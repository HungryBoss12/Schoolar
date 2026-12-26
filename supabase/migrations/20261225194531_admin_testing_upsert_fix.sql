-- Fix ambiguous section_id in admin section upsert.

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

revoke all on function schoolar_private.upsert_section(uuid, text, integer, integer, jsonb, jsonb) from public, anon, authenticated;
