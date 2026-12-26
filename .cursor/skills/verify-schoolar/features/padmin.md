# Platform Admin

A Platform Admin reviews tutors and users and cannot open testing tools.

## Sub-features

- `padmin-users` sorts, views, edits, bans, and unbans tutoring accounts.
- `padmin-cooldown` saves the tutor reapply cooldown.
- `padmin-block` shows Access restricted on tests, control, and stats.

## How to get to it (user POV)

- Log in as a Platform Admin and open Users & Tutors or Cooldown setting.

## Driving it with Playwright

Preconditions:

- The run seeded a padmin account.

- **Drive.** Run `npx playwright test e2e/padmin.spec.ts --project=chromium`.

## Gotchas

- `/admin/users?tab=testers` must stay on Users and tutors for padmin.
