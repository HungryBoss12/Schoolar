-- The Click confirm RPC failed because the amount argument shadowed bookings.amount.

create or replace function public.confirm_click_payment(booking_id uuid, amount numeric)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  row public.bookings;
  requested_amount numeric := amount;
begin
  update public.bookings
     set status = 'confirmed',
         payment_method = 'click',
         payment_status = 'paid',
         lock_expires_at = null
   where id = booking_id
     and status = 'accepted'
     and public.bookings.amount = requested_amount
  returning * into row;
  if row.id is null then
    raise exception 'booking cannot be confirmed';
  end if;
  return row;
end
$$;

revoke all on function public.confirm_click_payment(uuid, numeric) from public, anon, authenticated;
grant execute on function public.confirm_click_payment(uuid, numeric) to service_role;
