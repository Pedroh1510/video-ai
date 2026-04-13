// frontend/src/__tests__/DetectionSidebar.test.tsx
import { vi, describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { DetectionSidebar } from "../components/DetectionSidebar";
import type { Detection } from "../types";

const detections: Detection[] = [
  { id: "d1", video_id: "v1", track_id: 1, class_name: "person", confidence: 0.94,
    frame: 10, timestamp_seconds: 0.33, bbox: { x: 10, y: 10, w: 50, h: 100 }, event_type: "enter" },
  { id: "d2", video_id: "v1", track_id: 2, class_name: "car", confidence: 0.88,
    frame: 30, timestamp_seconds: 1.0, bbox: { x: 20, y: 20, w: 80, h: 60 }, event_type: "enter" },
  { id: "d3", video_id: "v1", track_id: 1, class_name: "person", confidence: 0.91,
    frame: 80, timestamp_seconds: 2.67, bbox: { x: 10, y: 10, w: 50, h: 100 }, event_type: "exit" },
];

// Controlled wrapper that mirrors how Player.tsx uses the component
function ControlledSidebar(props: { onSeek?: (timestamp: number) => void; currentTime?: number }) {
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  return (
    <DetectionSidebar
      detections={detections}
      onSeek={props.onSeek ?? vi.fn()}
      currentTime={props.currentTime ?? 0}
      selectedClass={selectedClass}
      onClassChange={setSelectedClass}
    />
  );
}

describe("DetectionSidebar", () => {
  it("renders all detections", () => {
    render(<ControlledSidebar />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("filters by class when chip clicked", () => {
    render(<ControlledSidebar />);
    fireEvent.click(screen.getByText("person"));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("resets filter when same chip clicked again", () => {
    render(<ControlledSidebar />);
    fireEvent.click(screen.getByText("person"));
    fireEvent.click(screen.getByText("person"));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("calls onSeek with timestamp when item clicked", () => {
    const onSeek = vi.fn();
    render(<ControlledSidebar onSeek={onSeek} />);
    fireEvent.click(screen.getAllByRole("listitem")[0]);
    expect(onSeek).toHaveBeenCalledWith(0.33);
  });

  it("highlights item closest to currentTime", () => {
    render(<ControlledSidebar currentTime={1.0} />);
    const items = screen.getAllByRole("listitem");
    expect(items[1]).toHaveAttribute("data-active", "true");
  });
});
