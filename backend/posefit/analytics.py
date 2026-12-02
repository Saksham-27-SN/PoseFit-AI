from collections import Counter, defaultdict
from datetime import date, timedelta

from .schemas import HOLD_EXERCISES


def aggregate(rows, start: date, end: date, today: date, goal: int, selected_exercise: str | None = None):
    week_start = today - timedelta(days=today.weekday())
    stats = defaultdict(lambda: [0, 0, 0])
    weekly = defaultdict(lambda: [0, 0, 0])
    monthly = defaultdict(lambda: [0, 0, 0])
    records = Counter()
    distribution = Counter()
    activity = Counter()
    totals = [0, 0, 0]
    for day, exercise, reps, duration in rows:
        if day <= today:
            activity[day] += 1
        if start <= day <= end and (selected_exercise is None or exercise == selected_exercise):
            distribution[exercise] += 1
            if exercise not in HOLD_EXERCISES:
                records[exercise] = max(records[exercise], reps)
            for bucket in (totals, stats[day], weekly[day - timedelta(days=day.weekday())],
                           monthly[day.replace(day=1)]):
                bucket[0] += 1
                bucket[1] += reps
                bucket[2] += duration
    streak = 0
    cursor = today if activity[today] else today - timedelta(days=1)
    while activity[cursor]:
        streak += 1
        cursor -= timedelta(days=1)

    def point(day, values):
        return dict(date=day.isoformat(), workouts=values[0], reps=values[1], duration=values[2])

    days = [start + timedelta(days=i) for i in range((end - start).days + 1)]
    weeks = dict.fromkeys(day - timedelta(days=day.weekday()) for day in days)
    months = dict.fromkeys(day.replace(day=1) for day in days)
    return dict(workouts=totals[0], reps=totals[1], duration=totals[2], streak=streak,
                weekly_count=sum(bool(activity[week_start + timedelta(days=i)]) for i in range(7)),
                active_days=sum(bool(stats[day][0]) for day in days), goal=goal,
                days=[point(day, stats[day]) for day in days],
                weeks=[point(day, weekly[day]) for day in weeks],
                months=[point(day, monthly[day]) for day in months],
                distribution=dict(distribution), records=dict(records))
