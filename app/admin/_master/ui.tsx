import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useId,
  type ReactNode,
} from "react";
import { motion, LayoutGroup } from "motion/react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Alert from "@radix-ui/react-alert-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { toast } from "sonner";
import {
  XIcon,
  MagnifyingGlassIcon,
  CaretDownIcon,
  CheckCircleIcon,
  WarningCircleIcon,
  ClockIcon,
} from "@phosphor-icons/react";

import { springSnappy as spring } from "../../motion";
import { Count, useQuiet } from "../../motion-ui";
export { spring };
export type Scope = "All" | "Tutoring" | "Testing";
export const fmt = (n?: number | null) =>
  n == null || !Number.isFinite(n)
    ? "—"
    : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "Asia/Tashkent",
});
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tashkent",
});
export function date(s?: string | null, time = true) {
  if (!s || !Number.isFinite(Date.parse(s))) return "—";
  const d = new Date(s);
  return (
    dateFormat.format(d) + (time ? " · " + clock.format(d) + " UTC+5" : "")
  );
}
export function words(s: string) {
  return s?.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase()) || "—";
}
export function message(e: unknown) {
  return e instanceof Error ? e.message : "Unable to complete the request.";
}
export function useData<T>(load: () => Promise<T>, key = "", poll = 0) {
  const [tick, reload] = useState(0);
  const [state, set] = useState<{ data?: T; error?: string; key: string }>({
    key,
  });
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  });
  useEffect(() => {
    let current = true,
      timer: number;
    async function fetchData() {
      try {
        const data = await loader.current();
        if (current) set({ data, key });
      } catch (e) {
        if (current) set({ error: message(e), key });
      } finally {
        if (poll && current) timer = window.setTimeout(fetchData, poll);
      }
    }
    void fetchData();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [key, tick, poll]);
  return {
    ...(state.key === key ? state : {}),
    reload: () => reload((n) => n + 1),
  };
}
export function useAction() {
  const [busy, set] = useState(false);
  async function run(
    job: () => Promise<unknown>,
    success: string,
    after: () => void,
  ) {
    if (busy) return;
    set(true);
    try {
      await job();
      toast.success(success);
      after();
    } catch (e) {
      toast.error(message(e));
    } finally {
      set(false);
    }
  }
  return { busy, run };
}
export function ButtonTip({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          collisionPadding={10}
          className="mr-tip"
        >
          {title}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export function Options({
  label,
  items,
}: {
  label: string;
  items: Record<string, () => void>;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger className="action solid">
        {label}
        <CaretDownIcon weight="bold" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className="mr-menu"
          sideOffset={6}
          collisionPadding={10}
          align="end"
        >
          {Object.entries(items).map(([text, fn]) => (
            <Menu.Item key={text} onSelect={fn}>
              {text}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
export function Tabs<T extends string>({
  items,
  value,
  change,
  label,
}: {
  items: readonly T[];
  value: T;
  change: (v: T) => void;
  label: string;
}) {
  const id = useId();
  const reduced = useQuiet();
  return (
    <LayoutGroup id={id}>
      <div className="segments" role="group" aria-label={label}>
        {items.map((item) => (
          <button
            type="button"
            key={item}
            aria-pressed={item === value}
            onClick={() => change(item)}
          >
            {item === value && (
              <motion.span
                className="thumb"
                layoutId="thumb"
                transition={reduced ? { duration: 0 } : spring}
              />
            )}
            <span>{item}</span>
          </button>
        ))}
      </div>
    </LayoutGroup>
  );
}
export function Drawer({
  title,
  close,
  children,
  rail = false,
  visible,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  rail?: boolean;
  visible?: boolean;
}) {
  const [open, set] = useState(true);
  return (
    <Dialog.Root
      open={visible ?? open}
      onOpenChange={(next) => {
        if (visible === undefined) set(next);
        else if (!next) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="mr-shade" />
        <Dialog.Content
          className={"mr mr-sheet" + (rail ? " mr-left" : "")}
          onCloseAutoFocus={visible === undefined ? close : undefined}
          aria-describedby={undefined}
        >
          <div className="sheet-title">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="Close">
              <XIcon weight="bold" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Confirm({
  label,
  question,
  act,
  disabled,
}: {
  label: string;
  question: string;
  act: () => void;
  disabled?: boolean;
}) {
  return (
    <Alert.Root>
      <Alert.Trigger
        type="button"
        disabled={disabled}
        className="action negative"
      >
        {label}
      </Alert.Trigger>
      <Alert.Portal>
        <Alert.Overlay className="mr-shade" />
        <Alert.Content className="mr mr-alert">
          <Alert.Title>{label}?</Alert.Title>
          <Alert.Description>{question}</Alert.Description>
          <div className="tools">
            <Alert.Cancel className="action">Cancel</Alert.Cancel>
            <Alert.Action className="action solid" onClick={act}>
              Confirm {label.toLowerCase()}
            </Alert.Action>
          </div>
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  );
}
export function Heading({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {children}
    </div>
  );
}
export function Badge({ value }: { value: string }) {
  const positive = [
    "live",
    "active",
    "confirmed",
    "approved",
    "submitted",
    "configured",
    "published",
    "verified",
  ].includes(value);
  const bad = [
    "suspended",
    "banned",
    "failed",
    "revoked",
    "rejected",
    "error",
  ].includes(value);
  const warning = [
    "pending",
    "paused",
    "locked",
    "unconfirmed",
    "review",
    "incomplete",
  ].includes(value);
  const Icon = positive
    ? CheckCircleIcon
    : warning
      ? ClockIcon
      : WarningCircleIcon;
  return (
    <span
      className={
        "tag " + (positive ? "good" : bad ? "bad" : warning ? "warn" : "")
      }
    >
      {(positive || bad || warning) && <Icon weight="fill" />}
      {words(value)}
    </span>
  );
}
export function Person({
  name,
  email,
}: {
  name?: string | null;
  email?: string | null;
}) {
  const text = name || email || "Unknown";
  return (
    <span className="person">
      <span className="mono" aria-hidden>
        {text
          .trim()
          .split(/\s+/)
          .map((n) => n[0])
          .slice(0, 2)
          .join("")
          .toUpperCase() || "?"}
      </span>
      <span>
        <b>{text}</b>
        {email && name && <small>{email}</small>}
      </span>
    </span>
  );
}
export function Search({
  value,
  change,
  label,
}: {
  value: string;
  change: (v: string) => void;
  label: string;
}) {
  return (
    <label className="find">
      <MagnifyingGlassIcon weight="bold" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function Empty({
  error,
  loading,
  text = "No matching records.",
}: {
  error?: string;
  loading?: boolean;
  text?: string;
}) {
  return (
    <div className="blank" role={error ? "alert" : "status"}>
      {error || (loading ? "Loading…" : text)}
    </div>
  );
}
const ColumnLabels = createContext<string[]>([]);
export function Grid({
  columns,
  children,
}: {
  columns: string[];
  children: ReactNode;
}) {
  return (
    <div className="scroll" role="region" aria-label="Records" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} className={c.startsWith("#") ? "num" : ""}>
                {c.replace(/^#/, "")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <ColumnLabels.Provider value={columns}>
            {children}
          </ColumnLabels.Provider>
        </tbody>
      </table>
    </div>
  );
}
export function RecordRow({
  cells,
  open,
  label,
}: {
  cells: ReactNode[];
  open?: () => void;
  label?: string;
}) {
  const columns = useContext(ColumnLabels);
  return (
    <tr className={open ? "clickable" : ""} onClick={open}>
      {cells.map((c, i) => (
        <td
          key={i}
          data-field={columns[i]?.replace(/^#/, "")}
          className={columns[i]?.startsWith("#") ? "num" : ""}
        >
          {i === 0 && open ? (
            <button aria-label={label} className="row-action">
              {c}
            </button>
          ) : typeof c === "number" ? (
            fmt(c)
          ) : (
            c
          )}
        </td>
      ))}
    </tr>
  );
}
export function Metrics({
  values,
}: {
  values: Record<string, number | string | null | undefined>;
}) {
  return (
    <dl className="panel metrics">
      {Object.entries(values).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>
            {typeof v === "number" && Number.isSafeInteger(v) ? (
              <Count value={v} grouped />
            ) : typeof v === "string" ? (
              v
            ) : (
              fmt(v)
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
