import { useState } from "react";
import { CaretRightIcon, CopyIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import {
  listAdminTests,
  startTest,
  pauseTest,
  endTest,
  setCodeStatus,
  loadMonitor,
  type AdminTestRow,
} from "../../admin-testing";
import {
  Badge,
  Drawer,
  Confirm,
  Heading,
  Grid,
  RecordRow,
  Search,
  Empty,
  Tabs,
  Options,
  date,
  useAction,
  useData,
  words,
  fmt,
} from "./ui";

function Monitor({ id }: { id: string }) {
  const { data, error } = useData(() => loadMonitor(id), id, 4000);
  return (
    <>
      <h3>Attempts</h3>
      {!data?.length ? (
        <Empty error={error} loading={!data} text="No attempts recorded." />
      ) : (
        data.map((a) => (
          <div key={a.attempt_id} className="line">
            <div className="spread">
              <b>{a.tester_name}</b>
              <Badge value={a.status} />
            </div>
            <p>
              {words(a.current_section_key || "")} · {fmt(a.answered_count)}{" "}
              answered · {fmt(a.remaining_seconds)} s remaining
            </p>
            <small>Heartbeat · {date(a.last_heartbeat_at)}</small>
          </div>
        ))
      )}
    </>
  );
}
function Sitting({
  row: r,
  control,
  close,
  refresh,
}: {
  row: AdminTestRow;
  control: boolean;
  close: () => void;
  refresh: () => void;
}) {
  const { run, busy } = useAction();
  const live = r.sitting_status === "live",
    ended = r.sitting_status === "ended";
  return (
    <Drawer title={control ? "Sitting controls" : "Test details"} close={close}>
      <h3>{r.title}</h3>
      <div className="tools">
        {r.type.toUpperCase()}
        <Badge value={r.sitting_status} />
      </div>
      <p>{r.description}</p>
      <div className="line spread">
        <div>
          <small>Test code</small>
          <b>{r.test_code?.replace(/^(.{4})(.+)/, "$1 $2") || "—"}</b>
        </div>
        <Badge value={r.code_status} />
        <button
          className="action"
          disabled={!r.test_code}
          onClick={() =>
            navigator.clipboard
              .writeText(r.test_code)
              .then(() => toast.success("Code copied."))
              .catch(() => toast.error("Select and copy the code manually."))
          }
        >
          <CopyIcon />
          Copy
        </button>
      </div>
      {!control ? (
        <div className="tools">
          {["draft", "scheduled"].includes(r.sitting_status) && (
            <a
              className="action solid"
              href={"#" + r.type + "?id=" + encodeURIComponent(r.id)}
            >
              Edit test
            </a>
          )}
          <a
            className="action"
            href={"#control?id=" + encodeURIComponent(r.id)}
          >
            Test control
          </a>
        </div>
      ) : (
        <>
          {!ended && (
            <div className="tools">
              <button
                className="action solid"
                disabled={busy}
                onClick={() =>
                  run(
                    () => (live ? pauseTest(r.id) : startTest(r.id)),
                    live ? "Test paused." : "Test started.",
                    refresh,
                  )
                }
              >
                {live
                  ? "Pause"
                  : r.sitting_status === "paused"
                    ? "Resume"
                    : "Start"}
              </button>
              <Confirm
                disabled={busy}
                label="End test"
                question="End this sitting for all testers?"
                act={() => run(() => endTest(r.id), "Test ended.", refresh)}
              />
            </div>
          )}
          <h3>Code access</h3>
          <div className="tools">
            {r.code_status !== "active" && (
              <button
                disabled={busy}
                className="action"
                onClick={() =>
                  run(
                    () => setCodeStatus(r.id, "active"),
                    "Code released.",
                    refresh,
                  )
                }
              >
                Release code
              </button>
            )}
            {r.code_status === "active" && (
              <button
                disabled={busy}
                className="action"
                onClick={() =>
                  run(
                    () => setCodeStatus(r.id, "locked"),
                    "Code locked.",
                    refresh,
                  )
                }
              >
                Lock code
              </button>
            )}
            {r.code_status !== "revoked" && (
              <Confirm
                disabled={busy}
                label="Revoke code"
                question="Block access with this test code?"
                act={() =>
                  run(
                    () => setCodeStatus(r.id, "revoked"),
                    "Code revoked.",
                    refresh,
                  )
                }
              />
            )}
          </div>
          <Monitor id={r.id} />
        </>
      )}
    </Drawer>
  );
}
export function Tests({
  control,
  refresh,
  initial,
}: {
  control: boolean;
  refresh: () => void;
  initial: string;
}) {
  const [q, set] = useState(""),
    [type, tab] = useState("All"),
    [id, open] = useState(initial);
  const list = useData(listAdminTests);
  const rows = list.data?.filter(
    (r) =>
      (type === "All" || r.type.toUpperCase() === type) &&
      (r.title.toLowerCase().includes(q.trim().toLowerCase()) ||
        r.test_code
          ?.toLowerCase()
          .includes(q.replace(/[\s-]/g, "").toLowerCase())),
  );
  const selected = list.data?.find((r) => r.id === id);
  return (
    <>
      <Heading
        title={control ? "Test Control" : "Tests"}
        sub={
          control
            ? "Select a sitting to monitor attempts and control access."
            : "Manage IELTS and digital SAT tests."
        }
      >
        {!control && (
          <Options
            label="Add test"
            items={{
              "Add IELTS": () => (location.hash = "ielts"),
              "Add SAT": () => (location.hash = "sat"),
            }}
          />
        )}
      </Heading>
      <section className="panel">
        <div className="tools filters">
          <Search label="Search title or code" value={q} change={set} />
          <Tabs
            label="Test type"
            items={["All", "IELTS", "SAT"]}
            value={type}
            change={tab}
          />
        </div>
        {!rows?.length ? (
          <Empty error={list.error} loading={!rows} />
        ) : (
          <Grid columns={["Test", "Sitting", "Code status", "Created", ""]}>
            {rows.map((r) => (
              <RecordRow
                key={r.id}
                open={() => open(r.id)}
                cells={[
                  <span>
                    <b>{r.title}</b>
                    <small>
                      {r.type.toUpperCase()} ·{" "}
                      {r.test_code?.replace(/^(.{4})(.+)/, "$1 $2") || "—"}
                    </small>
                  </span>,
                  <Badge value={r.sitting_status} />,
                  <Badge value={r.code_status} />,
                  date(r.created_at, false),
                  <CaretRightIcon weight="bold" />,
                ]}
              />
            ))}
          </Grid>
        )}
      </section>
      {selected && (
        <Sitting
          row={selected}
          control={control}
          close={() => open("")}
          refresh={() => {
            list.reload();
            refresh();
          }}
        />
      )}
    </>
  );
}
