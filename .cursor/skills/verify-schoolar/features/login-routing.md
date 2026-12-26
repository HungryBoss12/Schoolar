# Login routing

Login signs in with email or Google and never asks Who is this?. Protected workspaces send anonymous visitors to `/login`.

## Sub-features

- `login-form` shows email, password, and Google.
- `login-no-role` does not show Tutor or User (Tutoring).
- `student-guard` sends anonymous `/student` visits to `/login`.

## How to get to it (user POV)

- Open `/login`.
- Choose `Log in` on the landing header.
- Open `/student` while signed out.

## Driving it with the browser

Preconditions:

- Schoolar is healthy at `http://localhost:2332`.
- The browser has no Schoolar session.

- **Open login.** Go to `/login`. The heading `Log in` is visible and Who is this? is absent.
- **Guard student workspace.** Go to `/student`. After loading, the URL is `/login`.

## Gotchas

- RoleGate shows `Loading your Schoolar account…` before the redirect.
