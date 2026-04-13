// frontend/src/__tests__/Home.test.tsx
import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Home } from "../pages/Home";
import { api } from "../api/client";
import type { Video } from "../types";

vi.mock("../api/client");

class MockEventSource {
  static instances: MockEventSource[] = [];
  url: string;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  close = vi.fn();
  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }
}

const mockVideos: Video[] = [
  {
    id: "v1",
    filename: "cam.mp4",
    status: "done",
    created_at: "2026-04-01T00:00:00Z",
    expires_at: "2026-04-08T00:00:00Z",
    duration_seconds: 120,
    fps: 30,
    detection_count: 5,
  },
];

describe("Home", () => {
  beforeEach(() => {
    MockEventSource.instances = [];
    vi.stubGlobal("EventSource", MockEventSource);
    vi.mocked(api.listVideos).mockResolvedValue(mockVideos);
  });

  it("renders video list after loading", async () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    await waitFor(() => {
      expect(screen.getByText("cam.mp4")).toBeInTheDocument();
    });
  });

  it("shows detection count", async () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    await waitFor(() => {
      expect(screen.getByText(/5 detecções/)).toBeInTheDocument();
    });
  });

  it("shows empty state when no videos", async () => {
    vi.mocked(api.listVideos).mockResolvedValue([]);
    render(<MemoryRouter><Home /></MemoryRouter>);
    await waitFor(() => {
      expect(screen.getByText(/nenhum vídeo/i)).toBeInTheDocument();
    });
  });

  it("shows upload button", async () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByText(/upload/i)).toBeInTheDocument();
  });

  it("shows progress for processing video", async () => {
    vi.mocked(api.listVideos).mockResolvedValue([
      { ...mockVideos[0], status: "processing", detection_count: 0 },
    ]);
    render(<MemoryRouter><Home /></MemoryRouter>);
    await waitFor(() => {
      expect(screen.getByText(/processing/i)).toBeInTheDocument();
    });
    expect(MockEventSource.instances.length).toBeGreaterThan(0);
    expect(MockEventSource.instances[0].url).toContain("/api/videos/v1/status/stream");
  });
});
