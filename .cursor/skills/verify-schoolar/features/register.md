# Register

Register lets a new person choose Tutor or User (Tutoring), then continue with email or Google.

## Sub-features

- `register-choice` shows Who is this? with Tutor and User (Tutoring).
- `register-tutor-form` opens the tutor email/Google form.
- `register-login-link` goes to `/login`.

## How to get to it (user POV)

- Open `/register`.
- Choose `Sign up` on the landing header.

## Driving it with the browser

Preconditions:

- Schoolar is healthy at `http://localhost:2332`.
- The browser has no Schoolar session.

- **Open register.** Go to `/register`. The heading `Who is this?` is visible.
- **Choose tutor.** Click `Tutor`. The heading `Tutor sign up` appears with `Continue with Google` and email fields.
- **Open from landing.** Go to `/`, click `Sign up`. The URL becomes `/register`.

## Gotchas

- Login must never show Who is this?.
- A leftover session can skip the form and redirect by role.
