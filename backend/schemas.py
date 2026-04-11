# backend/schemas.py
from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class VideoOut(BaseModel):
    id: str
    filename: str
    status: str
    created_at: datetime
    expires_at: datetime
    duration_seconds: Optional[float] = None
    fps: Optional[float] = None
    detection_count: int = 0

    model_config = {"from_attributes": True}


class JobOut(BaseModel):
    id: str
    video_id: str
    status: str
    progress: int
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class DetectionOut(BaseModel):
    id: str
    video_id: str
    track_id: int
    class_name: str
    confidence: float
    frame: int
    timestamp_seconds: float
    bbox: dict  # {x, y, w, h}
    event_type: Optional[str] = None

    model_config = {"from_attributes": True}


class ConfigOut(BaseModel):
    yolo_model: str
    min_confidence: float
    exit_frames: int
    ttl_days: int


class ConfigPatch(BaseModel):
    min_confidence: Optional[float] = None
    exit_frames: Optional[int] = None
