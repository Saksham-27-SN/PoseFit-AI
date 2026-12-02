from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session

from posefit import auth
from posefit.db import db_session
from posefit.main import app
from posefit.models import AuthSession, FeedbackEvent, Settings, User, Workout, WorkoutSet

PASSWORD = "good-example-password"
EMAIL = "athlete@example.com"


@pytest.fixture
def database(tmp_path, monkeypatch):
    test_engine = create_engine(f"sqlite:///{tmp_path / 'test.sqlite3'}")

    @event.listens_for(test_engine, "connect")
    def enable_fk(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    from posefit import db
    monkeypatch.setattr(db, "engine", test_engine)
    command.upgrade(Config("alembic.ini"), "head")

    def override():
        with Session(test_engine) as session:
            yield session

    app.dependency_overrides[db_session] = override
    auth._attempts.clear()
    yield test_engine
    app.dependency_overrides.clear()
    test_engine.dispose()


@pytest.fixture
def client(database):
    with TestClient(app) as browser:
        yield browser


def register(client, email=EMAIL):
    return client.post("/api/auth/register", json={"email": email, "name": "Avery", "password": PASSWORD})


def test_planner_frequency_rejects_new_out_of_range_values_and_preserves_legacy_settings(client, database):
    assert register(client).status_code == 201
    settings = client.get("/api/settings").json()
    assert client.put("/api/settings", json=dict(settings, goal=8)).status_code == 422
    assert client.put("/api/settings", json=dict(settings, goal=0)).status_code == 422
    with Session(database) as db:
        db.scalar(select(Settings)).goal = 10
        db.commit()
    assert client.put("/api/settings", json=dict(settings, goal=10, theme="light")).json()["goal"] == 10
    assert client.put("/api/settings", json=dict(settings, goal=7, theme="light")).json()["goal"] == 7


def test_fitness_assessment_validates_adult_inputs_and_stays_private(client):
    assert register(client).status_code == 201
    assert client.get("/api/me").json()["settings"]["fitness_assessment"] is None
    data = {"age": 22, "height": 170, "weight": 75, "goal": "maintain", "activity": "light"}
    assert client.put("/api/fitness-assessment", json=dict(data, age=19)).status_code == 422
    assert client.put("/api/fitness-assessment", json=data).status_code == 200
    assert client.get("/api/me").json()["settings"]["fitness_assessment"] == dict(data, sex=None)
    with TestClient(app) as other:
        assert register(other, "other-measurements@example.com").status_code == 201
        assert other.get("/api/me").json()["settings"]["fitness_assessment"] is None


def test_nutrition_records_are_private_versioned_and_survive_assessment_changes(client):
    path = "/api/nutrition/days/2026-11-30"
    assert client.get(path).status_code == 401
    assert register(client).status_code == 201
    assert client.put("/api/nutrition/preferences", json={
        "diet": "vegan", "allergies": ["soy"],
    }).json()["allergies"] == ["soy"]
    assert client.put(path, json={"version": 0, "water": 250, "overrides": {1: "Rajma chawal"}}).json()["version"] == 1
    assert client.put(path, json={"version": 0, "water": 500}).status_code == 409
    assert client.put(path, json={"version": 1, "water": -1}).status_code == 422
    assert client.put("/api/fitness-assessment", json={
        "age": 25, "height": 170, "weight": 70, "goal": "general", "activity": "light",
    }).status_code == 200
    assert client.get(path).json()["water"] == 250
    assert client.get(path).json()["overrides"] == {"1": "Rajma chawal"}
    with TestClient(app) as other:
        assert register(other, "other-nutrition@example.com").status_code == 201
        assert other.get("/api/nutrition/preferences").json() is None
        assert other.get(path).json()["water"] == 0


def test_training_profile_is_private_and_discards_unused_condition_text(client):
    assert register(client).status_code == 201
    settings = client.get("/api/settings").json()
    settings["training_profile"] = {"injury": "other", "note": "A personal restriction", "reviewed": True}
    data = client.put("/api/settings", json=settings).json()["training_profile"]
    assert data["note"] == "A personal restriction" and data["reviewed"] is False
    with TestClient(app) as other:
        assert register(other, "independent-profile@example.com").status_code == 201
        assert other.get("/api/settings").json()["training_profile"] is None
    settings["training_profile"]["injury"] = "knee"
    assert client.put("/api/settings", json=settings).json()["training_profile"]["note"] == ""


def test_daily_check_in_is_account_specific_and_expires(client, monkeypatch):
    from posefit import main

    now = datetime(2026, 12, 2, 12)
    monkeypatch.setattr(main, "utcnow", lambda: now)
    assert client.put("/api/workout-check-in", json={"effort": "rest"}).status_code == 401
    assert register(client).status_code == 201
    assert client.put("/api/workout-check-in", json={"effort": "light"}).json()["effort"] == "light"
    assert client.get("/api/workout-check-in").json() == {"day": "2026-12-02", "effort": "light"}
    with TestClient(app) as other:
        assert register(other, "rest-check@example.com").status_code == 201
        assert other.get("/api/workout-check-in").json()["effort"] is None
    now += timedelta(days=1)
    assert client.get("/api/workout-check-in").json() == {"day": "2026-12-03", "effort": None}


def test_plan_preferences_are_account_specific_and_survive_older_settings_updates(client):
    assert register(client).status_code == 201
    original = client.get("/api/settings").json()
    legacy = {k: v for k, v in original.items() if k not in {"plan_equipment", "avoid_exercises"}}
    updated = client.put("/api/settings", json=dict(legacy, plan_equipment="bodyweight",
                                                     avoid_exercises=["push-up", "push-up"]))
    assert updated.status_code == 200
    assert updated.json()["avoid_exercises"] == ["push-up"]
    assert client.put("/api/settings", json=legacy).json()["plan_equipment"] == "bodyweight"
    with TestClient(app) as other:
        assert register(other, "other-athlete@example.com").status_code == 201
        assert other.get("/api/settings").json()["avoid_exercises"] is None
        assert other.get("/api/settings").json()["plan_equipment"] is None
    assert client.get("/api/settings").json()["avoid_exercises"] == ["push-up"]


def payload(exercise="squat"):
    now = datetime.now(timezone.utc)
    return {
        "client_id": str(uuid4()), "exercise": exercise, "started_at": (now-timedelta(seconds=28)).isoformat(),
        "ended_at": now.isoformat(), "duration": 24, "reps": 5, "target_reps": 5, "target_sets": 1,
        "completed_sets": 1, "partials": 1, "status": "finished",
        "sets": [{"number": 1, "reps": 5, "duration": 24}],
        "events": [{"rule": "partial_rep", "offset": 6, "angle": 108}],
        "angles": {"min": 80, "max": 172, "mean": 127, "samples": 100},
    }


def test_health_docs_registration_and_login(client, database):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert "/api/workouts" in client.get("/api/openapi.json").json()["paths"]
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/workouts").status_code == 401
    response = register(client)
    assert response.status_code == 201
    assert "httponly" in response.headers["set-cookie"].lower()
    assert response.json()["settings"]["goal"] == 3
    assert "password_hash" not in response.json()
    with Session(database) as db:
        user = db.scalar(select(User))
        assert user.password_hash.startswith("$argon2")
        assert user.password_hash != PASSWORD
        assert db.scalar(select(AuthSession)).token_hash != client.cookies.get(auth.COOKIE)
    assert register(client, EMAIL.upper()).status_code == 409
    old_cookie = client.cookies.get(auth.COOKIE)
    assert client.post("/api/auth/logout").status_code == 204
    with TestClient(app, cookies={auth.COOKIE: old_cookie}) as stale:
        assert stale.get("/api/me").status_code == 401
    assert client.post("/api/auth/login", json={"email": EMAIL, "password": "incorrect"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD}).status_code == 200
    assert client.get("/api/me").json()["email"] == EMAIL


def test_profiles_settings_password_rotation_and_delete(client, database):
    assert register(client).status_code == 201
    with TestClient(app) as other_session:
        assert other_session.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD}).status_code == 200
        assert client.put("/api/me/password", json={"current": "bad", "replacement": "replacement"}).status_code == 400
        assert client.put("/api/me/password", json={"current": PASSWORD, "replacement": "replacement"}).status_code == 204
        assert other_session.get("/api/me").status_code == 401
    assert client.put("/api/me", json={"name": "  Avery Lane ", "email": "lane@example.com"}).json()["name"] == "Avery Lane"
    settings = client.get("/api/settings").json()
    settings.update(goal=5, store_events=False, theme="light", exercise="curl")
    assert client.put("/api/settings", json=settings).json() == settings
    created = client.post("/api/workouts", json=payload()).json()
    assert created["events"] == []
    assert client.request("DELETE", "/api/me", json={"password": "bad"}).status_code == 400
    assert client.request("DELETE", "/api/me", json={"password": "replacement"}).status_code == 204
    assert client.get("/api/me").status_code == 401
    with Session(database) as db:
        for model in [User, Settings, Workout, WorkoutSet, FeedbackEvent, AuthSession]:
            assert db.scalar(select(model)) is None


def test_workout_persistence_idempotency_and_isolation(client):
    assert register(client).status_code == 201
    first = payload()
    response = client.post("/api/workouts", json=first)
    assert response.status_code == 201, response.text
    saved = response.json()
    workout_id = saved["id"]
    assert saved["events"] == first["events"]
    again = client.post("/api/workouts", json=first)
    assert again.status_code == 200 and again.json()["id"] == workout_id
    assert client.get(f"/api/workouts/{workout_id}").json() == saved
    assert client.get("/api/workouts?query=bodyweight&exercise=squat").json()["total"] == 1
    assert client.get("/api/workouts?exercise=curl").json()["total"] == 0
    assert client.get("/api/workouts?since=2099-01-01").json()["total"] == 0
    totals = client.get("/api/dashboard?all_time=true").json()
    assert (totals["workouts"], totals["reps"], totals["duration"], totals["records"]) == (1, 5, 24, {"squat": 5})
    with TestClient(app) as other:
        assert register(other, "another@example.com").status_code == 201
        assert other.get(f"/api/workouts/{workout_id}").status_code == 404
        assert other.delete(f"/api/workouts/{workout_id}").status_code == 404
        assert other.get("/api/workouts").json()["total"] == 0
        assert other.get("/api/analytics").json()["workouts"] == 0
    assert client.delete(f"/api/workouts/{workout_id}").status_code == 204
    assert client.get(f"/api/workouts/{workout_id}").status_code == 404
    assert client.get("/api/dashboard").json()["workouts"] == 0


@pytest.mark.parametrize("changes", [
    {"duration": -1}, {"reps": 99}, {"status": "ended"}, {"exercise": "bench"},
    {"started_at": "2026-01-01T00:00:00"}, {"completed_sets": 0}, {"target_reps": 0},
    {"events": [{"rule": "partial_rep", "offset": 30}]}, {"arm_reps": {"left": 5, "right": 5}},
])
def test_invalid_workout_inputs(client, changes):
    assert register(client).status_code == 201
    assert client.post("/api/workouts", json={**payload(), **changes}).status_code == 422
    assert client.get("/api/workouts").json()["total"] == 0


def test_cross_site_origin_and_date_validation(client):
    assert client.post("/api/auth/register", headers={"Origin": "https://foreign.example"},
                       json={"name": "Avery", "email": EMAIL, "password": PASSWORD}).status_code == 403
    assert register(client).status_code == 201
    assert client.get("/api/analytics?since=2026-01-02&until=2026-01-01").status_code == 422
    assert client.get("/api/workouts?limit=200").status_code == 422


def test_rate_limit(client):
    path = "/api/auth/login"
    for _ in range(25):
        assert client.post(path, json={"email": EMAIL, "password": "wrong"}).status_code == 401
    assert client.post(path, json={"email": EMAIL, "password": "wrong"}).status_code == 429


def test_validation_errors_do_not_reflect_submitted_password(client):
    password = "secret"
    response = client.post("/api/auth/register", json={"email": EMAIL, "name": "Avery", "password": password})
    assert response.status_code == 422
    assert password not in response.text
    assert response.json()["detail"][0]["loc"] == ["body", "password"]


def test_pagination_sort_and_date_filters(client):
    assert register(client).status_code == 201
    now = datetime.now(timezone.utc).replace(hour=12, minute=0)
    for i, count in enumerate([7, 4, 9]):
        record = payload("curl" if i == 1 else "squat")
        ended = now-timedelta(days=i+1)
        record.update(
            started_at=(ended-timedelta(seconds=30)).isoformat(), ended_at=ended.isoformat(),
            reps=count, target_reps=count, sets=[{"number":1, "reps":count, "duration":24}],
        )
        response = client.post("/api/workouts", json=record)
        assert response.status_code == 201, response.text
    response = client.get("/api/workouts?sort=reps&limit=1&offset=1").json()
    assert response["total"] == 3 and response["items"][0]["reps"] == 7
    date = (now-timedelta(days=2)).date().isoformat()
    response = client.get(f"/api/workouts?since={date}&until={date}").json()
    assert response["total"] == 1 and response["items"][0]["exercise"] == "curl"
    result = client.get(f"/api/analytics?since={date}&until={date}").json()
    assert (result["reps"], result["workouts"], result["distribution"]) == (4, 1, {"curl": 1})


def test_analytics_exercise_filter_matches_history_without_changing_global_goal(client):
    assert register(client).status_code == 201
    # Anchor both sessions in the same UTC day, even when tests run at midnight.
    end = datetime.now(timezone.utc).replace(hour=0, minute=1, second=0, microsecond=0)
    for name, count in [("squat", 5), ("curl", 8)]:
        record = payload(name)
        record.update(
            started_at=(end-timedelta(seconds=30)).isoformat(), ended_at=end.isoformat(),
            reps=count, target_reps=count, sets=[{"number": 1, "reps": count, "duration": 24}],
        )
        assert client.post("/api/workouts", json=record).status_code == 201
    totals = client.get("/api/analytics").json()
    curl = client.get("/api/analytics?exercise=curl").json()
    history = client.get("/api/workouts?exercise=curl").json()
    assert curl["workouts"] == history["total"] == 1
    assert curl["reps"] == history["items"][0]["reps"] == 8
    assert curl["distribution"] == {"curl": 1}
    assert curl["records"] == {"curl": 8}
    assert curl["days"][-1]["reps"] == 8
    assert curl["weekly_count"] == totals["weekly_count"]
    assert curl["streak"] == totals["streak"]
    empty = client.get("/api/analytics?exercise=plank")
    assert empty.status_code == 200 and empty.json()["workouts"] == 0
    assert client.get("/api/analytics?exercise=unknown").status_code == 422
