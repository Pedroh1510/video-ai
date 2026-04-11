# tests/test_api_config.py
def test_get_config(client):
    response = client.get("/api/config")
    assert response.status_code == 200
    body = response.json()
    assert "min_confidence" in body
    assert "exit_frames" in body
    assert "ttl_days" in body
    assert "yolo_model" in body


def test_patch_config_min_confidence(client):
    response = client.patch("/api/config", json={"min_confidence": 0.8})
    assert response.status_code == 200
    assert response.json()["min_confidence"] == 0.8


def test_patch_config_exit_frames(client):
    response = client.patch("/api/config", json={"exit_frames": 60})
    assert response.status_code == 200
    assert response.json()["exit_frames"] == 60


def test_patch_config_partial(client):
    client.patch("/api/config", json={"min_confidence": 0.6})
    response = client.patch("/api/config", json={"exit_frames": 45})
    assert response.status_code == 200
    body = response.json()
    assert body["min_confidence"] == 0.6
    assert body["exit_frames"] == 45
