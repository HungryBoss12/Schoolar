import type { StatsResult } from "../../admin-testing";

// Axis is elapsed time. Limit each tangent to the smaller adjacent secant,
// so both Bezier controls stay between the measured endpoints.
function curve(points: number[][]) {
  const slopes = points
    .slice(1)
    .map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  function tangent(i: number) {
    const a = slopes[i - 1] ?? 0,
      b = slopes[i] ?? 0;
    return a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a), Math.abs(b));
  }
  return points.reduce((path, [x, y], i) => {
    if (!i) return "M" + x + " " + y;
    const [a, b] = points[i - 1],
      width = (x - a) / 3;
    return (
      path +
      " C" +
      [
        a + width,
        b + width * tangent(i - 1),
        x - width,
        y - width * tangent(i),
        x,
        y,
      ].join(" ")
    );
  }, "");
}
export function Trend({ rows }: { rows: StatsResult["results"] }) {
  const dates = new Map<number, number>();
  for (const row of rows) {
    if (!row.submitted_at) continue;
    const day = Math.floor(Date.parse(row.submitted_at) / 86400000);
    if (Number.isFinite(day)) dates.set(day, (dates.get(day) ?? 0) + 1);
  }
  const counts = [...dates].sort(([a], [b]) => a - b);
  if (counts.length < 2) return null;
  const first = counts[0][0],
    last = counts[counts.length - 1][0];
  const peak = Math.max(...dates.values());
  const points = counts.map(([day, y]) => [
    12 + ((day - first) / (last - first)) * 576,
    130 - (y / peak) * 110,
  ]);
  const format = (day: number) =>
    new Date(day * 86400000).toISOString().slice(0, 10);
  return (
    <section className="account-card">
      <h2>Submissions by day</h2>
      <p>Days with submitted results · UTC · Peak {peak}</p>
      <svg
        role="img"
        aria-label="Daily submission counts"
        width="100%"
        viewBox="0 0 600 144"
      >
        <path
          d="M12 20H588 M12 75H588 M12 130H588"
          stroke="var(--line)"
          strokeDasharray="3 4"
        />
        <path
          d={curve(points)}
          fill="none"
          stroke="var(--river)"
          strokeWidth={3}
        />
        {points.map(([x, y], i) => (
          <circle key={x} cx={x} cy={y} fill="var(--ink)" r={4}>
            <title>
              {format(counts[i][0])} · {counts[i][1]}
            </title>
          </circle>
        ))}
      </svg>
      <div className="between">
        <small>{format(first)}</small>
        <small>{format(last)}</small>
      </div>
      <details>
        <summary>Daily counts</summary>
        {counts.map(([day, total]) => (
          <p key={day}>
            {format(day)} · {total}
          </p>
        ))}
      </details>
    </section>
  );
}

// In circumference units, a round cap extends each end by half a stroke.
// Very small slivers use flat ends to avoid inflating the underlying value.
export function Completion({ percent }: { percent: number }) {
  const radius = 19,
    stroke = 5,
    total = 2 * Math.PI * radius;
  const done = (total * Math.max(0, Math.min(100, percent))) / 100;
  return (
    <svg
      className="completion"
      width={48}
      height={48}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      {[done, total - done].map((length, i) => {
        if (!length) return null;
        const rounded = Math.min(done, total - done) > stroke + 3;
        const start = (i ? done : 0) + (rounded ? (stroke + 3) / 2 : 0);
        const visible = length - (rounded ? stroke + 3 : 0);
        return (
          <circle
            key={i}
            cx={24}
            cy={24}
            r={radius}
            fill="none"
            stroke={i ? "var(--mist)" : "var(--lime)"}
            strokeWidth={stroke}
            strokeLinecap={rounded ? "round" : "butt"}
            strokeDasharray={visible + " " + (total - visible)}
            transform={"rotate(" + ((start * 360) / total - 90) + " 24 24)"}
          />
        );
      })}
    </svg>
  );
}
