-- Tutors can rename their own certificates. Review status stays locked by trigger.

drop policy if exists tutor_certificates_update_own on public.tutor_certificates;
create policy tutor_certificates_update_own
  on public.tutor_certificates for update to authenticated
  using (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.is_active_tutor())
  )
  with check (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.is_active_tutor())
  );
