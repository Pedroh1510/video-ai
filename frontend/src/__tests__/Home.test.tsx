// frontend/src/__tests__/Home.test.tsx
import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Home } from "../pages/Home";
import { api } from "../api/client";
import type { Video } from "../types";

vi.mock("../api/client");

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
});
