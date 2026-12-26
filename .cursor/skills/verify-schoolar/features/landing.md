# Landing

The public home page presents peer tutoring, IELTS mocks, and SAT mocks as equal pillars.

## Sub-features

- `landing-hero` shows the three CTAs and preview modes.
- `landing-mobile` keeps the hero usable at 390x844 with no horizontal overflow.
- `landing-honest` hides fake reviews, Band 8.5 claims, and IELTS Speaking.
- `landing-motion` honors `prefers-reduced-motion: reduce`.

## How to get to it (user POV)

- Open `/`.

## Driving it with Playwright

Preconditions:

- Worker UI is healthy at `http://127.0.0.1:3193`.

- **Open home.** Run `npx playwright test e2e/landing.spec.ts --project=chromium`. The heading contains `Peer tutors` and the CTAs `Find a tutor`, `Become a tutor`, and `Enter a mock code` are visible.
- **Proof.** Keep the Playwright screenshot and trace on failure. On success, save a screenshot to `.cursor/skills/verify-schoolar/evidence/<run-id>/landing.png`.

## Gotchas

- The header also has `Become a tutor`. Scope CTA checks to `.promise-actions`.
- Legacy sample tutors must not appear on `/`.
