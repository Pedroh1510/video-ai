// frontend/src/types/index.ts
export interface Video {
  id: string;
  filename: string;
  status: "pending" | "processing" | "done" | "failed";
  created_at: string;
  expires_at: string;
  duration_seconds: number | null;
  fps: number | null;
  detection_count: number;
}

export interface Job {
  id: string;
  video_id: string;
  status: "pending" | "processing" | "done" | "failed";
  progress: number;
  error_message: string | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface BBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Detection {
  id: string;
  video_id: string;
  track_id: number;
  class_name: string;
  confidence: number;
  frame: number;
  timestamp_seconds: number;
  bbox: BBox;
  event_type: "enter" | "exit" | null;
}

export interface AppConfig {
  yolo_model: string;
  min_confidence: number;
  exit_frames: number;
  ttl_days: number;
}
