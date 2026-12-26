# Schoolar production deployment checklist

Dry-run and local checks only. Do not deploy until the owner explicitly approves.

## 1. Supabase migrations, in order

Apply every file in `supabase/migrations/` in filename order:

1. `202612200001_schoolar.sql`
2. `202612200002_auth.sql`
3. `20261225174223_tutoring_foundation.sql`
4. `20261225174434_move_btree_gist.sql`
5. `20261225175821_tutoring_booking_rpcs.sql`
6. `20261225183230_tutoring_booking_fixes.sql`
7. `20261225191601_mock_testing.sql`
8. `20261225194207_admin_testing.sql`
9. `20261225194531_admin_testing_upsert_fix.sql`
10. `20261225200143_admin_users.sql`
11. `20261225200225_admin_users_edit_return.sql`
12. `20261225204441_admin_inbox.sql`
13. `20261225211533_admin_hierarchy.sql`
14. `20261226031000_confirm_click_payment_amount.sql`
15. `20261226032000_reapply_cooldown_certificate.sql`
16. `20261226033000_tutor_certificate_title_edit.sql`

Command used for the linked Schoolar project:

```sh
npx supabase db push --remote --dns-resolver https --yes
```

`NEEDS REVIEW`: confirm the linked project is the intended production project before pushing.

## 2. Storage buckets

Created by migrations, all private:

- `avatars`
- `tutor-certificates`
- `test-media`

`NEEDS REVIEW`: confirm the three buckets exist in the Supabase dashboard after migrate.

## 3. Master Admin bootstrap

There is no seed SQL for the first Master Admin. After the intended person has a confirmed Auth user:

```sql
update public.profiles
set role = 'master_admin',
    tutor_status = null,
    onboarding_completed = true,
    is_banned = false
where id = '<AUTH_USER_UUID>';
```

The unique index `profiles_single_master_admin_idx` rejects a second `master_admin`.

`NEEDS REVIEW`: create or confirm the Auth user in the dashboard, then run the SQL with that user's UUID. Do not commit the password.

## 4. Worker secrets

Set with Wrangler. Names only:

```sh
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put SUPABASE_SYNC_SECRET
npx wrangler secret put CLICK_STUB_SECRET
npx wrangler secret put CLICK_MERCHANT_ID
npx wrangler secret put CLICK_SERVICE_ID
npx wrangler secret put CLICK_SECRET_KEY
```

Optional vars: `HIDE_SAMPLES=1`, `CLICK_MODE=stub` until live Click is ready.

`NEEDS REVIEW`: `SUPABASE_SYNC_SECRET` must match the hash already stored for Worker sync. Dashboard SMTP, Google OAuth, and Auth redirect URLs are also manual.

## 5. Click stub to live

1. Keep `CLICK_MODE` unset or `stub` until merchant credentials exist.
2. Set `CLICK_MERCHANT_ID`, `CLICK_SERVICE_ID`, and `CLICK_SECRET_KEY`.
3. Set `CLICK_MODE=live`.
4. Point the Click cabinet webhook at `/api/click/webhook`.
5. Confirm `/api/admin/status` as Master Admin: `clickMode` is `live` and `clickConfigured` is true. The response must stay booleans and URLs only.

`NEEDS REVIEW`: live Click merchant onboarding and webhook URL registration happen in the Click dashboard.

## 6. Release checks before any deploy

```sh
npm run check
npm run worker:build
npx wrangler deploy --dry-run
npm run verify:beyondsat
npx playwright test --project=chromium
```

Grep `out/` for `SUPABASE_SERVICE_ROLE_KEY`, `CLICK_SECRET_KEY`, and `CLICK_STUB_SECRET`. The publishable key is expected.

Do not run `npm run deploy` without explicit approval.
