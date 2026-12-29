"use client";
import { Count } from "./motion-ui";
import SchoolarLogo from "./brand/SchoolarLogo";
import {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { CalendarDays, Check, type LucideIcon } from "lucide-react";
import { supabase } from "./supabase";

export function Avatar({
  name,
  src,
  own = false,
}: {
  name: string;
  src?: string | null;
  own?: boolean;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true;
    setUrl("");
    if (src?.startsWith("https://")) setUrl(src);
    else if (src && own)
      void supabase()
        .storage.from("avatars")
        .createSignedUrl(src, 3600)
        .then(({ data }) => {
          if (live && data) setUrl(data.signedUrl);
        });
    return () => {
      live = false;
    };
  }, [src, own]);
  return (
    <span aria-hidden className="portrait">
      {url ? (
        <img alt="" src={url} onError={() => setUrl("")} />
      ) : (
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((x) => x[0])
          .join("")
          .toUpperCase()
      )}
    </span>
  );
}
export function Skeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Loading">
      <span />
      <span />
      <span />
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="quiet">
      <SchoolarLogo tone="mono" variant="mark" size="sm" />
      <p>{children}</p>
    </div>
  );
}
export function Metric({
  icon: Icon = CalendarDays,
  label,
  value,
}: {
  icon?: LucideIcon;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="admin-kpi">
      <Icon size={21} />
      <span>{label}</span>
      <strong>
        {typeof value === "number" ? <Count value={value} /> : value}
      </strong>
    </div>
  );
}
export function useDirection(index: number) {
  const prev = useRef(index);
  const direction = useRef("forward");
  useLayoutEffect(() => {
    if (index !== prev.current)
      direction.current = index < prev.current ? "back" : "forward";
    prev.current = index;
  }, [index]);
  return prev.current === index
    ? direction.current
    : index < prev.current
      ? "back"
      : "forward";
}
export function SaveButton({
  children,
  save,
  className = "btn dark",
}: {
  children: ReactNode;
  save: () => Promise<boolean>;
  className?: string;
}) {
  const [state, set] = useState<"idle" | "busy" | "saved">("idle");
  useEffect(() => {
    if (state !== "saved") return;
    const id = setTimeout(() => set("idle"), 1800);
    return () => clearTimeout(id);
  }, [state]);
  async function run() {
    set("busy");
    try {
      set((await save()) ? "saved" : "idle");
    } catch (error) {
      set("idle");
      throw error;
    }
  }
  return (
    <button
      type="button"
      className={className + " save-action"}
      onClick={run}
      disabled={state === "busy"}
      aria-live="polite"
    >
      <span aria-hidden>{children}</span>
      <span key={state}>
        {state === "saved" ? (
          <>
            <Check size={16} /> Saved
          </>
        ) : state === "busy" ? (
          "Saving…"
        ) : (
          children
        )}
      </span>
    </button>
  );
}
export function Undo({
  message,
  undo,
  dismiss,
}: {
  message: string;
  undo: () => void;
  dismiss: () => void;
}) {
  const latest = useRef(dismiss);
  useEffect(() => {
    latest.current = dismiss;
  });
  useEffect(() => {
    const timer = setTimeout(() => latest.current(), 6500);
    return () => clearTimeout(timer);
  }, [message]);
  return (
    <div role="status" className="undo-toast">
      {message} <button onClick={undo}>Undo</button>
    </div>
  );
}
export function groupNumber(value: string) {
  return value.replace(/[\s,–—-]/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function ConfirmAction({
  label,
  question,
  confirm,
}: {
  label: string;
  question: string;
  confirm: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      await confirm();
    } finally {
      setBusy(false);
      dialog.current?.close();
    }
  }
  return (
    <>
      <button
        className="btn"
        type="button"
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      <dialog ref={dialog} aria-label={question} className="decision">
        <h2>{question}</h2>
        <div className="admin-actions">
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Go back
          </button>
          <button
            className="btn dark"
            type="button"
            disabled={busy}
            onClick={run}
          >
            {busy ? "Working…" : "Confirm " + label.toLowerCase()}
          </button>
        </div>
      </dialog>
    </>
  );
}
