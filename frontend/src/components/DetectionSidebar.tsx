// frontend/src/components/DetectionSidebar.tsx
import type { Detection } from "../types";

interface Props {
  detections: Detection[];
  onSeek: (timestamp: number) => void;
  currentTime: number;
  selectedClass: string | null;
  onClassChange: (cls: string | null) => void;
}

export function DetectionSidebar({ detections, onSeek, currentTime, selectedClass, onClassChange }: Props) {
  const classes = Array.from(new Set(detections.map((d) => d.class_name)));
  const filtered = selectedClass
    ? detections.filter((d) => d.class_name === selectedClass)
    : detections;

  const activeIndex = filtered.reduce(
    (best, d, i) =>
      Math.abs(d.timestamp_seconds - currentTime) <
      Math.abs(filtered[best].timestamp_seconds - currentTime)
        ? i
        : best,
    0
  );

  return (
    <div style={{ width: 220, background: "#1a1a2e", padding: 12, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ marginBottom: 8, display: "flex", gap: 4, flexWrap: "wrap" }}>
        <button
          onClick={() => onClassChange(null)}
          style={{ background: selectedClass === null ? "#e94560" : "#333", color: "#fff", border: "none", borderRadius: 10, padding: "2px 10px", cursor: "pointer" }}
        >
          Todos
        </button>
        {classes.map((cls) => (
          <button
            key={cls}
            onClick={() => onClassChange(selectedClass === cls ? null : cls)}
            style={{ background: selectedClass === cls ? "#e94560" : "#333", color: "#fff", border: "none", borderRadius: 10, padding: "2px 10px", cursor: "pointer" }}
          >
            {cls}
          </button>
        ))}
      </div>
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        {filtered.map((d, i) => (
          <li
            key={d.id}
            role="listitem"
            data-active={i === activeIndex ? "true" : "false"}
            onClick={() => onSeek(d.timestamp_seconds)}
            style={{
              padding: "6px 8px",
              borderRadius: 4,
              cursor: "pointer",
              background: i === activeIndex ? "#e94560" : "#0f3460",
              borderLeft: `3px solid ${d.event_type === "enter" ? "#00ff88" : "#ff6b35"}`,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: "bold" }}>
              {d.timestamp_seconds.toFixed(2)}s · {d.class_name} #{d.track_id}
            </div>
            <div style={{ fontSize: 10, color: "#aaa" }}>
              {d.event_type} · {Math.round(d.confidence * 100)}%
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
