import { useRef, useState, useEffect } from "react";
import { X, Minus, GripHorizontal, Calculator } from "lucide-react";

export function Graph({ close }: { close: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const [mini, minimize] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  function clamp(left: number, top: number) {
    const el = panel.current!;
    el.style.left =
      Math.max(0, Math.min(innerWidth - el.offsetWidth, left)) + "px";
    el.style.top =
      Math.max(0, Math.min(innerHeight - el.offsetHeight, top)) + "px";
  }
  useEffect(() => {
    const el = panel.current!;
    const observer = new ResizeObserver(() =>
      clamp(el.offsetLeft, el.offsetTop),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      className="sat-graph"
      data-mini={mini}
      ref={panel}
      role="region"
      aria-label="Graphing calculator"
    >
      <div>
        <strong
          onPointerDown={(e) => {
            const el = panel.current!;
            drag.current = {
              x: e.clientX - el.offsetLeft,
              y: e.clientY - el.offsetTop,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={() => (drag.current = null)}
          onPointerMove={(e) => {
            if (drag.current)
              clamp(e.clientX - drag.current.x, e.clientY - drag.current.y);
          }}
        >
          <GripHorizontal /> Desmos
        </strong>
        <button
          aria-label={mini ? "Restore" : "Minimize"}
          onClick={() => minimize(!mini)}
        >
          {mini ? <Calculator /> : <Minus />}
        </button>
        <button aria-label="Close calculator" onClick={close}>
          <X />
        </button>
      </div>
      <iframe
        hidden={mini}
        title="Desmos graphing calculator"
        referrerPolicy="no-referrer"
        src="https://www.desmos.com/calculator?lang=en"
      />
    </div>
  );
}
export function Reference({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sat-reference"
      onClose={close}
      aria-label="Math reference"
    >
      <div>
        <h2>Math reference</h2>
        <button
          aria-label="Close reference"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
      </div>
      <dl>
        {[
          ["Circle", "A = πr²     C = 2πr"],
          ["Rectangle", "A = ℓw"],
          ["Triangle", "A = ½bh     Interior angles sum to 180°"],
          ["Right triangle", "a² + b² = c²     (c is the hypotenuse)"],
          [
            "Special triangles",
            "30°–60°–90°    1 : √3 : 2\n45°–45°–90°    1 : 1 : √2",
          ],
          ["Rectangular prism", "V = ℓwh"],
          ["Cylinder", "V = πr²h"],
          ["Sphere", "V = 4πr³ / 3"],
          ["Cone", "V = πr²h / 3"],
          ["Rectangular pyramid", "V = ℓwh / 3"],
          ["Full circle", "360° = 2π radians"],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  );
}

type RangePair = [number, number];
export function PassageText({
  text,
  active,
  storageKey,
}: {
  text: string;
  active: boolean;
  storageKey: string;
}) {
  const [marks, set] = useState<RangePair[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey) || "[]");
    } catch {
      return [];
    }
  });
  function save(next: RangePair[]) {
    set(next);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* storage may be unavailable */
    }
  }
  function highlight(el: HTMLElement) {
    const selection = getSelection();
    if (!active || !selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;
    const prefix = range.cloneRange();
    prefix.selectNodeContents(el);
    prefix.setEnd(range.startContainer, range.startOffset);
    const start = prefix.toString().length,
      end = start + range.toString().length;
    const merged: RangePair[] = [];
    for (const pair of [...marks, [start, end] as RangePair].sort(
      (a, b) => a[0] - b[0],
    )) {
      const last = merged.at(-1);
      if (last && last[1] >= pair[0]) last[1] = Math.max(last[1], pair[1]);
      else merged.push(pair);
    }
    selection.removeAllRanges();
    save(merged);
  }
  return (
    <>
      <p
        className="sat-copy"
        data-annotate={active}
        onPointerUp={(e) => highlight(e.currentTarget)}
        onKeyUp={(e) => highlight(e.currentTarget)}
        tabIndex={active ? 0 : undefined}
      >
        {marks.map(([a, b], i) => (
          <span key={a}>
            {text.slice(i ? marks[i - 1][1] : 0, a)}
            <mark>{text.slice(a, b)}</mark>
          </span>
        ))}
        {text.slice(marks.at(-1)?.[1] ?? 0)}
      </p>
      {active && marks.length > 0 && (
        <button onClick={() => save([])}>Clear highlights</button>
      )}
    </>
  );
}
