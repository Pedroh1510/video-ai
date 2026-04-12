// frontend/src/api/client.ts
import type { Video, Job, Detection, AppConfig } from "../types";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = options ? await fetch(url, options) : await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  if (res.status === 204 || typeof res.json !== "function") return undefined as T;
  return res.json();
}

export const api = {
  listVideos: () => request<Video[]>("/api/videos"),

  getVideo: (id: string) => request<Video>(`/api/videos/${id}`),

  uploadVideo: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ video_id: string; job_id: string }>("/api/videos/upload", {
      method: "POST",
      body: form,
    });
  },

  deleteVideo: (id: string) =>
    request<void>(`/api/videos/${id}`, { method: "DELETE" }),

  getJob: (videoId: string) => request<Job>(`/api/videos/${videoId}/job`),

  getDetections: (
    videoId: string,
    params?: { class_name?: string; frame?: number; all_frames?: boolean }
  ) => {
    const qs = new URLSearchParams();
    if (params?.class_name) qs.set("class_name", params.class_name);
    if (params?.frame !== undefined) qs.set("frame", String(params.frame));
    if (params?.all_frames) qs.set("all_frames", "true");
    const query = qs.toString();
    return request<Detection[]>(
      `/api/videos/${videoId}/detections${query ? `?${query}` : ""}`
    );
  },

  getConfig: () => request<AppConfig>("/api/config"),

  patchConfig: (data: Partial<AppConfig>) =>
    request<AppConfig>("/api/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
};
