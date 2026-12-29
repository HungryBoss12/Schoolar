"use client";
import { Selection } from "../../metal";
import { Empty } from "../../river-ui";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import BookingStatus from "../../booking-status";
import {
  bookingErrorMessage,
  loadBookings,
  tutorAcceptBooking,
  tutorDeclineBooking,
  type Booking,
} from "../../booking";
import { supabase } from "../../supabase";

type Conversation = { id: string; student_id: string };
type Message = { id: string; body: string; sender_id: string };

export default function TutorChatsPage() {
  return (
    <RoleGate allow="tutor">
      {(profile) => <TutorInbox tutorId={profile.id} />}
    </RoleGate>
  );
}

function TutorInbox({ tutorId }: { tutorId: string }) {
  const [tab, setTab] = useState<"orders" | "chats">("orders");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    setBookings(await loadBookings());
    const { data, error: loadError } = await supabase()
      .from("conversations")
      .select("id, student_id")
      .eq("tutor_id", tutorId);
    if (loadError) throw loadError;
    setConversations((data ?? []) as Conversation[]);
  }

  useEffect(() => {
    void refresh().catch((cause) => setError(bookingErrorMessage(cause)));
  }, [tutorId]);

  useEffect(() => {
    if (!active) return;
    void supabase()
      .from("messages")
      .select("id, body, sender_id")
      .eq("conversation_id", active)
      .order("created_at")
      .then(({ data }) => setMessages((data ?? []) as Message[]));
  }, [active]);

  async function accept(id: string) {
    try {
      await tutorAcceptBooking(id);
      await refresh();
    } catch (cause) {
      setError(bookingErrorMessage(cause));
    }
  }

  async function decline(id: string) {
    try {
      await tutorDeclineBooking(id, "Declined by tutor");
      await refresh();
    } catch (cause) {
      setError(bookingErrorMessage(cause));
    }
  }

  async function send() {
    if (!active || !body.trim()) return;
    const { error: sendError } = await supabase().from("messages").insert({
      conversation_id: active,
      sender_id: tutorId,
      body: body.trim(),
    });
    if (sendError) setError(sendError.message);
    else setBody("");
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Tutor</p>
      <h1>
        Orders and <em>chats</em>
      </h1>
      <div className="tab-row">
        <button
          type="button"
          className="btn"
          aria-pressed={tab === "orders"}
          onClick={() => setTab("orders")}
        >
          {tab === "orders" && <Selection id="tutor-chat-view" />}Orders
        </button>
        <button
          type="button"
          className="btn"
          aria-pressed={tab === "chats"}
          onClick={() => setTab("chats")}
        >
          {tab === "chats" && <Selection id="tutor-chat-view" />}Chats
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {tab === "orders" && !bookings.length && !error && (
        <Empty>No lesson requests yet.</Empty>
      )}
      {tab === "orders" ? (
        bookings.map((booking) => (
          <section className="account-card" key={booking.id}>
            <p>{new Date(booking.slot_start).toLocaleString()}</p>
            <BookingStatus booking={booking} />
            {booking.status === "pending_tutor" && (
              <div className="entry-actions">
                <button
                  type="button"
                  className="btn dark"
                  onClick={() => void accept(booking.id)}
                >
                  Accept
                </button>
                <button type="button" onClick={() => void decline(booking.id)}>
                  Decline
                </button>
              </div>
            )}
          </section>
        ))
      ) : (
        <>
          <section className="account-card">
            {!conversations.length && !error && (
              <Empty>No conversations yet.</Empty>
            )}
            {conversations.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setActive(row.id)}
              >
                Conversation {row.id.slice(0, 8)}
              </button>
            ))}
          </section>
          {active && (
            <section className="account-card">
              <div className="chat-log">
                {messages.map((message) => (
                  <p
                    className={message.sender_id === tutorId ? "mine" : ""}
                    key={message.id}
                  >
                    {message.body}
                  </p>
                ))}
              </div>
              <textarea
                aria-label="Message"
                placeholder="Write a message"
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
              <button
                type="button"
                className="btn dark"
                onClick={() => void send()}
              >
                Send
              </button>
            </section>
          )}
        </>
      )}
    </main>
  );
}
