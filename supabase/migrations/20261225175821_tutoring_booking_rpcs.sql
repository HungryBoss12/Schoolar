-- Atomic booking RPCs, certificate visibility, and published tutor profile edits.

drop policy if exists tutor_profiles_update_own on public.tutor_profiles;
create policy tutor_profiles_update_own
  on public.tutor_profiles for update to authenticated
  using (
    (select auth.uid()) = user_id
    and (select schoolar_private.is_active_tutor())
  )
  with check (
    (select auth.uid()) = user_id
    and (select schoolar_private.is_active_tutor())
  );

create policy tutor_certificates_select_public_approved
  on public.tutor_certificates for select to authenticated
  using (
    status = 'approved'
    and (select schoolar_private.is_tutoring_user())
    and (select schoolar_private.tutor_is_public(tutor_id))
  );

create or replace function schoolar_private.protect_certificate_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or schoolar_private.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.review_note := null;
    return new;
  end if;
  if new.tutor_id is distinct from old.tutor_id then
    raise exception 'tutors cannot review certificates';
  end if;
  new.status := 'pending';
  new.review_note := null;
  return new;
end
$$;

create or replace function schoolar_private.queue_certificate_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or schoolar_private.is_admin() then
    return new;
  end if;
  insert into public.tutor_review_submissions (tutor_id, submission_type, status)
  values (new.tutor_id, 'certificate_update', 'pending');
  return new;
end
$$;

drop trigger if exists tutor_certificates_queue_review on public.tutor_certificates;
create trigger tutor_certificates_queue_review
  after insert or update on public.tutor_certificates
  for each row execute function schoolar_private.queue_certificate_review();

revoke insert, update on table public.bookings from authenticated;

create or replace function schoolar_private.require_uid()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if schoolar_private.is_banned() then
    raise exception 'account is banned';
  end if;
  return uid;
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
  update public.bookings
     set status = 'cancelled',
         cancel_reason = coalesce(cancel_reason, 'lock expired')
   where status = 'pending_tutor'
     and lock_expires_at is not null
     and lock_expires_at < now();
  get diagnostics changed = row_count;
  return changed;
end
$$;

create or replace function public.lock_and_create_booking(
  tutor_id uuid,
  slot_start timestamptz,
  slot_end timestamptz,
  location text,
  notes text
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
  if not schoolar_private.tutor_is_public(tutor_id) then
    raise exception 'tutor is not available';
  end if;
  if slot_end <= slot_start then
    raise exception 'invalid slot';
  end if;
  select t.hourly_rate into rate
    from public.tutor_profiles t
   where t.user_id = tutor_id;
  begin
    insert into public.bookings (
      student_id, tutor_id, slot_start, slot_end, location, notes,
      status, payment_status, amount, lock_expires_at
    ) values (
      uid, tutor_id, slot_start, slot_end, location, notes,
      'pending_tutor', 'unpaid', rate, now() + interval '15 minutes'
    )
    returning * into created;
  exception
    when exclusion_violation then
      raise exception 'slot_conflict';
  end;
  insert into public.conversations (student_id, tutor_id, booking_id)
  values (uid, tutor_id, created.id)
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
         lock_expires_at = null
   where id = booking_id
     and tutor_id = uid
     and status = 'pending_tutor'
     and schoolar_private.is_active_tutor()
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
     and status = 'pending_tutor'
     and schoolar_private.is_active_tutor()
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
  if method not in ('click', 'other') then
    raise exception 'invalid payment method';
  end if;
  update public.bookings
     set status = 'confirmed',
         payment_method = method,
         payment_status = case when method = 'click' then 'paid' else 'unpaid' end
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

create or replace function public.confirm_click_payment(booking_id uuid)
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
         payment_status = 'paid'
   where id = booking_id
     and status = 'accepted'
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
         end
   where id = booking_id
     and status = 'confirmed'
     and (student_id = uid or tutor_id = uid)
  returning * into row;
  if row.id is null then
    raise exception 'booking cannot be cancelled';
  end if;
  return row;
end
$$;

create or replace function public.reschedule_booking(
  booking_id uuid,
  new_start timestamptz,
  new_end timestamptz
)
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
  if new_end <= new_start then
    raise exception 'invalid slot';
  end if;
  begin
    update public.bookings
       set slot_start = new_start,
           slot_end = new_end,
           status = 'pending_tutor',
           payment_method = null,
           payment_status = case when payment_status = 'paid' then 'refund_pending' else 'unpaid' end,
           lock_expires_at = now() + interval '15 minutes'
     where id = booking_id
       and student_id = uid
       and status = 'confirmed'
       and schoolar_private.is_tutoring_user()
    returning * into row;
  exception
    when exclusion_violation then
      raise exception 'slot_conflict';
  end;
  if row.id is null then
    raise exception 'booking cannot be rescheduled';
  end if;
  return row;
end
$$;

revoke all on function schoolar_private.require_uid() from public, anon, authenticated;
revoke all on function schoolar_private.queue_certificate_review() from public, anon, authenticated;
revoke all on function public.expire_stale_booking_locks() from public, anon;
revoke all on function public.lock_and_create_booking(uuid, timestamptz, timestamptz, text, text) from public, anon;
revoke all on function public.tutor_accept_booking(uuid) from public, anon;
revoke all on function public.tutor_decline_booking(uuid, text) from public, anon;
revoke all on function public.confirm_booking_payment(uuid, text) from public, anon;
revoke all on function public.confirm_click_payment(uuid) from public, anon, authenticated;
revoke all on function public.cancel_booking(uuid, text) from public, anon;
revoke all on function public.reschedule_booking(uuid, timestamptz, timestamptz) from public, anon;

grant execute on function public.expire_stale_booking_locks() to authenticated;
grant execute on function public.lock_and_create_booking(uuid, timestamptz, timestamptz, text, text) to authenticated;
grant execute on function public.tutor_accept_booking(uuid) to authenticated;
grant execute on function public.tutor_decline_booking(uuid, text) to authenticated;
grant execute on function public.confirm_booking_payment(uuid, text) to authenticated;
grant execute on function public.confirm_click_payment(uuid) to service_role;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
grant execute on function public.reschedule_booking(uuid, timestamptz, timestamptz) to authenticated;
