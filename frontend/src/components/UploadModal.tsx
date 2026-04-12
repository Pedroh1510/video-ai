// frontend/src/components/UploadModal.tsx
import { useState, useRef } from "react";
import { api } from "../api/client";

interface Props {
  open: boolean;
  onClose: () => void;
  onUploaded: (videoId: string, jobId: string) => void;
}

export function UploadModal({ open, onClose, onUploaded }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleFile = (f: File | null | undefined) => {
    if (f && f.type.startsWith("video/")) setFile(f);
  };

  const handleSubmit = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.uploadVideo(file);
      onUploaded(res.video_id, res.job_id);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#1a1a2e", padding: 24, borderRadius: 8, minWidth: 360 }}>
        <h2>Selecione um vídeo</h2>
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files[0]);
          }}
          style={{
            border: `2px dashed ${dragging ? "#00ff88" : "#555"}`,
            borderRadius: 6,
            padding: "24px 16px",
            textAlign: "center",
            cursor: "pointer",
            background: dragging ? "rgba(0,255,136,0.05)" : "transparent",
            transition: "border-color 0.15s, background 0.15s",
          }}
        >
          <input
            ref={inputRef}
            data-testid="file-input"
            type="file"
            accept="video/*"
            style={{ display: "none" }}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          {file ? (
            <span style={{ color: "#00ff88" }}>{file.name}</span>
          ) : (
            <span style={{ color: "#aaa" }}>Arraste um vídeo aqui ou clique para selecionar</span>
          )}
        </div>
        <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
          <button onClick={handleSubmit} disabled={!file || uploading}>
            {uploading ? "Enviando..." : "Enviar"}
          </button>
          <button onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}
