# Schoolar verification map

Drive the Worker UI at `http://127.0.0.1:3193`. Read this index first, then the matching feature file.

## Baseline preconditions

- Schoolar is reachable at `http://127.0.0.1:3193`.
- Use Playwright bundled Chromium.
- Use a fresh browser context with no Schoolar session unless the feature says otherwise.
- E2E accounts use `e2e-*` emails and are removed after the run.

## Driving conventions

- Prefer ARIA roles and accessible names.
- Start from `/` unless the feature names another route.
- Record the feature ID with every artifact.

## Proof and skip reporting

- Capture the user action and the resulting state.
- If a journey needs a confirmed published tutor and none exists, report the failure and the unmet precondition.

## Features

- [Landing](./landing.md) covers the three-pillar hero, mobile overflow, and honest public copy.
- [Register](./register.md) covers Who is this? and the email form.
- [Login routing](./login-routing.md) covers login and unauthenticated workspace redirects.
- [Student tutors](./student-tutors.md) covers the published tutor feed, booking, and payment.
- [Tutor orders](./tutor-orders.md) covers review, publish, and confirmed tutor orders.
- [Tester sittings](./tester.md) covers IELTS/SAT codes, pause banners, and answer-key isolation.
- [Platform Admin](./padmin.md) covers inbox, users, cooldown, and testing hard blocks.
- [Test Admin](./tadmin.md) covers builders, control, stats, and tutoring hard blocks.
- [Master Admin](./master-admin.md) covers admin hierarchy and `/api/admin/status`.
