# Tester sittings

A tester signs in, enters a live test code, and finishes an IELTS or SAT mock without receiving answer keys.

## Sub-features

- `tester-enter` starts a live sitting from a code.
- `tester-ielts` runs Listening, Reading, Writing, then Results.
- `tester-sat` runs EBRW M1, EBRW M2, Math M1, Math M2, then Results.
- `tester-pause` shows the invigilator pause banner.
- `tester-keys` fails if `answer_key` appears in a network body.
- `tester-block` redirects tutoring routes back to `/tester`.

## How to get to it (user POV)

- Log in as a tester, open Enter code, type the sitting code.

## Driving it with Playwright

Preconditions:

- A Test Admin has published and left startable IELTS and SAT sittings.
- The tester account was imported for this run.

- **Sit mocks.** Run `npx playwright test e2e/tadmin.spec.ts e2e/tester.spec.ts --project=chromium`.
- **Proof.** Results heading `Test results` and profile `Results history`.

## Gotchas

- `admin_start_test` cannot restart an `ended` sitting.
- Read the published code only after `Test published.`
