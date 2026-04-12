// frontend/src/pages/Home.tsx
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Video } from "../types";
import { UploadModal } from "../components/UploadModal";

const statusColor: Record<string, string> = {
  done: "#00ff88",
  pending: "#aaaaaa",
  failed: "#e94560",
};

function ProgressBar({ videoId, onDone }: { videoId: string; onDone: () => void }) {
  const [progress, setProgress] = useState(0);
  const onDoneRef = useRef(onDone);
  useEffect(() => { onDoneRef.current = onDone; });

  useEffect(() => {
    const es = new EventSource(`/api/videos/${videoId}/status/stream`);
    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        setProgress(data.progress ?? 0);
        if (data.status === "done" || data.status === "failed") {
          es.close();
          onDoneRef.current();
        }
      } catch {
        // ignore malformed frames
      }
    };
    es.onerror = () => {
      es.close();
      onDoneRef.current();
    };
    return () => es.close();
  }, [videoId]);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span>processing</span>
      <div style={{ width: 80, height: 6, background: "#333", borderRadius: 3 }}>
        <div style={{ width: `${progress}%`, height: "100%", background: "#ffbe0b", borderRadius: 3 }} />
      </div>
      <span style={{ fontSize: 10, color: "#aaa" }}>{progress}%</span>
    </div>
  );
}

export function Home() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);

  const refresh = () => api.listVideos().then(setVideos).catch(() => {});

  useEffect(() => {
    api.listVideos()
      .then((v) => { setVideos(v); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div style={{ padding: 24, maxWidth: 900, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>VideoAI</h1>
        <button onClick={() => setShowUpload(true)}>Upload</button>
      </div>
      <UploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        onUploaded={() => { setShowUpload(false); refresh(); }}
      />

      {loading ? (
        <div>Carregando...</div>
      ) : videos.length === 0 ? (
        <p>Nenhum vídeo encontrado. Faça um upload para começar.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {videos.map((v) => (
            <li key={v.id} style={{ marginBottom: 8, padding: 12, border: "1px solid #333", borderRadius: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <strong>{v.filename}</strong>
                  {v.status === "processing" ? (
                    <ProgressBar videoId={v.id} onDone={() => {
                      api.listVideos().then(setVideos);
                    }} />
                  ) : (
                    <span style={{ marginLeft: 12, color: statusColor[v.status] }}>{v.status}</span>
                  )}
                  <span style={{ marginLeft: 12, color: "#aaa" }}>{v.detection_count} detecções</span>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {v.status === "done" && (
                    <Link to={`/player/${v.id}`} style={{ textDecoration: "none" }}>
                      <span style={{ cursor: "pointer", padding: "4px 8px", border: "1px solid #555", borderRadius: 4 }}>Abrir</span>
                    </Link>
                  )}
                  <button onClick={async () => {
                    await api.deleteVideo(v.id);
                    setVideos((prev) => prev.filter((x) => x.id !== v.id));
                  }}>Deletar</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
