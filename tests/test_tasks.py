# tests/test_tasks.py
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch
import numpy as np

from backend.models import Video, Job, Detection


def _create_video_and_job(db_session):
    vid_id = str(uuid.uuid4())
    job_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    db_session.add(Video(
        id=vid_id, filename="test.mp4",
        original_path="/fake/test.mp4",
        status="pending",
        created_at=now,
        expires_at=now + timedelta(days=7),
    ))
    db_session.add(Job(
        id=job_id, video_id=vid_id,
        status="pending", progress=0,
    ))
    db_session.commit()
    return vid_id, job_id


def _make_mock_yolo_result(track_id, class_id, cls_name, conf, xyxy):
    result = MagicMock()
    box = MagicMock()
    box.id = MagicMock()
    box.id.tolist.return_value = [track_id]
    box.cls.tolist.return_value = [class_id]
    box.conf.tolist.return_value = [conf]
    box.xyxy.tolist.return_value = [xyxy]
    result.boxes = box
    result.names = {class_id: cls_name}
    return result


def test_process_video_marks_job_done(db_session, tmp_data_dir, monkeypatch):
    import cv2, os
    monkeypatch.setattr("backend.config.settings.data_dir", tmp_data_dir)

    # Create a tiny real video file (3 frames)
    vid_path = os.path.join(tmp_data_dir, "test.mp4")
    writer = cv2.VideoWriter(vid_path, cv2.VideoWriter_fourcc(*"mp4v"), 30, (64, 64))
    for _ in range(3):
        writer.write(np.zeros((64, 64, 3), dtype=np.uint8))
    writer.release()

    vid_id, job_id = _create_video_and_job(db_session)
    db_session.query(Video).filter(Video.id == vid_id).update({"original_path": vid_path})
    db_session.commit()

    mock_result = _make_mock_yolo_result(1, 0, "person", 0.9, [10, 10, 60, 60])
    mock_model = MagicMock()
    mock_model.track.return_value = [mock_result]

    with patch("backend.worker.tasks.redis_client") as mock_redis:
        mock_redis.setex.return_value = None
        from backend.worker.tasks import _run_processing
        _run_processing(vid_id, job_id, db_session, lambda: mock_model)

    job = db_session.query(Job).filter(Job.id == job_id).first()
    assert job.status == "done"
    assert job.progress == 100


def test_process_video_records_enter_detection(db_session, tmp_data_dir, monkeypatch):
    import cv2, os
    monkeypatch.setattr("backend.config.settings.data_dir", tmp_data_dir)

    vid_path = os.path.join(tmp_data_dir, "test2.mp4")
    writer = cv2.VideoWriter(vid_path, cv2.VideoWriter_fourcc(*"mp4v"), 30, (64, 64))
    for _ in range(3):
        writer.write(np.zeros((64, 64, 3), dtype=np.uint8))
    writer.release()

    vid_id, job_id = _create_video_and_job(db_session)
    db_session.query(Video).filter(Video.id == vid_id).update({"original_path": vid_path})
    db_session.commit()

    mock_result = _make_mock_yolo_result(1, 0, "person", 0.9, [10, 10, 60, 60])
    mock_model = MagicMock()
    mock_model.track.return_value = [mock_result]

    with patch("backend.worker.tasks.redis_client"):
        from backend.worker.tasks import _run_processing
        _run_processing(vid_id, job_id, db_session, lambda: mock_model)

    enter_dets = db_session.query(Detection).filter(
        Detection.video_id == vid_id,
        Detection.event_type == "enter",
    ).all()
    assert len(enter_dets) >= 1
    assert enter_dets[0].class_name == "person"
    assert enter_dets[0].track_id == 1


def test_process_video_marks_job_failed_on_error(db_session, tmp_data_dir, monkeypatch):
    monkeypatch.setattr("backend.config.settings.data_dir", tmp_data_dir)

    vid_id, job_id = _create_video_and_job(db_session)
    # original_path points to non-existent file (/fake/test.mp4)

    with patch("backend.worker.tasks.redis_client"):
        from backend.worker.tasks import _run_processing
        _run_processing(vid_id, job_id, db_session, lambda: MagicMock())

    job = db_session.query(Job).filter(Job.id == job_id).first()
    assert job.status == "failed"
    assert job.error_message is not None
