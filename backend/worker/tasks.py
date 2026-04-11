from backend.worker.celery_app import celery


@celery.task(name="backend.worker.tasks.process_video")
def process_video(video_id: str, job_id: str):
    pass
