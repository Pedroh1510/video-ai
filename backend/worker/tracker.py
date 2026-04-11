# backend/worker/tracker.py
from dataclasses import dataclass, field


@dataclass
class TrackerState:
    exit_frames: int = 30
    # track_id -> {"class_name": str, "frames_missing": int}
    _active: dict = field(default_factory=dict)

    def update(self, current_tracks: dict[int, str]) -> list[dict]:
        """
        current_tracks: {track_id: class_name} for all tracks visible in this frame.
        Returns list of event dicts: {"track_id", "class_name", "event_type"}.
        """
        events = []

        # Detect enters
        for tid, cls in current_tracks.items():
            if tid not in self._active:
                events.append({"track_id": tid, "class_name": cls, "event_type": "enter"})
            self._active[tid] = {"class_name": cls, "frames_missing": 0}

        # Detect exits
        to_remove = []
        for tid, state in self._active.items():
            if tid not in current_tracks:
                state["frames_missing"] += 1
                if state["frames_missing"] >= self.exit_frames:
                    events.append({
                        "track_id": tid,
                        "class_name": state["class_name"],
                        "event_type": "exit",
                    })
                    to_remove.append(tid)

        for tid in to_remove:
            del self._active[tid]

        return events
