// frontend/src/pages/Player.tsx
import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api/client";
import type { Video, Detection } from "../types";
import { VideoPlayer } from "../components/VideoPlayer";
import { DetectionSidebar } from "../components/DetectionSidebar";

export function Player() {
  const { videoId } = useParams<{ videoId: string }>();
  const [video, setVideo] = useState<Video | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [allDetections, setAllDetections] = useState<Detection[]>([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [seekTo, setSeekTo] = useState<number | null>(null);
  const [selectedClass, setSelectedClass] = useState<string | null>(null);

  useEffect(() => {
    if (!videoId) return;
    api.getVideo(videoId).then(setVideo).catch(() => {});
    api.getDetections(videoId).then(setDetections).catch(() => {});
    api.getDetections(videoId, { all_frames: true }).then(setAllDetections).catch(() => {});
  }, [videoId]);

  const handleSeek = useCallback((t: number) => {
    setSeekTo(t);
    setTimeout(() => setSeekTo(null), 100);
  }, []);

  if (!video || !videoId) return <div>Carregando...</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "#0f0f1a" }}>
      <div style={{ padding: "8px 16px", background: "#1a1a2e", display: "flex", alignItems: "center", gap: 16 }}>
        <Link to="/" style={{ color: "#aaa" }}>← Voltar</Link>
        <strong style={{ color: "#fff" }}>{video.filename}</strong>
        <span style={{ color: "#aaa", fontSize: 12 }}>{detections.length} eventos</span>
      </div>
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        <VideoPlayer
          videoId={videoId}
          videoUrl={`/api/videos/${videoId}/stream`}
          detections={allDetections}
          onTimeUpdate={setCurrentTime}
          seekTo={seekTo}
          selectedClass={selectedClass}
        />
        <DetectionSidebar
          detections={detections}
          onSeek={handleSeek}
          currentTime={currentTime}
          selectedClass={selectedClass}
          onClassChange={setSelectedClass}
        />
      </div>
    </div>
  );
}
