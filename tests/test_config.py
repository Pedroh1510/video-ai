import os
import pytest
from backend.config import Settings


def test_default_settings():
    s = Settings()
    assert s.redis_url == "redis://redis:6379"
    assert s.ttl_days == 7
    assert s.min_confidence == 0.5
    assert s.exit_frames == 30
    assert s.yolo_model == "yolov8n.pt"


def test_settings_from_env(monkeypatch):
    monkeypatch.setenv("TTL_DAYS", "14")
    monkeypatch.setenv("MIN_CONFIDENCE", "0.7")
    s = Settings()
    assert s.ttl_days == 14
    assert s.min_confidence == 0.7
