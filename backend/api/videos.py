# backend/api/videos.py
import json
import os
import time
import uuid
from datetime import datetime, timedelta, timezone

import redis as redis_lib
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import Video, Job, Detection
from backend.schemas import VideoOut, JobOut, DetectionOut
from backend.config import settings
from backend.worker.tasks import process_video

router = APIRouter()

redis_client = redis_lib.from_url(settings.redis_url, decode_responses=False)


def _save_upload(file: UploadFile, data_dir: str) -> str:
    uploads_dir = os.path.join(data_dir, "uploads")
    os.makedirs(uploads_dir, exist_ok=True)
    dest = os.path.join(uploads_dir, f"{uuid.uuid4()}_{file.filename}")
    with open(dest, "wb") as f:
        f.write(file.file.read())
    return dest


@router.post("/videos/upload", status_code=202)
def upload_video(file: UploadFile = File(...), db: Session = Depends(get_db)):
    path = _save_upload(file, settings.data_dir)
    now = datetime.now(timezone.utc)

    video = Video(
        id=str(uuid.uuid4()),
        filename=file.filename,
        original_path=path,
        status="pending",
        created_at=now,
        expires_at=now + timedelta(days=settings.ttl_days),
    )
    db.add(video)
    db.flush()

    job = Job(
        id=str(uuid.uuid4()),
        video_id=video.id,
        status="pending",
        progress=0,
    )
    db.add(job)
    db.commit()

    process_video.delay(video.id, job.id)

    return {"video_id": video.id, "job_id": job.id}


@router.get("/videos", response_model=list[VideoOut])
def list_videos(db: Session = Depends(get_db)):
    videos = db.query(Video).all()
    result = []
    for v in videos:
        count = db.query(Detection).filter(
            Detection.video_id == v.id,
            Detection.event_type.isnot(None),
        ).count()
        out = VideoOut.model_validate(v)
        out.detection_count = count
        result.append(out)
    return result


@router.get("/videos/{video_id}/stream")
def stream_video(video_id: str, db: Session = Depends(get_db)):
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video or not os.path.exists(video.original_path):
        raise HTTPException(status_code=404, detail="Video not found")
    return FileResponse(video.original_path, media_type="video/mp4")


@router.get("/videos/{video_id}", response_model=VideoOut)
def get_video(video_id: str, db: Session = Depends(get_db)):
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    count = db.query(Detection).filter(
        Detection.video_id == video_id,
        Detection.event_type.isnot(None),
    ).count()
    out = VideoOut.model_validate(video)
    out.detection_count = count
    return out


@router.delete("/videos/{video_id}", status_code=204)
def delete_video(video_id: str, db: Session = Depends(get_db)):
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    if os.path.exists(video.original_path):
        os.remove(video.original_path)
    db.query(Detection).filter(Detection.video_id == video_id).delete()
    db.query(Job).filter(Job.video_id == video_id).delete()
    db.delete(video)
    db.commit()


@router.get("/videos/{video_id}/job", response_model=JobOut)
def get_job(video_id: str, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.video_id == video_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.get("/videos/{video_id}/detections", response_model=list[DetectionOut])
def get_detections(
    video_id: str,
    class_name: str | None = None,
    frame: int | None = None,
    all_frames: bool = False,
    db: Session = Depends(get_db),
):
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    query = db.query(Detection).filter(Detection.video_id == video_id)

    if frame is not None:
        query = query.filter(Detection.frame == frame)
    elif not all_frames:
        query = query.filter(Detection.event_type.isnot(None))

    if class_name:
        query = query.filter(Detection.class_name == class_name)

    detections = query.order_by(Detection.timestamp_seconds).all()

    return [
        DetectionOut(
            id=d.id,
            video_id=d.video_id,
            track_id=d.track_id,
            class_name=d.class_name,
            confidence=d.confidence,
            frame=d.frame,
            timestamp_seconds=d.timestamp_seconds,
            bbox={"x": d.bbox_x, "y": d.bbox_y, "w": d.bbox_w, "h": d.bbox_h},
            event_type=d.event_type,
        )
        for d in detections
    ]


@router.get("/videos/{video_id}/status/stream")
def stream_status(video_id: str, db: Session = Depends(get_db)):
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    def event_generator():
        key = f"job_progress:{video_id}"
        deadline = time.time() + 1800  # 30 minute max
        while time.time() < deadline:
            raw = redis_client.get(key)
            if raw:
                payload = json.loads(raw)
                yield f"data: {json.dumps(payload)}\n\n"
                if payload.get("status") in ("done", "failed"):
                    break
            else:
                yield f"data: {json.dumps({'status': 'pending', 'progress': 0})}\n\n"
            time.sleep(1)

    return StreamingResponse(event_generator(), media_type="text/event-stream")
