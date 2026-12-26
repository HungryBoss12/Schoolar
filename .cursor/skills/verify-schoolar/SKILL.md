---
name: verify-schoolar
description: Drive the Schoolar Worker web app with Playwright Chromium to prove landing, tutoring, mock testing, and admin hierarchy behavior.
---

# Verify Schoolar

Use this skill to launch Schoolar, check that the instance is healthy, drive one mapped feature, and keep proof after cleanup.

## Launch

From the repo root, build the Worker export and serve it on the isolated verification port:

```sh
node scripts/e2e-server.mjs
```

Ready when `http://127.0.0.1:3193/` returns 200. This uses the live Schoolar Supabase project. Do not start a second server on 3193. Leave port 2332 alone if `npm run dev` is already serving that checkout.

If 3193 is already serving this checkout, reuse it and record that launch was skipped.

Teardown: stop only the process this run started. Never kill by process name.

## Doctor

Read-only checks:

1. `GET http://127.0.0.1:3193/` returns 200. The static HTML shell may omit `Peer tutors`; confirm that string on the hydrated page.
2. `GET http://127.0.0.1:3193/register` returns 200.
3. `GET http://127.0.0.1:3193/login` returns 200.

If any check fails, do not drive the app.

## Drive

Use Playwright with bundled Chromium. Never set `channel: 'chrome'`.

```sh
npx playwright test e2e/landing.spec.ts --project=chromium
```

Production smoke, read-only, against the live Worker:

```sh
npx playwright test -c playwright.prod.config.ts --project=chromium
```

That config uses `https://schoolar.javazbek80.workers.dev`, bundled Chromium, no local `webServer`, and no E2E account setup. It checks desktop `1280x800` and mobile `390x844` landing, `/login`, `/register`, unauthenticated `/api/admin/*` 401/403, and that the login origin can reach Supabase Auth settings.

Prefer accessible names: `Find a tutor`, `Become a tutor`, `Enter a mock code`, `Log in`, `User (Tutoring)`, `Tutor`.

Role homes: `/student`, `/tutor`, `/tutor/inbox`, `/tester`, `/admin`.

## Evidence

Store proof under `.cursor/skills/verify-schoolar/evidence/<run-id>/`.

- Capture the action and the resulting page, not only the final URL.
- Keep an accessibility snapshot and a screenshot for the driven feature.
- For booking or sitting mutations, also record the visible status or RPC error.
- Do not treat a stub Click payment as live merchant proof.

## Cleanup

- Close only browser tabs or Playwright processes this run started.
- Stop only the verification server this run started.
- Leave `.cursor/skills/verify-schoolar/evidence/` in place.
- Playwright global teardown deletes only that run's `e2e-*` accounts.

## Helpers

- `node scripts/e2e-server.mjs` builds `out/` and starts Wrangler on 3193.
- `npx playwright test --project=chromium` runs the full suite.
- `.env.e2e` holds Master Admin login for local E2E and must stay gitignored.
