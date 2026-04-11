# backend/worker/tasks.py
import json
import uuid
import os
from datetime import datetime, timezone

import cv2
import redis as redis_lib

from backend.config import settings
from backend.worker.celery_app import celery
from backend.worker.tracker import TrackerState

redis_client = redis_lib.from_url(settings.redis_url)


def _run_processing(video_id: str, job_id: str, db, model_factory=None):
    """Core processing logic — separated for testability."""
    from backend.models import Video, Job, Detection

    job = db.query(Job).filter(Job.id == job_id).first()
    video = db.query(Video).filter(Video.id == video_id).first()

    job.status = "processing"
    job.started_at = datetime.now(timezone.utc)
    db.commit()

    try:
        if model_factory is None:
            from ultralytics import YOLO
            model = YOLO(settings.yolo_model)
        else:
            model = model_factory()

        cap = cv2.VideoCapture(video.original_path)
        if not cap.isOpened():
            raise RuntimeError(f"Cannot open video: {video.original_path}")

        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        duration = total_frames / fps

        db.query(Video).filter(Video.id == video_id).update(
            {"fps": fps, "duration_seconds": duration, "status": "processing"}
        )
        db.commit()

        tracker = TrackerState(exit_frames=settings.exit_frames)
        frame_num = 0

        while True:
            ret, frame = cap.read()
            if not ret:
                break

            results = model.track(frame, persist=True, conf=settings.min_confidence,
                                   verbose=False)
            current_tracks: dict[int, str] = {}

            for r in results:
                if r.boxes.id is None:
                    continue
                ids = r.boxes.id.tolist()
                clss = r.boxes.cls.tolist()
                confs = r.boxes.conf.tolist()
                boxes = r.boxes.xyxy.tolist()

                for tid, cls_id, conf, xyxy in zip(ids, clss, confs, boxes):
                    tid = int(tid)
                    cls_name = r.names[int(cls_id)]
                    current_tracks[tid] = cls_name

                    x1, y1, x2, y2 = xyxy
                    det = Detection(
                        id=str(uuid.uuid4()),
                        video_id=video_id,
                        track_id=tid,
                        class_name=cls_name,
                        confidence=float(conf),
                        frame=frame_num,
                        timestamp_seconds=round(frame_num / fps, 3),
                        bbox_x=float(x1),
                        bbox_y=float(y1),
                        bbox_w=float(x2 - x1),
                        bbox_h=float(y2 - y1),
                        event_type=None,
                    )
                    db.add(det)

            events = tracker.update(current_tracks)
            for ev in events:
                det = db.query(Detection).filter(
                    Detection.video_id == video_id,
                    Detection.track_id == ev["track_id"],
                    Detection.frame == frame_num,
                ).first()
                if det:
                    det.event_type = ev["event_type"]
                else:
                    db.add(Detection(
                        id=str(uuid.uuid4()),
                        video_id=video_id,
                        track_id=ev["track_id"],
                        class_name=ev["class_name"],
                        confidence=0.0,
                        frame=frame_num,
                        timestamp_seconds=round(frame_num / fps, 3),
                        bbox_x=0.0, bbox_y=0.0, bbox_w=0.0, bbox_h=0.0,
                        event_type=ev["event_type"],
                    ))

            db.commit()
            frame_num += 1

            if total_frames > 0:
                progress = min(int((frame_num / total_frames) * 100), 99)
                redis_client.setex(
                    f"job_progress:{video_id}",
                    3600,
                    json.dumps({"status": "processing", "progress": progress}),
                )

        cap.release()

        job.status = "done"
        job.progress = 100
        job.finished_at = datetime.now(timezone.utc)
        db.query(Video).filter(Video.id == video_id).update({"status": "done"})
        db.commit()

        redis_client.setex(
            f"job_progress:{video_id}",
            3600,
            json.dumps({"status": "done", "progress": 100}),
        )

    except Exception as exc:
        job.status = "failed"
        job.error_message = str(exc)
        job.finished_at = datetime.now(timezone.utc)
        db.query(Video).filter(Video.id == video_id).update({"status": "failed"})
        db.commit()
        redis_client.setex(
            f"job_progress:{video_id}",
            3600,
            json.dumps({"status": "failed", "progress": 0, "error": str(exc)}),
        )


@celery.task(name="backend.worker.tasks.process_video")
def process_video(video_id: str, job_id: str):
    from backend.database import SessionLocal
    db = SessionLocal()
    try:
        _run_processing(video_id, job_id, db)
    finally:
        db.close()
