import { Plus, X } from "lucide-react";
import type { WeeklyAvailability, WeeklySlot } from "./booking";

const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function WeeklyHours({
  value,
  onChange,
}: {
  value: WeeklyAvailability;
  onChange: (hours: WeeklyAvailability) => void;
}) {
  return (
    <div className="weekly-hours">
      {days.map((name) => {
        const day = name.slice(0, 3).toLowerCase();
        const slots = value[day] ?? [];
        const update = (next: WeeklySlot[]) =>
          onChange({ ...value, [day]: next });
        return (
          <div key={day} className="hours-line">
            <strong>{name}</strong>
            <div>
              {!slots.length && <span>Unavailable</span>}
              {slots.map((slot, i) => (
                <div className="hours-range" key={i}>
                  {(["start", "end"] as const).map((field, index) => (
                    <label key={field}>
                      {index === 1 && <span aria-hidden>–</span>}
                      <input
                        type="time"
                        aria-label={day + " " + field + " " + (i + 1)}
                        value={slot[field]}
                        onChange={(e) =>
                          update(
                            slots.map((s, j) =>
                              i === j ? { ...s, [field]: e.target.value } : s,
                            ),
                          )
                        }
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    aria-label={"Remove " + name + " slot " + (i + 1)}
                    onClick={() => update(slots.filter((_, j) => j !== i))}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              aria-label={"Add slot for " + name}
              title="Add slot"
              onClick={() =>
                update([...slots, { start: "10:00", end: "11:00" }])
              }
            >
              <Plus size={18} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function hoursText(hours: WeeklyAvailability) {
  return days
    .flatMap((name) => {
      const slots = hours[name.slice(0, 3).toLowerCase()];
      return slots?.length
        ? [name + " " + slots.map((s) => s.start + "–" + s.end).join(", ")]
        : [];
    })
    .join("\n");
}
