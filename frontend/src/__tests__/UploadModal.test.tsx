// frontend/src/__tests__/UploadModal.test.tsx
import { vi, describe, it, expect } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { UploadModal } from "../components/UploadModal";
import { api } from "../api/client";

vi.mock("../api/client");

describe("UploadModal", () => {
  it("renders when open=true", () => {
    render(<UploadModal open={true} onClose={vi.fn()} onUploaded={vi.fn()} />);
    expect(screen.getByText(/selecione/i)).toBeInTheDocument();
  });

  it("does not render when open=false", () => {
    const { container } = render(
      <UploadModal open={false} onClose={vi.fn()} onUploaded={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("calls onClose when cancel button clicked", () => {
    const onClose = vi.fn();
    render(<UploadModal open={true} onClose={onClose} onUploaded={vi.fn()} />);
    fireEvent.click(screen.getByText(/cancelar/i));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls api.uploadVideo and onUploaded after file selected", async () => {
    vi.mocked(api.uploadVideo).mockResolvedValue({ video_id: "v1", job_id: "j1" });
    const onUploaded = vi.fn();
    render(<UploadModal open={true} onClose={vi.fn()} onUploaded={onUploaded} />);

    const input = screen.getByTestId("file-input") as HTMLInputElement;
    const file = new File(["data"], "video.mp4", { type: "video/mp4" });
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.click(screen.getByText(/enviar/i));

    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith("v1", "j1"));
  });
});
