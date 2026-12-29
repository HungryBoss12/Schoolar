import { useState, useId } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ArrowClockwiseIcon,
  ArrowRightIcon,
  CalendarBlankIcon,
  CaretRightIcon,
  CopyIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { listAuditLogs, type AuditRow } from "../../admin-hierarchy";
import {
  loadStats,
  listAdminTests,
  loadWritingReview,
  saveWritingBand,
} from "../../admin-testing";
import {
  listInbox,
  loadCooldownHours,
  updateCooldownHours,
  type DashboardData,
  type AdminApiStatus,
} from "../../admin-inbox";
import {
  Heading,
  Badge,
  Empty,
  Drawer,
  Grid,
  RecordRow,
  Person,
  Metrics,
  ButtonTip,
  Search,
  date,
  words,
  fmt,
  useData,
  useAction,
  type Scope,
} from "./ui";
import { Review } from "./people";

type ReportProps = {
  scope: Scope;
  summary?: DashboardData;
  refresh: () => void;
  error?: string;
};
const noFilter = { testId: "", type: "", from: "", to: "" };
function activity(dates: (string | null)[]) {
  const days = new Map<string, number>();
  for (const s of dates) {
    if (!s || !Number.isFinite(Date.parse(s))) continue;
    const day = new Date(Date.parse(s) + 5 * 3600000)
      .toISOString()
      .slice(0, 10);
    days.set(day, (days.get(day) ?? 0) + 1);
  }
  return Array.from(days)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, count]) => ({ day, count }));
}
function Trend({
  rows,
  review = false,
  loading,
  error,
}: {
  rows: (string | null)[];
  review?: boolean;
  loading?: boolean;
  error?: string;
}) {
  const [range, set] = useState<"7 days" | "30 days" | "All">("All");
  const id = useId();
  const end = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
  const data = activity(rows).filter(
    (r) =>
      range === "All" ||
      (r.day <= end &&
        Date.parse(end) - Date.parse(r.day) < parseInt(range) * 86400000),
  );
  const total = data.reduce((n, row) => n + row.count, 0);
  const label = review ? "Tutor reviews" : "Test submissions";
  const axes = (
    <>
      <CartesianGrid
        vertical={false}
        stroke="#19392412"
        strokeDasharray="4 4"
      />
      <XAxis
        dataKey="day"
        angle={0}
        tickFormatter={(s) => date(s, false)}
        minTickGap={25}
        axisLine={false}
        tickLine={false}
        tickMargin={12}
        height={40}
        padding={{ left: 26, right: 32 }}
      />
      <YAxis
        allowDecimals={false}
        width={30}
        tickFormatter={fmt}
        axisLine={false}
        tickLine={false}
        tickMargin={8}
      />
      <Tooltip
        labelFormatter={(s) => date(String(s), false)}
        formatter={(v) => [fmt(Number(v)), label]}
        contentStyle={{
          border: "none",
          borderRadius: 12,
          boxShadow: "var(--lift)",
        }}
        cursor={{ stroke: "#5fa1cf", fill: "#e5f1f966" }}
      />
    </>
  );
  return (
    <section className="panel chart">
      <div className="spread">
        <h2>{label}</h2>
        <select
          aria-label="Chart range"
          value={range}
          onChange={(e) => set(e.target.value as typeof range)}
        >
          <option value="All">All dates</option>
          <option>30 days</option>
          <option>7 days</option>
        </select>
      </div>
      {data.length === 0 ? (
        <Empty
          loading={loading}
          error={error}
          text={"No " + label.toLowerCase() + " in this period."}
        />
      ) : (
        <>
          <p>
            {fmt(total)} {review ? "reviews" : "submissions"} across{" "}
            {fmt(data.length)} active {data.length === 1 ? "day" : "days"}
          </p>
          <div
            className="plot"
            role="img"
            aria-label={
              review ? "Daily tutor reviews" : "Daily submission counts"
            }
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              initialDimension={{ width: 400, height: 202 }}
            >
              {review || data.length === 1 ? (
                <BarChart data={data} margin={{ top: 14, left: 0, right: 10 }}>
                  {axes}
                  <Bar
                    dataKey="count"
                    radius={[5, 5, 0, 0]}
                    fill="#5e8647"
                    maxBarSize={42}
                    isAnimationActive={false}
                  />
                </BarChart>
              ) : (
                <AreaChart data={data} margin={{ top: 14, left: 0, right: 10 }}>
                  <defs>
                    <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#9ac44b"
                        stopOpacity={0.33}
                      />
                      <stop
                        offset="100%"
                        stopColor="#9ac44b"
                        stopOpacity={0.025}
                      />
                    </linearGradient>
                  </defs>
                  {axes}
                  <Area
                    type="monotone"
                    dataKey="count"
                    fill={"url(#" + id + ")"}
                    stroke="#5e8647"
                    strokeWidth={2.5}
                    dot={
                      data.length < 32
                        ? { r: 3.5, strokeWidth: 2, fill: "#fff" }
                        : false
                    }
                    isAnimationActive={false}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
          <details>
            <summary>Daily counts</summary>
            {data.map((r) => (
              <div className="spread line" key={r.day}>
                {date(r.day, false)}
                <b>{fmt(r.count)}</b>
              </div>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
function shortId(id?: string | null) {
  return id && id.length > 14 ? id.slice(0, 8) + "…" : id || "—";
}
function Recent({
  rows,
  error,
  compact = false,
}: {
  rows?: AuditRow[];
  error?: string;
  compact?: boolean;
}) {
  const [item, open] = useState<AuditRow>();
  return (
    <>
      {!rows?.length ? (
        <Empty error={error} loading={!rows} text="No audit events." />
      ) : (
        <Grid columns={["Event", "Admin", "Target", "Date", ""]}>
          {rows.map((r) => (
            <RecordRow
              key={r.id}
              open={() => open(r)}
              cells={[
                <b>{words(r.action)}</b>,
                <span title={r.admin_id}>{shortId(r.admin_id)}</span>,
                <span title={r.target_user_id || ""}>
                  {shortId(r.target_user_id)}
                </span>,
                date(r.created_at),
                <CaretRightIcon weight="bold" />,
              ]}
            />
          ))}
        </Grid>
      )}
      {compact && (
        <a className="more" href="#audit">
          All audit logs <ArrowRightIcon weight="bold" />
        </a>
      )}
      {item && (
        <Drawer title="Audit event" close={() => open(undefined)}>
          <h3>{words(item.action)}</h3>
          <p>{date(item.created_at)}</p>
          <dl className="fields">
            <dt>Event ID</dt>
            <dd>{item.id}</dd>
            <dt>Admin ID</dt>
            <dd>{item.admin_id}</dd>
            <dt>Target ID</dt>
            <dd>{item.target_user_id || "—"}</dd>
          </dl>
          <h3>Payload</h3>
          <pre>{JSON.stringify(item.metadata ?? {}, null, 2)}</pre>
        </Drawer>
      )}
    </>
  );
}
export function Audit() {
  const logs = useData(listAuditLogs);
  const [query, set] = useState(""),
    [event, filter] = useState("");
  const rows = logs.data?.filter(
    (r) =>
      (!event || event === r.action) &&
      [words(r.action), r.action, r.admin_id, r.target_user_id, r.id]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <Heading
        title="Audit Logs"
        sub="Inspect administrative actions and their recorded payloads."
      />
      <section className="panel">
        <div className="tools filters">
          <Search label="Search event or ID" value={query} change={set} />
          <select
            aria-label="Event"
            value={event}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All events</option>
            {Array.from(new Set(logs.data?.map((r) => r.action)))
              .sort()
              .map((k) => (
                <option key={k} value={k}>
                  {words(k)}
                </option>
              ))}
          </select>
        </div>
        <Recent rows={rows} error={logs.error} />
      </section>
    </>
  );
}
export function Overview({ summary: d, scope, refresh, error }: ReportProps) {
  const review = scope === "Tutoring";
  const [tick, update] = useState(0);
  const [id, open] = useState("");
  const reload = () => {
    refresh();
    update((n) => n + 1);
  };
  const queue = useData(
    () => (scope === "Testing" ? Promise.resolve([]) : listInbox("all")),
    scope + tick,
  );
  const daily = useData(
    async () =>
      review
        ? (await listInbox("history")).map((r) => r.reviewed_at)
        : (await loadStats(noFilter)).results.map((r) => r.submitted_at),
    scope + tick,
  );
  const values = review
    ? {
        "Pending reviews": d?.pending_inbox,
        "Users & tutors": d?.users,
        "Confirmed tutors": d?.confirmed_tutors,
        "Bookings · 7 days": d?.recent_bookings,
      }
    : scope === "Testing"
      ? {
          "Live sittings": d?.live_sittings,
          Testers: d?.testers,
          "Attempts · 7 days": d?.recent_attempts,
        }
      : {
          "Pending reviews": d?.pending_inbox,
          "Users & tutors": d?.users,
          "Confirmed tutors": d?.confirmed_tutors,
          "Live sittings": d?.live_sittings,
          Testers: d?.testers,
        };
  return (
    <>
      <Heading
        title="Overview"
        sub={
          review
            ? "Tutor applications, bookings and reviews."
            : scope === "Testing"
              ? "Testers, sittings and submitted attempts."
              : "Tutoring and testing activity across Schoolar."
        }
      >
        <div className="tools">
          <span className="date">
            <CalendarBlankIcon weight="fill" />
            {date(new Date().toISOString(), false)}
          </span>
          <ButtonTip title="Refresh overview">
            <button
              className="action icon"
              aria-label="Refresh overview"
              onClick={reload}
            >
              <ArrowClockwiseIcon weight="bold" />
            </button>
          </ButtonTip>
        </div>
      </Heading>
      {error && <p role="alert">{error}</p>}
      <Metrics values={values} />
      <div className="duo">
        <Trend
          key={scope}
          rows={daily.data || []}
          review={review}
          error={daily.error}
          loading={!daily.data}
        />
        <section className="panel queue">
          <div className="spread">
            <h2>Pending reviews</h2>
            {scope !== "Testing" && d?.pending_inbox != null && (
              <span className="tag">{fmt(d.pending_inbox)}</span>
            )}
          </div>
          {scope === "Testing" ? (
            <Empty text="The review queue covers tutoring only." />
          ) : !queue.data?.length ? (
            <Empty
              loading={!queue.data}
              error={queue.error}
              text="No pending tutor reviews."
            />
          ) : (
            queue.data.slice(0, 4).map((row) => (
              <button
                key={row.id}
                className="line spread"
                onClick={() => open(row.id)}
              >
                <Person
                  name={row.full_name}
                  email={words(row.submission_type)}
                />
                <small>{date(row.created_at, false)}</small>
                <CaretRightIcon weight="bold" />
              </button>
            ))
          )}
          <a
            className="more"
            href={scope === "Testing" ? "#control" : "#inbox"}
          >
            {scope === "Testing" ? "Test control" : "Open inbox"}{" "}
            <ArrowRightIcon weight="bold" />
          </a>
        </section>
      </div>
      <section className="panel">
        <h2>Recent activity</h2>
        <Recent compact rows={d?.audit.slice(0, 5)} error={error} />
      </section>
      {id && <Review id={id} close={() => open("")} refresh={reload} />}
    </>
  );
}
function Writing({
  id,
  close,
  refresh,
}: {
  id: string;
  close: () => void;
  refresh: () => void;
}) {
  const r = useData(() => loadWritingReview(id));
  const { run, busy } = useAction();
  if (!r.data)
    return (
      <Drawer title="Writing review" close={close}>
        <Empty loading error={r.error} />
      </Drawer>
    );
  const d = r.data;
  return (
    <Drawer title="Writing review" close={close}>
      <h3>{d.tester_name}</h3>
      <p>{d.title}</p>
      <pre>{JSON.stringify(d.writing?.responses ?? d.writing, null, 2)}</pre>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void run(
            () =>
              saveWritingBand(
                id,
                Number(f.get("task1")),
                Number(f.get("task2")),
                Number(f.get("band")),
              ),
            "Writing band saved.",
            () => {
              refresh();
              close();
            },
          );
        }}
      >
        {["task1", "task2", "band"].map((key, i) => (
          <label key={key}>
            {["Task 1", "Task 2", "Writing band"][i]}
            <input
              required
              type="number"
              min="0"
              max="9"
              step=".5"
              name={key}
              defaultValue={String(d.writing_score?.[key] ?? "")}
            />
          </label>
        ))}
        <button className="action solid" disabled={busy}>
          Save band
        </button>
      </form>
    </Drawer>
  );
}
function TutorStats({ summary: d }: ReportProps) {
  const history = useData(() => listInbox("history"));
  const rows = history.data;
  return (
    <>
      <Metrics
        values={{
          "Confirmed tutors": d?.confirmed_tutors,
          "Bookings · 7 days": d?.recent_bookings,
          Approved: rows?.filter((r) => r.status === "approved").length,
          Rejected: rows?.filter((r) => r.status === "rejected").length,
        }}
      />
      <Trend
        review
        rows={rows?.map((r) => r.reviewed_at) || []}
        loading={!rows}
        error={history.error}
      />
    </>
  );
}
export function Stats(props: ReportProps) {
  const [filters, set] = useState(noFilter);
  const [review, open] = useState("");
  const exams = useData(listAdminTests);
  const data = useData(
    () =>
      props.scope === "Tutoring" ? Promise.resolve(null) : loadStats(filters),
    props.scope + JSON.stringify(filters),
  );
  const d = data.data;
  const field = (k: keyof typeof filters) => ({
    value: filters[k],
    onChange: (e: { target: { value: string } }) =>
      set({
        ...filters,
        [k]: e.target.value,
        ...(k === "type" ? { testId: "" } : {}),
      }),
  });
  return (
    <>
      <Heading title="Stats" sub="Review activity and recorded results." />
      {props.scope !== "Testing" && <TutorStats {...props} />}
      {props.scope !== "Tutoring" && (
        <>
          <section className="panel">
            <div className="tools filters">
              <label>
                Type
                <select {...field("type")}>
                  <option value="">All types</option>
                  <option value="ielts">IELTS</option>
                  <option value="sat">SAT</option>
                </select>
              </label>
              <label>
                Test
                <select {...field("testId")}>
                  <option value="">All tests</option>
                  {exams.data
                    ?.filter((x) => !filters.type || filters.type === x.type)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                From
                <input type="date" max={filters.to} {...field("from")} />
              </label>
              <label>
                To
                <input type="date" min={filters.from} {...field("to")} />
              </label>
            </div>
            {exams.error && <p role="alert">{exams.error}</p>}
          </section>
          {!d ? (
            <Empty loading error={data.error} />
          ) : (
            <>
              <Metrics
                values={{
                  Sittings: d.sittings,
                  Attempts: d.attempts,
                  Completion:
                    d.completion_rate == null
                      ? "—"
                      : fmt(d.completion_rate) + "%",
                  "IELTS average": d.ielts_average,
                  "SAT average": d.sat_average,
                }}
              />
              <Trend rows={d.results.map((r) => r.submitted_at)} />
              <section className="panel">
                <h2>Results</h2>
                <p>
                  EBRW average {fmt(d.sat_ebrw_average)} · Math average{" "}
                  {fmt(d.sat_math_average)}
                </p>
                {!d.results.length ? (
                  <Empty text="No test results." />
                ) : (
                  <Grid
                    columns={[
                      "Tester",
                      "Test",
                      "Status",
                      "Submitted",
                      "#Score",
                    ]}
                  >
                    {d.results.map((r) => (
                      <RecordRow
                        key={r.attempt_id}
                        open={
                          r.type === "ielts" && r.status === "submitted"
                            ? () => open(r.attempt_id)
                            : undefined
                        }
                        cells={[
                          <Person
                            name={r.tester_name}
                            email={
                              r.type === "ielts" && r.status === "submitted"
                                ? "Review writing"
                                : undefined
                            }
                          />,
                          r.title,
                          <Badge value={r.status} />,
                          date(r.submitted_at),
                          r.total_score ?? <span className="num">—</span>,
                        ]}
                      />
                    ))}
                  </Grid>
                )}
              </section>
            </>
          )}
          {review && (
            <Writing
              id={review}
              close={() => open("")}
              refresh={() => {
                data.reload();
                props.refresh();
              }}
            />
          )}
        </>
      )}
    </>
  );
}
export function Settings({
  status: s,
  error,
  refresh,
}: {
  status?: AdminApiStatus;
  error?: string;
  refresh: () => void;
}) {
  const hours = useData(loadCooldownHours);
  const [edit, show] = useState(false);
  const { busy, run } = useAction();
  return (
    <>
      <Heading
        title="Settings & API"
        sub="Review reapplication rules and Worker configuration."
      />
      <section className="panel">
        <h2>Tutor reapplication</h2>
        <p>Cooldown after rejection · {fmt(hours.data)} hours</p>
        {hours.error && <p role="alert">{hours.error}</p>}
        <button
          className="action solid"
          disabled={!hours.data}
          onClick={() => show(true)}
        >
          Edit cooldown
        </button>
      </section>
      <section className="panel">
        <div className="spread">
          <h2>API configuration</h2>
          <button className="action" onClick={refresh}>
            Refresh
          </button>
        </div>
        {!s ? (
          <Empty error={error} loading />
        ) : (
          <>
            <dl className="fields">
              <dt>Click mode</dt>
              <dd>{words(s.clickMode)}</dd>
              <dt>Click credentials</dt>
              <dd>
                <Badge
                  value={s.clickConfigured ? "configured" : "incomplete"}
                />
              </dd>
              <dt>Supabase service role</dt>
              <dd>
                <Badge
                  value={
                    s.supabaseServiceConfigured ? "configured" : "incomplete"
                  }
                />
              </dd>
            </dl>
            {Object.entries(s.webhookUrls).map(([key, url]) => (
              <div key={key} className="line spread">
                <div>
                  {key === "clickPrepare" ? "Prepare webhook" : "Click webhook"}
                  <small>{url}</small>
                </div>
                <button
                  className="action"
                  onClick={() =>
                    navigator.clipboard
                      .writeText(url)
                      .then(() => toast.success("Copied."))
                      .catch(() => toast.error("Copy the URL manually."))
                  }
                >
                  <CopyIcon />
                  Copy
                </button>
              </div>
            ))}
            <p>Configuration only. Webhook delivery is not monitored here.</p>
          </>
        )}
      </section>
      {edit && (
        <Drawer title="Edit cooldown" close={() => show(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(new FormData(e.currentTarget).get("hours"));
              void run(
                () => updateCooldownHours(n),
                "Cooldown saved.",
                () => {
                  hours.reload();
                  show(false);
                  refresh();
                },
              );
            }}
          >
            <label>
              Hours
              <input
                type="number"
                required
                min={1}
                step={1}
                defaultValue={hours.data}
                name="hours"
              />
            </label>
            <button className="action solid" disabled={busy}>
              Save cooldown
            </button>
          </form>
        </Drawer>
      )}
    </>
  );
}
