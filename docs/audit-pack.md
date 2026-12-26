# Schoolar security and bug audit pack

Paste this into a review. Secrets are omitted. Items marked `NEEDS REVIEW` need a human dashboard or production check.

## Runtime

- Next.js 16 static export when `SCHOOLAR_TARGET=worker`, served by Cloudflare Worker `schoolar`.
- Browser talks to Supabase with the publishable key.
- Privileged Auth admin and Click confirm use `SUPABASE_SERVICE_ROLE_KEY` only inside the Worker.

## Public tables

Legacy Worker sync, no `anon`/`authenticated` grants: `users`, `sessions`, `favorites`, `applications`, `lessons`, `exams`, `seats`, `papers`.

Current app tables: `profiles`, `tutor_profiles`, `tutor_certificates`, `tutor_review_submissions`, `app_settings`, `tutor_likes`, `bookings`, `conversations`, `messages`, `tests`, `test_sections`, `test_answer_keys`, `test_attempts`, `admin_audit_logs`.

Private: `schoolar_private.sync`.

Storage: `avatars`, `tutor-certificates`, `test-media`.

## RLS policies, final state

Staff helpers require `is_banned = false`.

### profiles
- `profiles_select_own` SELECT own row
- `profiles_select_public_tutors` SELECT published confirmed tutors for tutoring `user`
- `profiles_select_admin` SELECT scoped by `master_admin` / `padmin` / `tadmin`
- `profiles_insert_self` INSERT self as `user` or `tutor` only
- `profiles_update_own` UPDATE own row; trigger blocks role/ban/self-confirm
- `profiles_update_admin` UPDATE scoped like select admin

### tutor_profiles
- `tutor_profiles_select_own`, `tutor_profiles_select_public`, `tutor_profiles_select_admin`
- `tutor_profiles_insert_own` unpublished own row
- `tutor_profiles_update_own` tutors cannot self-publish
- `tutor_profiles_update_admin` tutoring admins

### tutor_certificates
- own / admin / public approved SELECT
- own INSERT pending, own UPDATE stays pending, own DELETE
- `tutor_certificates_admin_write` UPDATE by tutoring admin

### tutor_review_submissions
- own / admin SELECT, own INSERT pending, admin UPDATE
- reapply cooldown trigger on INSERT

### app_settings
- authenticated SELECT
- `app_settings_admin_write`: master any key; padmin only `tutor_reapply_cooldown_hours`

### tutor_likes
- tutoring user SELECT/INSERT/DELETE own likes of public tutors

### bookings
- participant/admin SELECT
- INSERT/UPDATE grants revoked; mutations go through RPCs
- exclusion constraint `bookings_no_active_overlap`

### conversations / messages
- participant or tutoring admin SELECT
- participant INSERT
- recipient-only `read_at` UPDATE

### tests
- `tests_admin_all`, `test_sections_admin_all`, `test_answer_keys_admin_all` for `master_admin`/`tadmin`
- testers SELECT own `test_attempts` only
- testers have no SELECT on keys

### admin_audit_logs
- scoped SELECT; inserts only through `schoolar_private.write_audit_log`

### storage.objects
- avatars own folder
- certificates own folder; tutoring admin SELECT
- test-media admin ALL; tester SELECT for own attempt test folder

## SECURITY DEFINER RPCs

Public execute for `authenticated` unless noted:

Tutoring: `expire_stale_booking_locks`, `lock_and_create_booking`, `tutor_accept_booking`, `tutor_decline_booking`, `confirm_booking_payment`, `cancel_booking`, `reschedule_booking`.

`confirm_click_payment(booking_id, amount)` is `service_role` only.

Testing: `enter_test_by_code`, `save_attempt_answers`, `advance_or_submit_section`, `get_attempt_session`, `list_my_attempts`. These return sanitized sections, never `answer_key`.

Admin tutoring: `admin_list_inbox`, `admin_get_inbox_item`, `admin_review_tutor_submission`, `admin_set_tutor_published`, `admin_dashboard`, `admin_update_app_setting`, `admin_list_users`, `admin_view_profile`, `admin_set_user_ban`, `admin_update_user_profile`.

Admin testing: `admin_save_ielts_test`, `admin_save_sat_test`, `admin_publish_test`, `admin_start_test`, `admin_pause_test`, `admin_end_test`, `admin_set_code_status`, `admin_live_monitor`, `admin_stats`, `admin_get_writing_review`, `admin_set_writing_band`, `admin_record_tester_import`.

Master: `admin_list_admins`, `admin_promote_admin`, `admin_switch_admin`, `admin_set_admin_ban`, `admin_revoke_admin`, `admin_record_admin_create`, `admin_list_audit`.

Worker sync: `schoolar_sync` (`anon`, secret hash), `schoolar_worker_valid` (`service_role`).

Private helpers include role checks, `sanitize_section`, `upsert_section`, scoring, and audit writes. Execute on internal helpers is revoked from `authenticated`.

## Cloudflare Worker `/api/*`

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/state` | optional legacy cookie |
| GET | `/api/slots` | optional legacy cookie |
| POST | `/api/act` | origin check; cookie session for most actions |
| POST | `/api/admin` | `ADMIN_SETUP_TOKEN` bearer, legacy SQLite admin |
| POST | `/api/click/prepare` | Supabase JWT; booking student; status `accepted` |
| POST | `/api/click/webhook` | stub secret or live Click signature |
| GET | `/api/admin/status` | JWT, `master_admin`, not banned; booleans and URLs only |
| POST | `/api/admin/import-testers` | JWT, `tadmin` or `master_admin` |
| POST | `/api/admin/create-admin` | JWT, `master_admin` |

## Known findings fixed in this pass

- Public landing no longer renders legacy sample tutors with fake ratings, review counts, or `IELTS Band 8.5`.
- `confirm_click_payment` no longer fails with ambiguous `amount`.
- Certificate review inserts no longer refresh the tutor reapply cooldown clock.
- Platform Admin `?tab=testers` no longer opens the tester list.
- Tutor onboarding now surfaces PostgREST error messages.
- Tutors can rename approved or rejected certificates; review status stays trigger-locked.

## NEEDS REVIEW

- Live production deploy was not run.
- Click is still stub until merchant secrets and `CLICK_MODE=live` are set.
- First Master Admin bootstrap is manual SQL.
- Supabase Auth SMTP, Google OAuth, Site URL, and redirect URLs are dashboard steps.
- `SUPABASE_SYNC_SECRET` rotation must stay aligned with `schoolar_private.sync`.
- Email signup can hit Supabase Auth rate limits on the live project.
- `/api/admin/import-testers` and `/api/admin/create-admin` return generated passwords to the calling admin.
- Legacy Durable Object `/api/act` and sample tutor data remain for the old hash-based shell.
