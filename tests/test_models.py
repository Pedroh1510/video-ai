# tests/test_models.py
import uuid
from datetime import datetime, timedelta, timezone
from backend.models import Video, Job, Detection


def test_db_session_exists(db_session):
    assert db_session is not None


def test_create_video(db_session):
    video = Video(
        id=str(uuid.uuid4()),
        filename="test.mp4",
        original_path="/data/uploads/test.mp4",
        status="pending",
        created_at=datetime.now(timezone.utc),
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )
    db_session.add(video)
    db_session.commit()
    saved = db_session.query(Video).first()
    assert saved.filename == "test.mp4"
    assert saved.status == "pending"


def test_create_job(db_session):
    video = Video(
        id=str(uuid.uuid4()),
        filename="v.mp4",
        original_path="/data/uploads/v.mp4",
        status="pending",
        created_at=datetime.now(timezone.utc),
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )
    db_session.add(video)
    db_session.flush()

    job = Job(
        id=str(uuid.uuid4()),
        video_id=video.id,
        status="pending",
        progress=0,
    )
    db_session.add(job)
    db_session.commit()
    saved = db_session.query(Job).first()
    assert saved.video_id == video.id
    assert saved.progress == 0


def test_create_detection(db_session):
    video = Video(
        id=str(uuid.uuid4()),
        filename="v.mp4",
        original_path="/data/uploads/v.mp4",
        status="done",
        created_at=datetime.now(timezone.utc),
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )
    db_session.add(video)
    db_session.flush()

    det = Detection(
        id=str(uuid.uuid4()),
        video_id=video.id,
        track_id=1,
        class_name="person",
        confidence=0.94,
        frame=10,
        timestamp_seconds=0.33,
        bbox_x=10.0,
        bbox_y=20.0,
        bbox_w=50.0,
        bbox_h=100.0,
        event_type="enter",
    )
    db_session.add(det)
    db_session.commit()
    saved = db_session.query(Detection).first()
    assert saved.class_name == "person"
    assert saved.event_type == "enter"
    assert saved.track_id == 1
