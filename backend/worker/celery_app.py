from celery import Celery
celery = Celery("video_ai", broker="redis://localhost:6379")
