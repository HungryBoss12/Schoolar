# Tutor orders

Confirmed tutors review pending booking requests on the Orders tab and can accept or decline them.

## Sub-features

- `orders-tab` shows the Orders tab.
- `orders-accept` accepts a `pending_tutor` request.
- `orders-decline` declines a `pending_tutor` request.

## How to get to it (user POV)

- Sign in as a confirmed tutor and open `/tutor/chats`.

## Driving it with the browser

Preconditions:

- A confirmed tutor session exists.
- A `pending_tutor` booking exists for that tutor if accept/decline is being proved.

- **Open chats.** Go to `/tutor/chats`. The `Orders` and `Chats` tabs are visible.
- **Accept.** Click `Accept` on a pending order. The status badge changes to Accepted.

## Gotchas

- Unconfirmed tutors are routed to `/tutor/inbox`, not this page.
- Direct booking table updates are revoked; only the RPCs can change status.
