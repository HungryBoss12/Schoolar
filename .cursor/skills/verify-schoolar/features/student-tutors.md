# Student tutors

The student Tutors feed lists only confirmed, published, non-banned tutors and can show an empty state.

## Sub-features

- `tutors-empty` shows `No published tutors match these filters.` when the feed is empty.
- `tutors-filter` filters by subject, rate, likes, and weekly availability.
- `tutors-profile` opens `/student/tutor?id=`.

## How to get to it (user POV)

- Sign in as a completed `user` and open `/student/tutors`.

## Driving it with the browser

Preconditions:

- A completed student session exists.
- No fake tutors are seeded.

- **Open feed.** Go to `/student/tutors`. The heading `Find a tutor` is visible.
- **Empty state.** If no published tutors exist, the empty-state sentence is visible.

## Gotchas

- Without a student session this route redirects to `/login`.
- Tutors with only free-text availability appear in the feed, but Book stays disabled until weekly slots exist.
