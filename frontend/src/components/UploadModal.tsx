// frontend/src/components/UploadModal.tsx
import { useState } from "react";
import { api } from "../api/client";

interface Props {
  open: boolean;
  onClose: () => void;
  onUploaded: (videoId: string, jobId: string) => void;
}

export function UploadModal({ open, onClose, onUploaded }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  if (!open) return null;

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
        <input
          data-testid="file-input"
          type="file"
          accept="video/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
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
