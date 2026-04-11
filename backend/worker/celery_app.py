# backend/worker/celery_app.py
from celery import Celery
from backend.config import settings

celery = Celery(
    "video_ai",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["backend.worker.tasks", "backend.worker.cleanup"],
)

celery.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    beat_schedule={
        "cleanup-expired-videos": {
            "task": "backend.worker.cleanup.cleanup_expired",
            "schedule": 86400,  # daily
        },
    },
)
