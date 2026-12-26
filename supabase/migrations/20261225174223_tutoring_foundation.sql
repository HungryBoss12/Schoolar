-- Tutoring foundation: profiles, tutor review loop, bookings, chat tables, RLS.
-- Existing public.users / schoolar_sync objects stay in place.

create extension if not exists btree_gist;

create or replace function schoolar_private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'tester', 'tutor', 'admin')),
  tutor_status text check (tutor_status in ('unconfirmed', 'confirmed')),
  full_name text,
  avatar_url text,
  bio text,
  contact_details jsonb not null default '{}'::jsonb,
  subjects text[] not null default '{}'::text[],
  is_banned boolean not null default false,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_tutor_status_role check (
    (role = 'tutor' and tutor_status is not null)
    or (role <> 'tutor' and tutor_status is null)
  )
);

create table public.tutor_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  teaching_subjects text[] not null default '{}'::text[],
  hourly_rate numeric,
  currency text not null default 'UZS',
  availability jsonb not null default '{}'::jsonb,
  misc_details jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  last_submitted_at timestamptz
);

create table public.tutor_certificates (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  file_url text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tutor_review_submissions (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.profiles (id) on delete cascade,
  submission_type text not null check (submission_type in ('onboarding', 'reapply', 'certificate_update')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_reason text,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.app_settings (
  key text primary key,
  value jsonb not null
);

insert into public.app_settings (key, value)
values ('tutor_reapply_cooldown_hours', '24'::jsonb);

create table public.tutor_likes (
  student_id uuid not null references public.profiles (id) on delete cascade,
  tutor_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, tutor_id),
  constraint tutor_likes_not_self check (student_id <> tutor_id)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  tutor_id uuid not null references public.profiles (id) on delete cascade,
  slot_start timestamptz not null,
  slot_end timestamptz not null,
  location text,
  notes text,
  status text not null default 'pending_tutor' check (
    status in ('pending_tutor', 'accepted', 'declined', 'confirmed', 'cancelled', 'rescheduled', 'completed')
  ),
  payment_method text check (payment_method in ('click', 'other')),
  payment_status text not null default 'unpaid' check (
    payment_status in ('unpaid', 'paid', 'refund_pending', 'refunded')
  ),
  amount numeric,
  lock_expires_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_slot_order check (slot_end > slot_start),
  constraint bookings_not_self check (student_id <> tutor_id)
);

alter table public.bookings
  add constraint bookings_no_active_overlap
  exclude using gist (
    tutor_id with =,
    tstzrange(slot_start, slot_end, '[)') with &&
  )
  where (status in ('pending_tutor', 'accepted', 'confirmed'));

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  tutor_id uuid not null references public.profiles (id) on delete cascade,
  booking_id uuid references public.bookings (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint conversations_not_self check (student_id <> tutor_id),
  unique (student_id, tutor_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index tutor_certificates_tutor_id_idx on public.tutor_certificates (tutor_id);
create index tutor_review_submissions_tutor_id_idx on public.tutor_review_submissions (tutor_id, created_at desc);
create index tutor_review_submissions_reviewed_by_idx on public.tutor_review_submissions (reviewed_by);
create index tutor_likes_tutor_id_idx on public.tutor_likes (tutor_id);
create index bookings_student_id_idx on public.bookings (student_id);
create index bookings_tutor_id_idx on public.bookings (tutor_id);
create index conversations_student_id_idx on public.conversations (student_id);
create index conversations_tutor_id_idx on public.conversations (tutor_id);
create index conversations_booking_id_idx on public.conversations (booking_id);
create index messages_conversation_id_idx on public.messages (conversation_id, created_at);
create index messages_sender_id_idx on public.messages (sender_id);
create index profiles_published_tutors_idx on public.profiles (id)
  where role = 'tutor' and tutor_status = 'confirmed' and is_banned = false;
create index tutor_profiles_published_idx on public.tutor_profiles (user_id)
  where published = true;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function schoolar_private.touch_updated_at();
create trigger tutor_certificates_touch_updated_at
  before update on public.tutor_certificates
  for each row execute function schoolar_private.touch_updated_at();
create trigger bookings_touch_updated_at
  before update on public.bookings
  for each row execute function schoolar_private.touch_updated_at();

create or replace function schoolar_private.current_profile()
returns public.profiles
language sql
stable
security definer
set search_path = ''
as $$
  select p.*
  from public.profiles p
  where p.id = (select auth.uid())
$$;

create or replace function schoolar_private.current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
$$;

create or replace function schoolar_private.is_banned()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_banned from public.profiles p where p.id = (select auth.uid())),
    true
  )
$$;

create or replace function schoolar_private.is_admin()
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
      and p.role = 'admin'
      and p.is_banned = false
  )
$$;

create or replace function schoolar_private.is_tutoring_user()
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
      and p.role = 'user'
      and p.is_banned = false
  )
$$;

create or replace function schoolar_private.is_active_tutor()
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
      and p.is_banned = false
  )
$$;

create or replace function schoolar_private.tutor_is_public(tutor uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.tutor_profiles t on t.user_id = p.id
    where p.id = tutor
      and p.role = 'tutor'
      and p.tutor_status = 'confirmed'
      and p.is_banned = false
      and t.published = true
  )
$$;

create or replace function schoolar_private.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if schoolar_private.is_admin() then
    return new;
  end if;
  if new.id is distinct from old.id
     or new.role is distinct from old.role
     or new.is_banned is distinct from old.is_banned then
    raise exception 'protected profile fields cannot be changed';
  end if;
  if new.tutor_status is distinct from old.tutor_status
     and new.tutor_status is distinct from 'unconfirmed' then
    raise exception 'tutors cannot confirm themselves';
  end if;
  if old.role <> 'tutor' and new.tutor_status is not null then
    raise exception 'only tutors have tutor_status';
  end if;
  return new;
end
$$;

create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function schoolar_private.protect_profile_columns();

create or replace function schoolar_private.protect_tutor_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or schoolar_private.is_admin() then
    return new;
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'tutor profile owner cannot change';
  end if;
  if new.published is true and old.published is not true then
    raise exception 'tutors cannot publish themselves';
  end if;
  return new;
end
$$;

create trigger tutor_profiles_protect_columns
  before update on public.tutor_profiles
  for each row execute function schoolar_private.protect_tutor_profile_columns();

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
  if new.status is distinct from old.status
     or new.review_note is distinct from old.review_note
     or new.tutor_id is distinct from old.tutor_id then
    raise exception 'tutors cannot review certificates';
  end if;
  return new;
end
$$;

create trigger tutor_certificates_protect_review
  before insert or update on public.tutor_certificates
  for each row execute function schoolar_private.protect_certificate_review();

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
  if schoolar_private.is_admin() then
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
  update public.tutor_profiles
     set last_submitted_at = now()
   where user_id = new.tutor_id;
  return new;
end
$$;

create trigger tutor_review_submissions_enforce
  before insert or update on public.tutor_review_submissions
  for each row execute function schoolar_private.enforce_review_submission();

revoke all on function schoolar_private.touch_updated_at() from public, anon, authenticated;
revoke all on function schoolar_private.current_profile() from public, anon;
revoke all on function schoolar_private.current_role() from public, anon;
revoke all on function schoolar_private.is_banned() from public, anon;
revoke all on function schoolar_private.is_admin() from public, anon;
revoke all on function schoolar_private.is_tutoring_user() from public, anon;
revoke all on function schoolar_private.is_active_tutor() from public, anon;
revoke all on function schoolar_private.tutor_is_public(uuid) from public, anon;
revoke all on function schoolar_private.protect_profile_columns() from public, anon, authenticated;
revoke all on function schoolar_private.protect_tutor_profile_columns() from public, anon, authenticated;
revoke all on function schoolar_private.protect_certificate_review() from public, anon, authenticated;
revoke all on function schoolar_private.enforce_review_submission() from public, anon, authenticated;

grant usage on schema schoolar_private to authenticated;

grant execute on function schoolar_private.current_profile() to authenticated;
grant execute on function schoolar_private.current_role() to authenticated;
grant execute on function schoolar_private.is_banned() to authenticated;
grant execute on function schoolar_private.is_admin() to authenticated;
grant execute on function schoolar_private.is_tutoring_user() to authenticated;
grant execute on function schoolar_private.is_active_tutor() to authenticated;
grant execute on function schoolar_private.tutor_is_public(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.tutor_profiles enable row level security;
alter table public.tutor_certificates enable row level security;
alter table public.tutor_review_submissions enable row level security;
alter table public.app_settings enable row level security;
alter table public.tutor_likes enable row level security;
alter table public.bookings enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

revoke all on table public.profiles from public, anon, authenticated;
revoke all on table public.tutor_profiles from public, anon, authenticated;
revoke all on table public.tutor_certificates from public, anon, authenticated;
revoke all on table public.tutor_review_submissions from public, anon, authenticated;
revoke all on table public.app_settings from public, anon, authenticated;
revoke all on table public.tutor_likes from public, anon, authenticated;
revoke all on table public.bookings from public, anon, authenticated;
revoke all on table public.conversations from public, anon, authenticated;
revoke all on table public.messages from public, anon, authenticated;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update on table public.tutor_profiles to authenticated;
grant select, insert, update, delete on table public.tutor_certificates to authenticated;
grant select, insert, update on table public.tutor_review_submissions to authenticated;
grant select on table public.app_settings to authenticated;
grant select, insert, delete on table public.tutor_likes to authenticated;
grant select, insert, update on table public.bookings to authenticated;
grant select, insert, update on table public.conversations to authenticated;
grant select, insert, update on table public.messages to authenticated;

grant select, insert, update, delete on table public.profiles to service_role;
grant select, insert, update, delete on table public.tutor_profiles to service_role;
grant select, insert, update, delete on table public.tutor_certificates to service_role;
grant select, insert, update, delete on table public.tutor_review_submissions to service_role;
grant select, insert, update, delete on table public.app_settings to service_role;
grant select, insert, update, delete on table public.tutor_likes to service_role;
grant select, insert, update, delete on table public.bookings to service_role;
grant select, insert, update, delete on table public.conversations to service_role;
grant select, insert, update, delete on table public.messages to service_role;

-- profiles
create policy profiles_select_own
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy profiles_select_public_tutors
  on public.profiles for select to authenticated
  using (
    (select schoolar_private.is_tutoring_user())
    and (select schoolar_private.tutor_is_public(id))
  );

create policy profiles_select_admin
  on public.profiles for select to authenticated
  using ((select schoolar_private.is_admin()));

create policy profiles_insert_self
  on public.profiles for insert to authenticated
  with check (
    (select auth.uid()) = id
    and role in ('user', 'tutor')
    and is_banned = false
    and onboarding_completed = false
    and (
      (role = 'user' and tutor_status is null)
      or (role = 'tutor' and tutor_status = 'unconfirmed')
    )
  );

create policy profiles_update_own
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id and (select schoolar_private.is_banned()) = false)
  with check ((select auth.uid()) = id and is_banned = false);

create policy profiles_update_admin
  on public.profiles for update to authenticated
  using ((select schoolar_private.is_admin()))
  with check ((select schoolar_private.is_admin()));

-- tutor_profiles
create policy tutor_profiles_select_own
  on public.tutor_profiles for select to authenticated
  using (
    (select auth.uid()) = user_id
    and (select schoolar_private.current_role()) = 'tutor'
  );

create policy tutor_profiles_select_public
  on public.tutor_profiles for select to authenticated
  using (
    (select schoolar_private.is_tutoring_user())
    and published = true
    and (select schoolar_private.tutor_is_public(user_id))
  );

create policy tutor_profiles_select_admin
  on public.tutor_profiles for select to authenticated
  using ((select schoolar_private.is_admin()));

create policy tutor_profiles_insert_own
  on public.tutor_profiles for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select schoolar_private.is_active_tutor())
    and published = false
  );

create policy tutor_profiles_update_own
  on public.tutor_profiles for update to authenticated
  using (
    (select auth.uid()) = user_id
    and (select schoolar_private.is_active_tutor())
  )
  with check (
    (select auth.uid()) = user_id
    and (select schoolar_private.is_active_tutor())
    and published = false
  );

create policy tutor_profiles_update_admin
  on public.tutor_profiles for update to authenticated
  using ((select schoolar_private.is_admin()))
  with check ((select schoolar_private.is_admin()));

-- certificates: tutors and admins only; testers and students have no access
create policy tutor_certificates_select_own
  on public.tutor_certificates for select to authenticated
  using (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.current_role()) = 'tutor'
  );

create policy tutor_certificates_select_admin
  on public.tutor_certificates for select to authenticated
  using ((select schoolar_private.is_admin()));

create policy tutor_certificates_insert_own
  on public.tutor_certificates for insert to authenticated
  with check (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.is_active_tutor())
    and status = 'pending'
  );

create policy tutor_certificates_update_own
  on public.tutor_certificates for update to authenticated
  using (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.is_active_tutor())
  )
  with check (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.is_active_tutor())
    and status = 'pending'
  );

create policy tutor_certificates_delete_own
  on public.tutor_certificates for delete to authenticated
  using (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.is_active_tutor())
    and status = 'pending'
  );

create policy tutor_certificates_admin_write
  on public.tutor_certificates for update to authenticated
  using ((select schoolar_private.is_admin()))
  with check ((select schoolar_private.is_admin()));

-- review submissions
create policy tutor_review_select_own
  on public.tutor_review_submissions for select to authenticated
  using (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.current_role()) = 'tutor'
  );

create policy tutor_review_select_admin
  on public.tutor_review_submissions for select to authenticated
  using ((select schoolar_private.is_admin()));

create policy tutor_review_insert_own
  on public.tutor_review_submissions for insert to authenticated
  with check (
    (select auth.uid()) = tutor_id
    and (select schoolar_private.is_active_tutor())
    and status = 'pending'
  );

create policy tutor_review_update_admin
  on public.tutor_review_submissions for update to authenticated
  using ((select schoolar_private.is_admin()))
  with check ((select schoolar_private.is_admin()));

-- settings
create policy app_settings_select_authenticated
  on public.app_settings for select to authenticated
  using (true);

create policy app_settings_admin_write
  on public.app_settings for all to authenticated
  using ((select schoolar_private.is_admin()))
  with check ((select schoolar_private.is_admin()));

grant insert, update, delete on table public.app_settings to authenticated;

-- likes: tutoring users only
create policy tutor_likes_select_own
  on public.tutor_likes for select to authenticated
  using (
    (select schoolar_private.is_tutoring_user())
    and (select auth.uid()) = student_id
  );

create policy tutor_likes_insert_own
  on public.tutor_likes for insert to authenticated
  with check (
    (select schoolar_private.is_tutoring_user())
    and (select auth.uid()) = student_id
    and (select schoolar_private.tutor_is_public(tutor_id))
  );

create policy tutor_likes_delete_own
  on public.tutor_likes for delete to authenticated
  using (
    (select schoolar_private.is_tutoring_user())
    and (select auth.uid()) = student_id
  );

-- bookings
create policy bookings_select_participant
  on public.bookings for select to authenticated
  using (
    (select schoolar_private.is_banned()) = false
    and (
      (
        (select schoolar_private.is_tutoring_user())
        and (select auth.uid()) = student_id
      )
      or (
        (select schoolar_private.is_active_tutor())
        and (select auth.uid()) = tutor_id
      )
      or (select schoolar_private.is_admin())
    )
  );

create policy bookings_insert_student
  on public.bookings for insert to authenticated
  with check (
    (select schoolar_private.is_tutoring_user())
    and (select auth.uid()) = student_id
    and (select schoolar_private.tutor_is_public(tutor_id))
    and status = 'pending_tutor'
  );

create policy bookings_update_participant
  on public.bookings for update to authenticated
  using (
    (select schoolar_private.is_banned()) = false
    and (
      ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = student_id)
      or ((select schoolar_private.is_active_tutor()) and (select auth.uid()) = tutor_id)
      or (select schoolar_private.is_admin())
    )
  )
  with check (
    (select schoolar_private.is_banned()) = false
    and (
      ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = student_id)
      or ((select schoolar_private.is_active_tutor()) and (select auth.uid()) = tutor_id)
      or (select schoolar_private.is_admin())
    )
  );

-- conversations / messages
create policy conversations_select_participant
  on public.conversations for select to authenticated
  using (
    (select schoolar_private.is_banned()) = false
    and (
      ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = student_id)
      or ((select schoolar_private.is_active_tutor()) and (select auth.uid()) = tutor_id)
      or (select schoolar_private.is_admin())
    )
  );

create policy conversations_insert_participant
  on public.conversations for insert to authenticated
  with check (
    (select schoolar_private.is_banned()) = false
    and (
      (
        (select schoolar_private.is_tutoring_user())
        and (select auth.uid()) = student_id
        and (select schoolar_private.tutor_is_public(tutor_id))
      )
      or (
        (select schoolar_private.is_active_tutor())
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
          or ((select schoolar_private.is_active_tutor()) and (select auth.uid()) = c.tutor_id)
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
          or ((select schoolar_private.is_active_tutor()) and (select auth.uid()) = c.tutor_id)
        )
    )
  );

create policy messages_update_participant
  on public.messages for update to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (select schoolar_private.is_banned()) = false
        and (
          ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = c.student_id)
          or ((select schoolar_private.is_active_tutor()) and (select auth.uid()) = c.tutor_id)
        )
    )
  )
  with check (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (select schoolar_private.is_banned()) = false
        and (
          ((select schoolar_private.is_tutoring_user()) and (select auth.uid()) = c.student_id)
          or ((select schoolar_private.is_active_tutor()) and (select auth.uid()) = c.tutor_id)
        )
    )
  );

-- Storage: private buckets, owner folder = auth uid
insert into storage.buckets (id, name, public)
values
  ('avatars', 'avatars', false),
  ('tutor-certificates', 'tutor-certificates', false)
on conflict (id) do nothing;

create policy avatars_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy avatars_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select schoolar_private.is_banned()) = false
  );

create policy avatars_update_own
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select schoolar_private.is_banned()) = false
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select schoolar_private.is_banned()) = false
  );

create policy certificates_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id = 'tutor-certificates'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select schoolar_private.current_role()) = 'tutor'
  );

create policy certificates_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'tutor-certificates'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select schoolar_private.is_active_tutor())
  );

create policy certificates_update_own
  on storage.objects for update to authenticated
  using (
    bucket_id = 'tutor-certificates'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select schoolar_private.is_active_tutor())
  )
  with check (
    bucket_id = 'tutor-certificates'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select schoolar_private.is_active_tutor())
  );
