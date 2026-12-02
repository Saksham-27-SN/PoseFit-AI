from datetime import date

from posefit.analytics import aggregate


def test_time_buckets_records_streak_and_goal_use_saved_rows():
    rows = [
        (date(2026, 2, 25), "squat", 6, 30),
        (date(2026, 3, 1), "curl", 8, 40),
        (date(2026, 3, 2), "curl", 10, 45),
        (date(2026, 3, 2), "squat", 12, 55),
        (date(2026, 3, 3), "squat", 20, 85),
    ]
    result = aggregate(rows, date(2026, 2, 27), date(2026, 3, 3), date(2026, 3, 4), 3)
    assert (result["workouts"], result["reps"], result["duration"]) == (4, 50, 225)
    assert result["weekly_count"] == 2
    assert result["streak"] == 3
    assert result["records"] == {"curl": 10, "squat": 20}
    assert result["distribution"] == {"curl": 2, "squat": 2}
    assert result["active_days"] == 3
    assert [p["workouts"] for p in result["days"]] == [0, 0, 1, 2, 1]
    assert [p["workouts"] for p in result["weeks"]] == [1, 3]
    assert [p["workouts"] for p in result["months"]] == [0, 4]


def test_empty_and_single_day_ranges():
    day = date(2026, 5, 6)
    assert aggregate([], day, day, day, 3)["days"] == [
        {"date": "2026-05-06", "workouts": 0, "reps": 0, "duration": 0}
    ]
    row = aggregate([(day, "curl", 9, 38)], day, day, day, 3)
    assert row["streak"] == row["workouts"] == row["active_days"] == 1
