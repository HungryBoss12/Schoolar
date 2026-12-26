-- Fix booking RPC ambiguity, payment authority, confirmed-tutor gates, chat integrity, and certificate review.

create or replace function schoolar_private.is_confirmed_tutor()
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
      and p.role = 'tutor'
      and p.tutor_status = 'confirmed'
      and p.is_banned = false
  )
$$;

revoke all on function schoolar_private.is_confirmed_tutor() from public, anon;
grant execute on function schoolar_private.is_confirmed_tutor() to authenticated;

create or replace function schoolar_private.slot_amount(
  p_tutor_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  rate numeric;
  weekly jsonb;
  day_key text;
  slot jsonb;
  hours numeric;
  local_start timestamp;
  local_end timestamp;
begin
  if p_end <= p_start then
    raise exception 'invalid slot';
  end if;
  if p_start < now() then
    raise exception 'invalid slot';
  end if;
  hours := extract(epoch from (p_end - p_start)) / 3600;
  if hours <= 0 or hours > 4 then
    raise exception 'invalid slot';
  end if;
  select t.hourly_rate, t.availability -> 'weekly'
    into rate, weekly
    from public.tutor_profiles t
   where t.user_id = p_tutor_id;
  if weekly is null or jsonb_typeof(weekly) <> 'object' then
    raise exception 'invalid slot';
  end if;
  local_start := p_start at time zone 'Asia/Tashkent';
  local_end := p_end at time zone 'Asia/Tashkent';
  day_key := lower(to_char(local_start, 'dy'));
  if not (weekly ? day_key) then
    raise exception 'invalid slot';
  end if;
  for slot in select value from jsonb_array_elements(weekly -> day_key)
  loop
    if (slot ->> 'start') is not null
       and (slot ->> 'end') is not null
       and local_start::time >= (slot ->> 'start')::time
       and local_end::time <= (slot ->> 'end')::time
       and local_start::date = local_end::date then
      return round(coalesce(rate, 0) * hours, 2);
    end if;
  end loop;
  raise exception 'invalid slot';
end
$$;

revoke all on function schoolar_private.slot_amount(uuid, timestamptz, timestamptz) from public, anon, authenticated;

drop function if exists public.lock_and_create_booking(uuid, timestamptz, timestamptz, text, text);
create function public.lock_and_create_booking(
  p_tutor_id uuid,
  p_slot_start timestamptz,
  p_slot_end timestamptz,
  p_location text,
  p_notes text
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
  rate numeric;
  created public.bookings;
  convo uuid;
begin
  perform public.expire_stale_booking_locks();
  if not schoolar_private.is_tutoring_user() then
    raise exception 'only students can book';
  end if;
  if not schoolar_private.tutor_is_public(p_tutor_id) then
    raise exception 'tutor is not available';
  end if;
  rate := schoolar_private.slot_amount(p_tutor_id, p_slot_start, p_slot_end);
  perform 1 from public.tutor_profiles where user_id = p_tutor_id for update;
  begin
    insert into public.bookings (
      student_id, tutor_id, slot_start, slot_end, location, notes,
      status, payment_status, amount, lock_expires_at
    ) values (
      uid, p_tutor_id, p_slot_start, p_slot_end, p_location, p_notes,
      'pending_tutor', 'unpaid', rate, now() + interval '15 minutes'
    )
    returning * into created;
  exception
    when exclusion_violation or deadlock_detected then
      raise exception 'slot_conflict';
  end;
  insert into public.conversations (student_id, tutor_id, booking_id)
  values (uid, p_tutor_id, created.id)
  on conflict (student_id, tutor_id)
  do update set booking_id = excluded.booking_id
  returning id into convo;
  insert into public.messages (conversation_id, sender_id, body)
  values (convo, uid, 'Booking request sent.');
  return created;
end
$$;

create or replace function public.tutor_accept_booking(booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
  row public.bookings;
begin
  perform public.expire_stale_booking_locks();
  update public.bookings
     set status = 'accepted',
         lock_expires_at = now() + interval '30 minutes'
   where id = booking_id
     and tutor_id = uid
     and status = 'pending_tutor'
     and schoolar_private.is_confirmed_tutor()
  returning * into row;
  if row.id is null then
    raise exception 'booking cannot be accepted';
  end if;
  return row;
end
$$;

create or replace function public.tutor_decline_booking(booking_id uuid, reason text)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
  row public.bookings;
  convo uuid;
begin
  update public.bookings
     set status = 'declined',
         cancel_reason = reason,
         payment_status = case when payment_status = 'paid' then 'refund_pending' else payment_status end,
         lock_expires_at = null
   where id = booking_id
     and tutor_id = uid
     and status in ('pending_tutor', 'accepted')
     and schoolar_private.is_confirmed_tutor()
  returning * into row;
  if row.id is null then
    raise exception 'booking cannot be declined';
  end if;
  select c.id into convo
    from public.conversations c
   where c.student_id = row.student_id
     and c.tutor_id = row.tutor_id;
  if convo is not null then
    insert into public.messages (conversation_id, sender_id, body)
    values (convo, uid, 'Booking declined' || case when reason is null or reason = '' then '.' else ': ' || reason end);
  end if;
  return row;
end
$$;

create or replace function public.confirm_booking_payment(booking_id uuid, method text)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
  row public.bookings;
begin
  if method <> 'other' then
    raise exception 'click payments must be confirmed by the payment provider';
  end if;
  update public.bookings
     set status = 'confirmed',
         payment_method = 'other',
         payment_status = case
           when payment_status = 'refund_pending' then 'refund_pending'
           else 'unpaid'
         end,
         lock_expires_at = null
   where id = booking_id
     and student_id = uid
     and status = 'accepted'
     and schoolar_private.is_tutoring_user()
  returning * into row;
  if row.id is null then
    raise exception 'booking cannot be confirmed';
  end if;
  return row;
end
$$;

drop function if exists public.confirm_click_payment(uuid);
create function public.confirm_click_payment(booking_id uuid, amount numeric)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  row public.bookings;
begin
  update public.bookings
     set status = 'confirmed',
         payment_method = 'click',
         payment_status = 'paid',
         lock_expires_at = null
   where id = booking_id
     and status = 'accepted'
     and public.bookings.amount = amount
  returning * into row;
  if row.id is null then
    raise exception 'booking cannot be confirmed';
  end if;
  return row;
end
$$;

create or replace function public.cancel_booking(booking_id uuid, reason text)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
  row public.bookings;
begin
  update public.bookings
     set status = 'cancelled',
         cancel_reason = reason,
         payment_status = case
           when payment_status = 'paid' and payment_method = 'click' then 'refund_pending'
           else payment_status
         end,
         lock_expires_at = null
   where id = booking_id
     and status in ('pending_tutor', 'accepted', 'confirmed')
     and (student_id = uid or tutor_id = uid)
  returning * into row;
  if row.id is null then
    raise exception 'booking cannot be cancelled';
  end if;
  return row;
end
$$;

drop function if exists public.reschedule_booking(uuid, timestamptz, timestamptz);
create function public.reschedule_booking(
  p_booking_id uuid,
  p_new_start timestamptz,
  p_new_end timestamptz
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := schoolar_private.require_uid();
  row public.bookings;
  rate numeric;
begin
  perform public.expire_stale_booking_locks();
  select * into row
    from public.bookings
   where id = p_booking_id
     and student_id = uid
     and status = 'confirmed'
     and schoolar_private.is_tutoring_user();
  if row.id is null then
    raise exception 'booking cannot be rescheduled';
  end if;
  rate := schoolar_private.slot_amount(row.tutor_id, p_new_start, p_new_end);
  perform 1 from public.tutor_profiles where user_id = row.tutor_id for update;
  begin
    update public.bookings
       set slot_start = p_new_start,
           slot_end = p_new_end,
           amount = rate,
           status = 'pending_tutor',
           payment_method = null,
           payment_status = case
             when payment_status in ('paid', 'refund_pending') then 'refund_pending'
             else 'unpaid'
           end,
           lock_expires_at = now() + interval '15 minutes'
     where id = p_booking_id
    returning * into row;
  exception
    when exclusion_violation or deadlock_detected then
      raise exception 'slot_conflict';
  end;
  return row;
end
$$;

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
     and not schoolar_private.is_admin() then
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

drop policy if exists conversations_select_participant on public.conversations;
drop policy if exists conversations_insert_participant on public.conversations;
drop policy if exists messages_select_participant on public.messages;
drop policy if exists messages_insert_participant on public.messages;
drop policy if exists messages_update_participant on public.messages;

create policy conversations_select_participant
  on public.conversations for select to authenticated
  using (
    (select schoolar_private.is_banned()) = false
    and (
      ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = student_id)
      or ((select schoolar_private.is_confirmed_tutor()) and (select auth.uid()) = tutor_id)
      or (select schoolar_private.is_admin())
    )
  );

create policy conversations_insert_participant
  on public.conversations for insert to authenticated
  with check (
    (select schoolar_private.is_banned()) = false
    and booking_id is not null
    and exists (
      select 1
      from public.bookings b
      where b.id = booking_id
        and b.student_id = conversations.student_id
        and b.tutor_id = conversations.tutor_id
    )
    and (
      (
        (select schoolar_private.is_tutoring_user())
        and (select auth.uid()) = student_id
        and (select schoolar_private.tutor_is_public(tutor_id))
      )
      or (
        (select schoolar_private.is_confirmed_tutor())
        and (select auth.uid()) = tutor_id
      )
    )
  );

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
          or (select schoolar_private.is_admin())
        )
    )
  );

create policy messages_insert_participant
  on public.messages for insert to authenticated
  with check (
    (select auth.uid()) = sender_id
    and (select schoolar_private.is_banned()) = false
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (
          ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = c.student_id)
          or ((select schoolar_private.is_confirmed_tutor()) and (select auth.uid()) = c.tutor_id)
        )
    )
  );

create policy messages_update_read_at
  on public.messages for update to authenticated
  using (
    (select auth.uid()) <> sender_id
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (select schoolar_private.is_banned()) = false
        and (
          ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = c.student_id)
          or ((select schoolar_private.is_confirmed_tutor()) and (select auth.uid()) = c.tutor_id)
        )
    )
  )
  with check (
    (select auth.uid()) <> sender_id
  );

create or replace function schoolar_private.protect_message_edit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.sender_id is distinct from old.sender_id
     or new.body is distinct from old.body
     or new.created_at is distinct from old.created_at then
    raise exception 'messages cannot be rewritten';
  end if;
  return new;
end
$$;

drop trigger if exists messages_protect_edit on public.messages;
create trigger messages_protect_edit
  before update on public.messages
  for each row execute function schoolar_private.protect_message_edit();

drop policy if exists tutor_certificates_delete_own on public.tutor_certificates;
create policy tutor_certificates_delete_own
  on public.tutor_certificates for delete to authenticated
  using (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.is_active_tutor())
  );

create or replace function schoolar_private.review_certificate_file()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.bucket_id = 'tutor-certificates'
     and (select auth.uid()) is not null
     and not schoolar_private.is_admin() then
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

drop trigger if exists storage_certificate_review on storage.objects;
create trigger storage_certificate_review
  after update on storage.objects
  for each row execute function schoolar_private.review_certificate_file();

revoke all on function schoolar_private.protect_message_edit() from public, anon, authenticated;
revoke all on function schoolar_private.review_certificate_file() from public, anon, authenticated;

revoke all on function public.lock_and_create_booking(uuid, timestamptz, timestamptz, text, text) from public, anon;
revoke all on function public.confirm_click_payment(uuid, numeric) from public, anon, authenticated;
revoke all on function public.reschedule_booking(uuid, timestamptz, timestamptz) from public, anon;
revoke all on function public.expire_stale_booking_locks() from public, anon;

grant execute on function public.lock_and_create_booking(uuid, timestamptz, timestamptz, text, text) to authenticated;
grant execute on function public.confirm_click_payment(uuid, numeric) to service_role;
grant execute on function public.reschedule_booking(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.expire_stale_booking_locks() to authenticated;
