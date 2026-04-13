// frontend/src/components/VideoPlayer.tsx
import { useEffect, useRef, useState } from "react";
import videojs from "video.js";
import "video.js/dist/video-js.css";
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
  selectedClass?: string | null; // when set, only bboxes of this class are drawn
}

export function VideoPlayer({ videoUrl, detections, onTimeUpdate, seekTo, selectedClass = null }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<ReturnType<typeof videojs> | null>(null);
  const currentTimeRef = useRef(0);
  const [duration, setDuration] = useState(0);
  const detectionsRef = useRef<Detection[]>(detections);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const selectedClassRef = useRef<string | null>(selectedClass);

  useEffect(() => { detectionsRef.current = detections; }, [detections]);
  useEffect(() => { onTimeUpdateRef.current = onTimeUpdate; }, [onTimeUpdate]);
  useEffect(() => { selectedClassRef.current = selectedClass; }, [selectedClass]);

  const drawBBoxes = (currentTime: number) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || !video.videoWidth || !video.videoHeight) return;

    // Compute actual rendered video area inside the element (object-fit: contain)
    const elW = video.clientWidth;
    const elH = video.clientHeight;
    const videoAspect = video.videoWidth / video.videoHeight;
    const elAspect = elW / elH;

    let renderW: number, renderH: number, offsetX: number, offsetY: number;
    if (elAspect > videoAspect) {
      // Pillarboxed (black bars left/right)
      renderH = elH;
      renderW = renderH * videoAspect;
      offsetX = (elW - renderW) / 2;
      offsetY = 0;
    } else {
      // Letterboxed (black bars top/bottom)
      renderW = elW;
      renderH = renderW / videoAspect;
      offsetX = 0;
      offsetY = (elH - renderH) / 2;
    }

    // Position canvas exactly over the rendered video frame
    const videoRect = video.getBoundingClientRect();
    const containerRect = canvas.parentElement!.getBoundingClientRect();
    canvas.style.left = `${videoRect.left - containerRect.left + offsetX}px`;
    canvas.style.top = `${videoRect.top - containerRect.top + offsetY}px`;
    canvas.style.right = "auto";
    canvas.style.width = `${renderW}px`;
    canvas.style.height = `${renderH}px`;

    canvas.width = Math.round(renderW);
    canvas.height = Math.round(renderH);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scaleX = renderW / video.videoWidth;
    const scaleY = renderH / video.videoHeight;

    // Find detections within 1 frame of current time, filtered by selected class
    const fps = 30;
    const frameWindow = 1 / fps;
    const cls = selectedClassRef.current;
    const visible = detectionsRef.current.filter(
      (d) =>
        Math.abs(d.timestamp_seconds - currentTime) <= frameWindow &&
        (cls === null || d.class_name === cls)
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

  useEffect(() => {
    if (!videoRef.current) return;
    const player = videojs(videoRef.current, { controls: true, fill: true });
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

  // Redraw bboxes immediately when filter changes (player may be paused)
  useEffect(() => {
    drawBBoxes(currentTimeRef.current);
  }, [selectedClass]);

  return (
    <div
      data-testid="video-container"
      style={{ position: "relative", flex: 1, minHeight: 0, background: "#000", display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
      <div data-vjs-player style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
        <video ref={videoRef} className="video-js vjs-big-play-centered" />
      </div>
      <canvas
        ref={canvasRef}
        data-testid="bbox-canvas"
        style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none" }}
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
          .filter((d) => d.event_type !== null && duration > 0 && (selectedClass === null || d.class_name === selectedClass))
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
