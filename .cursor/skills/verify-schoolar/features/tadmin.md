# Test Admin

A Test Admin builds mocks, controls sittings, and imports testers, and cannot open tutoring inbox tools.

## Sub-features

- `tadmin-ielts` publishes an IELTS draft.
- `tadmin-sat` imports the Beyond SAT sample.
- `tadmin-control` starts, pauses, locks, and reactivates a code.
- `tadmin-import` creates a tester from CSV.
- `tadmin-block` shows Access restricted on Inbox.

## How to get to it (user POV)

- Log in as a Test Admin and open Tests or Testers.

## Driving it with Playwright

Preconditions:

- The run seeded a tadmin account.

- **Drive.** Run `npx playwright test e2e/tadmin.spec.ts --project=chromium`.

## Gotchas

- Wait for `Test published.` before reading the code.
- Do not end a sitting that the tester spec still needs.
