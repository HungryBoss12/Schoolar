"use client";
import { Empty } from "../../river-ui";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import { supabase } from "../../supabase";

type Conversation = { id: string; tutor_id: string };
type Message = { id: string; sender_id: string; body: string };

export default function StudentChatPage() {
  return (
    <RoleGate allow="student">
      {(profile) => <Chat studentId={profile.id} />}
    </RoleGate>
  );
}

function Chat({ studentId }: { studentId: string }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void supabase()
      .from("conversations")
      .select("id, tutor_id")
      .eq("student_id", studentId)
      .then(({ data, error: loadError }) => {
        if (loadError) setError(loadError.message);
        else setConversations((data ?? []) as Conversation[]);
      });
  }, [studentId]);

  useEffect(() => {
    if (!active) return;
    void supabase()
      .from("messages")
      .select("id, sender_id, body")
      .eq("conversation_id", active)
      .order("created_at")
      .then(({ data, error: loadError }) => {
        if (loadError) setError(loadError.message);
        else setMessages((data ?? []) as Message[]);
      });
  }, [active]);

  async function send() {
    if (!active || !body.trim()) return;
    const { error: sendError } = await supabase().from("messages").insert({
      conversation_id: active,
      sender_id: studentId,
      body: body.trim(),
    });
    if (sendError) setError(sendError.message);
    else {
      setBody("");
      const { data } = await supabase()
        .from("messages")
        .select("id, sender_id, body")
        .eq("conversation_id", active)
        .order("created_at");
      setMessages((data ?? []) as Message[]);
    }
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Messages</p>
      <h1>
        Student <em>chat</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card">
        {!conversations.length && !error && (
          <Empty>No conversations yet.</Empty>
        )}
        {conversations.map((row) => (
          <button key={row.id} type="button" onClick={() => setActive(row.id)}>
            Conversation {row.id.slice(0, 8)}
          </button>
        ))}
      </section>
      {active && (
        <section className="account-card">
          <div className="chat-log">
            {messages.map((message) => (
              <p
                className={message.sender_id === studentId ? "mine" : ""}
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
    </main>
  );
}
