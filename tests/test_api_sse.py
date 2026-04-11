# tests/test_api_sse.py
import json
from unittest.mock import patch
import io
from tests.test_api_videos import _upload


def test_sse_stream_returns_event_stream(client, tmp_data_dir):
    data = _upload(client, tmp_data_dir)
    vid_id = data["video_id"]

    with patch("backend.api.videos.redis_client") as mock_redis:
        mock_redis.get.return_value = b'{"status": "done", "progress": 100}'
        response = client.get(
            f"/api/videos/{vid_id}/status/stream",
            headers={"Accept": "text/event-stream"},
        )

    assert response.status_code == 200
    assert "text/event-stream" in response.headers["content-type"]
    content = response.content.decode()
    assert "data:" in content
