# tests/test_api_videos.py
import io
import uuid as _uuid
from unittest.mock import patch
from backend.models import Video, Job
from backend.models import Detection as DetectionModel


def test_upload_video_returns_202(client, tmp_data_dir):
    video_bytes = b"\x00" * 100
    with patch("backend.api.videos.process_video.delay") as mock_delay:
        mock_delay.return_value = None
        response = client.post(
            "/api/videos/upload",
            files={"file": ("test.mp4", io.BytesIO(video_bytes), "video/mp4")},
        )
    assert response.status_code == 202
    data = response.json()
    assert "video_id" in data
    assert "job_id" in data


def test_upload_creates_video_and_job_in_db(client, db_session, tmp_data_dir):
    video_bytes = b"\x00" * 100
    with patch("backend.api.videos.process_video.delay"):
        client.post(
            "/api/videos/upload",
            files={"file": ("cam.mp4", io.BytesIO(video_bytes), "video/mp4")},
        )
    assert db_session.query(Video).count() == 1
    assert db_session.query(Job).count() == 1
    video = db_session.query(Video).first()
    assert video.filename == "cam.mp4"
    assert video.status == "pending"


def _upload(client, tmp_data_dir, name="v.mp4"):
    with patch("backend.api.videos.process_video.delay"):
        r = client.post(
            "/api/videos/upload",
            files={"file": (name, io.BytesIO(b"\x00" * 10), "video/mp4")},
        )
    return r.json()


def test_list_videos_empty(client):
    response = client.get("/api/videos")
    assert response.status_code == 200
    assert response.json() == []


def test_list_videos_returns_uploaded(client, tmp_data_dir):
    _upload(client, tmp_data_dir, "a.mp4")
    _upload(client, tmp_data_dir, "b.mp4")
    response = client.get("/api/videos")
    assert response.status_code == 200
    assert len(response.json()) == 2


def test_get_video_detail(client, tmp_data_dir):
    data = _upload(client, tmp_data_dir)
    vid_id = data["video_id"]
    response = client.get(f"/api/videos/{vid_id}")
    assert response.status_code == 200
    assert response.json()["id"] == vid_id


def test_get_video_not_found(client):
    response = client.get("/api/videos/nonexistent")
    assert response.status_code == 404


def test_delete_video(client, tmp_data_dir):
    data = _upload(client, tmp_data_dir)
    vid_id = data["video_id"]
    response = client.delete(f"/api/videos/{vid_id}")
    assert response.status_code == 204
    assert client.get(f"/api/videos/{vid_id}").status_code == 404


def test_delete_video_not_found(client):
    response = client.delete("/api/videos/nonexistent")
    assert response.status_code == 404


def _seed_detection(db_session, video_id, track_id=1, class_name="person",
                    frame=10, ts=0.33, event_type="enter"):
    det = DetectionModel(
        id=str(_uuid.uuid4()),
        video_id=video_id,
        track_id=track_id,
        class_name=class_name,
        confidence=0.9,
        frame=frame,
        timestamp_seconds=ts,
        bbox_x=10.0, bbox_y=10.0, bbox_w=50.0, bbox_h=100.0,
        event_type=event_type,
    )
    db_session.add(det)
    db_session.commit()
    return det


def test_get_job_status(client, tmp_data_dir):
    data = _upload(client, tmp_data_dir)
    vid_id = data["video_id"]
    job_id = data["job_id"]
    response = client.get(f"/api/videos/{vid_id}/job")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == job_id
    assert body["status"] == "pending"
    assert body["progress"] == 0


def test_get_job_not_found(client):
    response = client.get("/api/videos/nonexistent/job")
    assert response.status_code == 404


def test_get_detections_returns_events_only(client, db_session, tmp_data_dir):
    data = _upload(client, tmp_data_dir)
    vid_id = data["video_id"]
    _seed_detection(db_session, vid_id, event_type="enter")
    _seed_detection(db_session, vid_id, event_type=None, frame=11, ts=0.36)

    response = client.get(f"/api/videos/{vid_id}/detections")
    assert response.status_code == 200
    items = response.json()
    assert len(items) == 1
    assert items[0]["event_type"] == "enter"


def test_get_detections_filter_by_class(client, db_session, tmp_data_dir):
    data = _upload(client, tmp_data_dir)
    vid_id = data["video_id"]
    _seed_detection(db_session, vid_id, class_name="person", event_type="enter")
    _seed_detection(db_session, vid_id, class_name="car", event_type="enter",
                    frame=20, ts=0.67, track_id=2)

    response = client.get(f"/api/videos/{vid_id}/detections?class_name=person")
    assert response.status_code == 200
    items = response.json()
    assert all(i["class_name"] == "person" for i in items)


def test_get_detections_by_frame(client, db_session, tmp_data_dir):
    data = _upload(client, tmp_data_dir)
    vid_id = data["video_id"]
    _seed_detection(db_session, vid_id, frame=5, ts=0.16, event_type=None)
    _seed_detection(db_session, vid_id, frame=10, ts=0.33, event_type=None, track_id=2)

    response = client.get(f"/api/videos/{vid_id}/detections?frame=5&all_frames=true")
    assert response.status_code == 200
    items = response.json()
    assert len(items) == 1
    assert items[0]["frame"] == 5


def test_stream_video_returns_file(client, db_session, tmp_data_dir):
    import os
    # Create actual file
    vid_path = os.path.join(tmp_data_dir, "uploads", "stream_test.mp4")
    os.makedirs(os.path.dirname(vid_path), exist_ok=True)
    with open(vid_path, "wb") as f:
        f.write(b"\x00" * 100)

    data = _upload(client, tmp_data_dir, "stream_test.mp4")
    vid_id = data["video_id"]

    # Update path to point to actual file
    from backend.models import Video as VideoModel
    db_session.query(VideoModel).filter(VideoModel.id == vid_id).update(
        {"original_path": vid_path}
    )
    db_session.commit()

    response = client.get(f"/api/videos/{vid_id}/stream")
    assert response.status_code == 200


def test_stream_video_not_found(client):
    response = client.get("/api/videos/nonexistent/stream")
    assert response.status_code == 404
