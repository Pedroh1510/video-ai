// frontend/src/components/VideoPlayer.tsx
import { useEffect, useRef, useState } from "react";
import videojs from "video.js";
import type { Detection } from "../types";

// class-name to color mapping (consistent per session)
const CLASS_COLORS: Record<string, string> = {};
const PALETTE = ["#00ff88", "#ff6b35", "#ffbe0b", "#00bfff", "#ff69b4", "#7cfc00"];
let colorIdx = 0;
function colorFor(cls: string): string {
  if (!CLASS_COLORS[cls]) {
    CLASS_COLORS[cls] = PALETTE[colorIdx % PALETTE.length];
    colorIdx++;
  }
  return CLASS_COLORS[cls];
}

interface Props {
  videoId: string;
  videoUrl: string;
  detections: Detection[];       // ALL frame detections (all_frames=true)
  onTimeUpdate: (t: number) => void;
  seekTo: number | null;         // when set, player seeks to this time
}

export function VideoPlayer({ videoId: _videoId, videoUrl, detections, onTimeUpdate, seekTo }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<ReturnType<typeof videojs> | null>(null);
  const currentTimeRef = useRef(0);
  const [duration, setDuration] = useState(0);
  const detectionsRef = useRef<Detection[]>(detections);
  const onTimeUpdateRef = useRef(onTimeUpdate);

  useEffect(() => { detectionsRef.current = detections; }, [detections]);
  useEffect(() => { onTimeUpdateRef.current = onTimeUpdate; }, [onTimeUpdate]);

  useEffect(() => {
    if (!videoRef.current) return;
    const player = videojs(videoRef.current, { controls: true, fluid: true });
    player.src({ src: videoUrl, type: "video/mp4" });
    playerRef.current = player;

    player.on("loadedmetadata", () => {
      setDuration(player.duration() as number);
    });

    player.on("timeupdate", () => {
      const t = player.currentTime() as number;
      currentTimeRef.current = t;
      onTimeUpdateRef.current(t);
      drawBBoxes(t);
    });

    return () => {
      player.dispose();
    };
  }, [videoUrl]);

  useEffect(() => {
    if (seekTo !== null && playerRef.current) {
      playerRef.current.currentTime(seekTo);
    }
  }, [seekTo]);

  const drawBBoxes = (currentTime: number) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    canvas.width = video.clientWidth;
    canvas.height = video.clientHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scaleX = video.clientWidth / (video.videoWidth || 1);
    const scaleY = video.clientHeight / (video.videoHeight || 1);

    // Find detections within 1 frame of current time
    const fps = 30;
    const frameWindow = 1 / fps;
    const visible = detectionsRef.current.filter(
      (d) => Math.abs(d.timestamp_seconds - currentTime) <= frameWindow
    );

    visible.forEach((d) => {
      const color = colorFor(d.class_name);
      const x = d.bbox.x * scaleX;
      const y = d.bbox.y * scaleY;
      const w = d.bbox.w * scaleX;
      const h = d.bbox.h * scaleY;

      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = color;
      ctx.font = "11px monospace";
      const label = `${d.class_name} #${d.track_id} ${Math.round(d.confidence * 100)}%`;
      ctx.fillRect(x, y - 16, ctx.measureText(label).width + 4, 16);
      ctx.fillStyle = "#000";
      ctx.fillText(label, x + 2, y - 3);
    });
  };

  return (
    <div
      data-testid="video-container"
      style={{ position: "relative", flex: 1, background: "#000", display: "flex", flexDirection: "column" }}
    >
      <div data-vjs-player style={{ flex: 1 }}>
        <video ref={videoRef} className="video-js vjs-big-play-centered" />
      </div>
      <canvas
        ref={canvasRef}
        data-testid="bbox-canvas"
        style={{ position: "absolute", top: 0, left: 0, right: 0, pointerEvents: "none" }}
      />
      <div
        data-testid="timeline-markers"
        style={{ position: "relative", height: 20, background: "#111", cursor: "pointer", flexShrink: 0 }}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = (e.clientX - rect.left) / rect.width;
          playerRef.current?.currentTime(pct * duration);
        }}
      >
        {detections
          .filter((d) => d.event_type !== null && duration > 0)
          .map((d) => (
            <div
              key={d.id}
              title={`${d.class_name} ${d.event_type} @ ${d.timestamp_seconds.toFixed(2)}s`}
              style={{
                position: "absolute",
                left: `${(d.timestamp_seconds / duration) * 100}%`,
                top: 2,
                width: 3,
                height: 16,
                background: colorFor(d.class_name),
                borderRadius: 1,
                transform: "translateX(-50%)",
              }}
            />
          ))}
      </div>
    </div>
  );
}
