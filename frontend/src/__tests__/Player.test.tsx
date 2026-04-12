// frontend/src/__tests__/Player.test.tsx
import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Player } from "../pages/Player";
import { api } from "../api/client";
import type { Video, Detection } from "../types";

vi.mock("../api/client");
vi.mock("../components/VideoPlayer", () => ({
  VideoPlayer: () => <div data-testid="video-player-mock" />,
}));
vi.mock("../components/DetectionSidebar", () => ({
  DetectionSidebar: ({ detections }: { detections: Detection[] }) => (
    <div data-testid="sidebar-mock">{detections.length} detections</div>
  ),
}));

const mockVideo: Video = {
  id: "v1", filename: "cam.mp4", status: "done",
  created_at: "2026-04-01T00:00:00Z", expires_at: "2026-04-08T00:00:00Z",
  duration_seconds: 60, fps: 30, detection_count: 2,
};

describe("Player", () => {
  beforeEach(() => {
    vi.mocked(api.getVideo).mockResolvedValue(mockVideo);
    vi.mocked(api.getDetections).mockResolvedValue([]);
  });

  const renderPlayer = () =>
    render(
      <MemoryRouter initialEntries={["/player/v1"]}>
        <Routes>
          <Route path="/player/:videoId" element={<Player />} />
        </Routes>
      </MemoryRouter>
    );

  it("renders video player", async () => {
    renderPlayer();
    await waitFor(() => expect(screen.getByTestId("video-player-mock")).toBeInTheDocument());
  });

  it("renders detection sidebar", async () => {
    renderPlayer();
    await waitFor(() => expect(screen.getByTestId("sidebar-mock")).toBeInTheDocument());
  });

  it("shows filename in header", async () => {
    renderPlayer();
    await waitFor(() => expect(screen.getByText("cam.mp4")).toBeInTheDocument());
  });
});
