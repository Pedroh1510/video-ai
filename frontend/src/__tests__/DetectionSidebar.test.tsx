// frontend/src/__tests__/DetectionSidebar.test.tsx
import { vi, describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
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

describe("DetectionSidebar", () => {
  it("renders all detections", () => {
    render(<DetectionSidebar detections={detections} onSeek={vi.fn()} currentTime={0} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("filters by class when chip clicked", () => {
    render(<DetectionSidebar detections={detections} onSeek={vi.fn()} currentTime={0} />);
    fireEvent.click(screen.getByText("person"));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("calls onSeek with timestamp when item clicked", () => {
    const onSeek = vi.fn();
    render(<DetectionSidebar detections={detections} onSeek={onSeek} currentTime={0} />);
    fireEvent.click(screen.getAllByRole("listitem")[0]);
    expect(onSeek).toHaveBeenCalledWith(0.33);
  });

  it("highlights item closest to currentTime", () => {
    render(<DetectionSidebar detections={detections} onSeek={vi.fn()} currentTime={1.0} />);
    const items = screen.getAllByRole("listitem");
    expect(items[1]).toHaveAttribute("data-active", "true");
  });
});
