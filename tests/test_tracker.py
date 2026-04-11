# tests/test_tracker.py
from backend.worker.tracker import TrackerState


def test_new_track_produces_enter_event():
    tracker = TrackerState(exit_frames=3)
    events = tracker.update({1: "person"})
    assert len(events) == 1
    assert events[0]["track_id"] == 1
    assert events[0]["event_type"] == "enter"
    assert events[0]["class_name"] == "person"


def test_existing_track_produces_no_event():
    tracker = TrackerState(exit_frames=3)
    tracker.update({1: "person"})
    events = tracker.update({1: "person"})
    assert events == []


def test_missing_track_exit_after_n_frames():
    tracker = TrackerState(exit_frames=3)
    tracker.update({1: "person"})
    tracker.update({})
    tracker.update({})
    events = tracker.update({})
    exit_events = [e for e in events if e["event_type"] == "exit"]
    assert len(exit_events) == 1
    assert exit_events[0]["track_id"] == 1


def test_missing_track_no_exit_before_n_frames():
    tracker = TrackerState(exit_frames=3)
    tracker.update({1: "person"})
    tracker.update({})
    events = tracker.update({})
    assert all(e["event_type"] != "exit" for e in events)


def test_multiple_instances_same_class_independent():
    tracker = TrackerState(exit_frames=3)
    events = tracker.update({1: "person", 2: "person", 3: "person"})
    enter_events = [e for e in events if e["event_type"] == "enter"]
    assert len(enter_events) == 3
    track_ids = {e["track_id"] for e in enter_events}
    assert track_ids == {1, 2, 3}


def test_reappeared_track_produces_new_enter():
    tracker = TrackerState(exit_frames=1)
    tracker.update({1: "person"})
    tracker.update({})  # triggers exit after 1 frame
    events = tracker.update({1: "person"})
    enter_events = [e for e in events if e["event_type"] == "enter"]
    assert len(enter_events) == 1
    assert enter_events[0]["track_id"] == 1


def test_mixed_enter_and_exit_same_update():
    tracker = TrackerState(exit_frames=1)
    tracker.update({1: "person"})
    # track 1 disappears, track 2 appears
    events = tracker.update({2: "car"})
    event_types = {e["event_type"] for e in events}
    assert "enter" in event_types
    assert 1 not in {e["track_id"] for e in events if e["event_type"] == "enter"}
