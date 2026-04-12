// frontend/src/__tests__/VideoPlayer.test.tsx
import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { VideoPlayer } from "../components/VideoPlayer";
import type { Detection } from "../types";

// video.js cannot run in jsdom — mock it
vi.mock("video.js", () => ({
  default: vi.fn(() => ({
    src: vi.fn(),
    on: vi.fn(),
    currentTime: vi.fn().mockReturnValue(0),
    dispose: vi.fn(),
  })),
}));

const detections: Detection[] = [
  { id: "d1", video_id: "v1", track_id: 1, class_name: "person", confidence: 0.9,
    frame: 0, timestamp_seconds: 0.0, bbox: { x: 10, y: 20, w: 50, h: 100 }, event_type: null },
];

describe("VideoPlayer", () => {
  it("renders video container", () => {
    render(
      <VideoPlayer
        videoId="v1"
        videoUrl="/api/videos/v1/stream"
        detections={detections}
        onTimeUpdate={vi.fn()}
        seekTo={null}
      />
    );
    expect(screen.getByTestId("video-container")).toBeInTheDocument();
  });

  it("renders canvas overlay", () => {
    render(
      <VideoPlayer
        videoId="v1"
        videoUrl="/api/videos/v1/stream"
        detections={detections}
        onTimeUpdate={vi.fn()}
        seekTo={null}
      />
    );
    expect(screen.getByTestId("bbox-canvas")).toBeInTheDocument();
  });

  it("renders timeline markers container", () => {
    render(
      <VideoPlayer
        videoId="v1"
        videoUrl="/api/videos/v1/stream"
        detections={detections}
        onTimeUpdate={vi.fn()}
        seekTo={null}
      />
    );
    expect(screen.getByTestId("timeline-markers")).toBeInTheDocument();
  });
});
