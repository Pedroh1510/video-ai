# backend/worker/cleanup.py
import os
from datetime import datetime, timezone

from backend.worker.celery_app import celery
from backend.models import Video, Job, Detection


def _run_cleanup(db):
    """Separated for testability."""
    now = datetime.now(timezone.utc)
    expired = db.query(Video).filter(Video.expires_at < now).all()

    for video in expired:
        if os.path.exists(video.original_path):
            os.remove(video.original_path)
        db.query(Detection).filter(Detection.video_id == video.id).delete()
        db.query(Job).filter(Job.video_id == video.id).delete()
        db.delete(video)

    db.commit()
    return len(expired)


@celery.task(name="backend.worker.cleanup.cleanup_expired")
def cleanup_expired():
    from backend.database import SessionLocal
    db = SessionLocal()
    try:
        count = _run_cleanup(db)
        return {"deleted": count}
    finally:
        db.close()
