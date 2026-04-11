# backend/api/config_routes.py
from fastapi import APIRouter, Request
from backend.schemas import ConfigOut, ConfigPatch
from backend.config import settings

router = APIRouter()


def _get_overrides(request: Request) -> dict:
    if not hasattr(request.app.state, "config_overrides"):
        request.app.state.config_overrides = {}
    return request.app.state.config_overrides


@router.get("/config", response_model=ConfigOut)
def get_config(request: Request):
    overrides = _get_overrides(request)
    return ConfigOut(
        yolo_model=settings.yolo_model,
        min_confidence=overrides.get("min_confidence", settings.min_confidence),
        exit_frames=overrides.get("exit_frames", settings.exit_frames),
        ttl_days=settings.ttl_days,
    )


@router.patch("/config", response_model=ConfigOut)
def patch_config(body: ConfigPatch, request: Request):
    overrides = _get_overrides(request)
    if body.min_confidence is not None:
        overrides["min_confidence"] = body.min_confidence
    if body.exit_frames is not None:
        overrides["exit_frames"] = body.exit_frames
    return get_config(request)
