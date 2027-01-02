# Schoolar entry views

[Design rules](HERO-DESIGN-RULES.md) · [Cal.com desktop widget](calcom/widget-1440x900.png) · [Mobile widget](calcom/widget-390x844.png)

## Audit

The public captures use the local app in Playwright’s bundled Chromium with reduced motion enabled. Measurements are CSS pixels at 1440 × 900 and 390 × 844. The desktop content starts at 74 and spans 1292. The mobile content starts at 22 and spans 346.

| View | Before | Updated |
| --- | --- | --- |
| Hero | Fixed UTC, four 36 × 36 icon buttons, illustrated preview | Local time with TAS in the export, four 36-high text shortcuts, Ice Wash plate |
| Tutors | 1224 desktop frame, 77.76 / 82.43 title at 750, 39 / 41.34 mobile, 28-radius empty panel | 1292 frame, 80 / 86.4 at 700, 42 / 45.36 mobile, 16 and 12 radii |
| Mocks | 43.2 padding, 57.6 gap and 59.2 radius on the desktop callout, 38 mobile radius | Two columns with a 32 gap, stacked with 24 gap on phones. White 12-radius format panel |
| Teach | 1050 desktop width, 64 and 40 title sizes, 28-radius steps | 1292 desktop width, 80 and 42 title sizes, 16 and 12 radii |
| Application | 38 desktop padding and 28 radius, 20 × 16 phone padding | 32 padding and 16 radius, 24 × 16 phone padding with 12 radius |
| Account | 700-wide empty panel with square corners, 28-radius dialogs | 620-wide entry panel with 16 and 12 radii, matching dialogs |
| Login and registration | 15 / 22.5 body at 480, 36 and 26 card radii | 16 / 24 at 500, 16 and 12 radii, 42 and 32 section titles |

## Verification

- TypeScript passed with `npm run check`. The static build `SCHOOLAR_TARGET=worker npm run build` generated 37 of 37 pages. ESLint passed for the edited TSX files using the workspace config at `/workspace/scratch/pigment/eslint.config.mjs`.
- The local public walk covered the four shortcuts, search, sorting, resetting filters, saved tutors, IELTS/SAT switching, sign-in and registration controls, and opening and dismissing dialogs. The local password flow covered creating an account, opening the tutor application, logging out, logging in again and logging out. No application was submitted.
- At both sizes the checked public pages had zero horizontal overflow. The reduced-motion run found no hidden controls or missing focus styles among the controls it exercised. The clock read TAS in the exported HTML and Tashkent browser, and EST in the New York browser.
- Protected screens were checked separately with empty data and no production credentials. The component checks exercised adding, editing and removing hours, normalized code input against a stubbed RPC, and selecting a day and time, continuing to review and returning in the sample picker. The gallery identifies those captures separately.
- There was no approved local tutor and no authenticated tester with a valid code. Live bookings, production authentication, code redemption, protected profile writes, and payment were not exercised. The existing tester API lists the tester’s attempts. The code-entry page shows resumable attempts and the public page explains the two formats.

## Screenshots

### Local app

| View | Before desktop | Before mobile | After desktop | After mobile |
|---|---|---|---|---|
| account | [1440x900](schoolar/views-before/account-1440x900.png) | [390x844](schoolar/views-before/account-390x844.png) | [1440x900](schoolar/views-after/account-1440x900.png) | [390x844](schoolar/views-after/account-390x844.png) |
| account-form | [1440x900](schoolar/views-before/account-form-1440x900.png) | [390x844](schoolar/views-before/account-form-390x844.png) | [1440x900](schoolar/views-after/account-form-1440x900.png) | [390x844](schoolar/views-after/account-form-390x844.png) |
| application | [1440x900](schoolar/views-before/application-1440x900.png) | [390x844](schoolar/views-before/application-390x844.png) | [1440x900](schoolar/views-after/application-1440x900.png) | [390x844](schoolar/views-after/application-390x844.png) |
| hero | [1440x900](schoolar/views-before/hero-1440x900.png) | [390x844](schoolar/views-before/hero-390x844.png) | [1440x900](schoolar/views-after/hero-1440x900.png) | [390x844](schoolar/views-after/hero-390x844.png) |
| login | [1440x900](schoolar/views-before/login-1440x900.png) | [390x844](schoolar/views-before/login-390x844.png) | [1440x900](schoolar/views-after/login-1440x900.png) | [390x844](schoolar/views-after/login-390x844.png) |
| mocks | [1440x900](schoolar/views-before/mocks-1440x900.png) | [390x844](schoolar/views-before/mocks-390x844.png) | [1440x900](schoolar/views-after/mocks-1440x900.png) | [390x844](schoolar/views-after/mocks-390x844.png) |
| register | [1440x900](schoolar/views-before/register-1440x900.png) | [390x844](schoolar/views-before/register-390x844.png) | [1440x900](schoolar/views-after/register-1440x900.png) | [390x844](schoolar/views-after/register-390x844.png) |
| register-form | [1440x900](schoolar/views-before/register-form-1440x900.png) | [390x844](schoolar/views-before/register-form-390x844.png) | [1440x900](schoolar/views-after/register-form-1440x900.png) | [390x844](schoolar/views-after/register-form-390x844.png) |
| teach | [1440x900](schoolar/views-before/teach-1440x900.png) | [390x844](schoolar/views-before/teach-390x844.png) | [1440x900](schoolar/views-after/teach-1440x900.png) | [390x844](schoolar/views-after/teach-390x844.png) |
| teach-form | [1440x900](schoolar/views-before/teach-form-1440x900.png) | [390x844](schoolar/views-before/teach-form-390x844.png) | [1440x900](schoolar/views-after/teach-form-1440x900.png) | [390x844](schoolar/views-after/teach-form-390x844.png) |
| tutors | [1440x900](schoolar/views-before/tutors-1440x900.png) | [390x844](schoolar/views-before/tutors-390x844.png) | [1440x900](schoolar/views-after/tutors-1440x900.png) | [390x844](schoolar/views-after/tutors-390x844.png) |

### Isolated components

| View | Before desktop | Before mobile | After desktop | After mobile |
|---|---|---|---|---|
| booking-review-sample | — | — | [1440x900](schoolar/views-after/isolated/booking-review-sample-1440x900.png) | [390x844](schoolar/views-after/isolated/booking-review-sample-390x844.png) |
| booking-sample | — | — | [1440x900](schoolar/views-after/isolated/booking-sample-1440x900.png) | [390x844](schoolar/views-after/isolated/booking-sample-390x844.png) |
| feed | [1440x900](schoolar/views-before/isolated/feed-1440x900.png) | [390x844](schoolar/views-before/isolated/feed-390x844.png) | [1440x900](schoolar/views-after/isolated/feed-1440x900.png) | [390x844](schoolar/views-after/isolated/feed-390x844.png) |
| hours | [1440x900](schoolar/views-before/isolated/hours-1440x900.png) | [390x844](schoolar/views-before/isolated/hours-390x844.png) | [1440x900](schoolar/views-after/isolated/hours-1440x900.png) | [390x844](schoolar/views-after/isolated/hours-390x844.png) |
| mock-code | [1440x900](schoolar/views-before/isolated/mock-code-1440x900.png) | [390x844](schoolar/views-before/isolated/mock-code-390x844.png) | [1440x900](schoolar/views-after/isolated/mock-code-1440x900.png) | [390x844](schoolar/views-after/isolated/mock-code-390x844.png) |
| onboarding | [1440x900](schoolar/views-before/isolated/onboarding-1440x900.png) | [390x844](schoolar/views-before/isolated/onboarding-390x844.png) | [1440x900](schoolar/views-after/isolated/onboarding-1440x900.png) | [390x844](schoolar/views-after/isolated/onboarding-390x844.png) |
| profile | [1440x900](schoolar/views-before/isolated/profile-1440x900.png) | [390x844](schoolar/views-before/isolated/profile-390x844.png) | [1440x900](schoolar/views-after/isolated/profile-1440x900.png) | [390x844](schoolar/views-after/isolated/profile-390x844.png) |
| tester-profile | [1440x900](schoolar/views-before/isolated/tester-profile-1440x900.png) | [390x844](schoolar/views-before/isolated/tester-profile-390x844.png) | [1440x900](schoolar/views-after/isolated/tester-profile-1440x900.png) | [390x844](schoolar/views-after/isolated/tester-profile-390x844.png) |
| tutor-profile | [1440x900](schoolar/views-before/isolated/tutor-profile-1440x900.png) | [390x844](schoolar/views-before/isolated/tutor-profile-390x844.png) | [1440x900](schoolar/views-after/isolated/tutor-profile-1440x900.png) | [390x844](schoolar/views-after/isolated/tutor-profile-390x844.png) |

## Files changed

- [`app/first-session.tsx`](../app/first-session.tsx)
- [`app/hero.css`](../app/hero.css)
- [`app/hero.tsx`](../app/hero.tsx)
- [`app/inner.css`](../app/inner.css)
- [`app/landing.css`](../app/landing.css)
- [`app/landing.tsx`](../app/landing.tsx)
- [`app/layout.tsx`](../app/layout.tsx)
- [`app/lesson-picker.tsx`](../app/lesson-picker.tsx)
- [`app/login/page.tsx`](../app/login/page.tsx)
- [`app/onboarding/tutor/page.tsx`](../app/onboarding/tutor/page.tsx)
- [`app/register/page.tsx`](../app/register/page.tsx)
- [`app/schoolar.tsx`](../app/schoolar.tsx)
- [`app/student/profile/page.tsx`](../app/student/profile/page.tsx)
- [`app/student/tutor/page.tsx`](../app/student/tutor/page.tsx)
- [`app/student/tutors/page.tsx`](../app/student/tutors/page.tsx)
- [`app/tester/enter/page.tsx`](../app/tester/enter/page.tsx)
- [`app/tester/profile/page.tsx`](../app/tester/profile/page.tsx)
- [`app/tutor-application.tsx`](../app/tutor-application.tsx)
- [`app/tutor/profile/page.tsx`](../app/tutor/profile/page.tsx)
- [`app/tutor/schedule/page.tsx`](../app/tutor/schedule/page.tsx)
- [`app/weekly-hours.tsx`](../app/weekly-hours.tsx)
- [`design-ref/HERO-DESIGN-RULES.md`](../design-ref/HERO-DESIGN-RULES.md)
- [`design-ref/INNER-VIEWS.md`](../design-ref/INNER-VIEWS.md)
