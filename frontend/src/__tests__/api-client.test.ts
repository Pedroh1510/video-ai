// frontend/src/__tests__/api-client.test.ts
import { vi, describe, it, expect, beforeEach } from "vitest";
import { api } from "../api/client";

describe("api client", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("listVideos calls GET /api/videos", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => [],
    });
    const result = await api.listVideos();
    expect(fetch).toHaveBeenCalledWith("/api/videos");
    expect(result).toEqual([]);
  });

  it("getDetections calls correct URL with params", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => [],
    });
    await api.getDetections("vid-1", { class_name: "person" });
    const url = (fetch as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(url).toContain("/api/videos/vid-1/detections");
    expect(url).toContain("class_name=person");
  });

  it("deleteVideo calls DELETE /api/videos/{id}", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true });
    await api.deleteVideo("vid-1");
    expect(fetch).toHaveBeenCalledWith("/api/videos/vid-1", { method: "DELETE" });
  });
});
