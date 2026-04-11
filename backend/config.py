from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")

    redis_url: str = "redis://redis:6379"
    database_url: str = "sqlite:////data/db.sqlite3"
    data_dir: str = "/data"
    yolo_model: str = "yolov8n.pt"
    min_confidence: float = 0.5
    exit_frames: int = 30
    ttl_days: int = 7


settings = Settings()
