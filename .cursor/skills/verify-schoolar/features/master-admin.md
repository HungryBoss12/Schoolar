# Master Admin

The Master Admin can open every admin section and manage Platform and Test Admins.

## Sub-features

- `master-nav` shows Admins, Inbox, and Tests.
- `master-create` creates a padmin or tadmin.
- `master-promote` promotes an existing account.
- `master-switch` switches padmin and tadmin.
- `master-revoke` returns a staff account to user.
- `master-unique` rejects a second `master_admin` row.
- `master-status` returns booleans and webhook URLs only.

## How to get to it (user POV)

- Log in as Master Admin and open Admins or Settings / API.

## Driving it with Playwright

Preconditions:

- `E2E_MASTER_EMAIL` and `E2E_MASTER_PASSWORD` are set.

- **Drive.** Run `npx playwright test e2e/master-admin.spec.ts --project=chromium`.

## Gotchas

- Dashboard quick links also contain Inbox. Scope nav checks to the Admin navigation.
