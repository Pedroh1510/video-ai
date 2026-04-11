# tests/test_cleanup.py
import os
import uuid
from datetime import datetime, timedelta, timezone

from backend.models import Video, Job, Detection


def _create_expired_video(db_session, tmp_data_dir, expired=True):
    vid_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    expires = now - timedelta(days=1) if expired else now + timedelta(days=6)

    upload_path = os.path.join(tmp_data_dir, "uploads", f"{vid_id}.mp4")
    os.makedirs(os.path.dirname(upload_path), exist_ok=True)
    with open(upload_path, "wb") as f:
        f.write(b"\x00" * 10)

    db_session.add(Video(
        id=vid_id, filename="old.mp4",
        original_path=upload_path,
        status="done",
        created_at=now - timedelta(days=8),
        expires_at=expires,
    ))
    db_session.add(Job(
        id=str(uuid.uuid4()), video_id=vid_id,
        status="done", progress=100,
    ))
    db_session.add(Detection(
        id=str(uuid.uuid4()), video_id=vid_id,
        track_id=1, class_name="person",
        confidence=0.9, frame=1, timestamp_seconds=0.03,
        bbox_x=0, bbox_y=0, bbox_w=10, bbox_h=10,
        event_type="enter",
    ))
    db_session.commit()
    return vid_id, upload_path


def test_cleanup_deletes_expired_video_record(db_session, tmp_data_dir, monkeypatch):
    monkeypatch.setattr("backend.config.settings.data_dir", tmp_data_dir)
    vid_id, _ = _create_expired_video(db_session, tmp_data_dir, expired=True)

    from backend.worker.cleanup import _run_cleanup
    _run_cleanup(db_session)

    assert db_session.query(Video).filter(Video.id == vid_id).first() is None


def test_cleanup_deletes_related_jobs_and_detections(db_session, tmp_data_dir, monkeypatch):
    monkeypatch.setattr("backend.config.settings.data_dir", tmp_data_dir)
    vid_id, _ = _create_expired_video(db_session, tmp_data_dir, expired=True)

    from backend.worker.cleanup import _run_cleanup
    _run_cleanup(db_session)

    assert db_session.query(Job).filter(Job.video_id == vid_id).count() == 0
    assert db_session.query(Detection).filter(Detection.video_id == vid_id).count() == 0


def test_cleanup_deletes_file_from_disk(db_session, tmp_data_dir, monkeypatch):
    monkeypatch.setattr("backend.config.settings.data_dir", tmp_data_dir)
    vid_id, upload_path = _create_expired_video(db_session, tmp_data_dir, expired=True)
    assert os.path.exists(upload_path)

    from backend.worker.cleanup import _run_cleanup
    _run_cleanup(db_session)

    assert not os.path.exists(upload_path)


def test_cleanup_does_not_delete_valid_video(db_session, tmp_data_dir, monkeypatch):
    monkeypatch.setattr("backend.config.settings.data_dir", tmp_data_dir)
    vid_id, _ = _create_expired_video(db_session, tmp_data_dir, expired=False)

    from backend.worker.cleanup import _run_cleanup
    _run_cleanup(db_session)

    assert db_session.query(Video).filter(Video.id == vid_id).first() is not None
