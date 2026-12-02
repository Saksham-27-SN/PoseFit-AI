from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, JSON, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    settings: Mapped["Settings"] = relationship(cascade="all, delete-orphan")


class Settings(Base):
    __tablename__ = "settings"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    goal: Mapped[int] = mapped_column(default=3)
    fitness_goal: Mapped[str] = mapped_column(String(500), default="")
    exercise: Mapped[str] = mapped_column(String(32).with_variant(String(16), "sqlite"), default="squat")
    voice: Mapped[bool] = mapped_column(default=False)
    voice_coach: Mapped[dict | None] = mapped_column(JSON)
    mirror: Mapped[bool] = mapped_column(default=True)
    camera: Mapped[str] = mapped_column(String(255), default="")
    theme: Mapped[str] = mapped_column(String(16), default="dark")
    store_events: Mapped[bool] = mapped_column(default=True)
    plan_equipment: Mapped[str | None] = mapped_column(String(20))
    avoid_exercises: Mapped[list[str] | None] = mapped_column(JSON)
    workout_check_in: Mapped[dict[str, str] | None] = mapped_column(JSON)
    pause_for_review: Mapped[bool | None]
    training_profile: Mapped[dict | None] = mapped_column(JSON)
    fitness_assessment: Mapped[dict | None] = mapped_column(JSON)
    __table_args__ = (CheckConstraint("goal BETWEEN 1 AND 21", name="valid_weekly_goal"),)


class AuthSession(Base):
    __tablename__ = "auth_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, index=True)


class Workout(Base):
    __tablename__ = "workouts"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    client_id: Mapped[str] = mapped_column(String(36))
    exercise: Mapped[str] = mapped_column(String(32).with_variant(String(16), "sqlite"), index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    ended_at: Mapped[datetime] = mapped_column(DateTime)
    duration: Mapped[int]
    reps: Mapped[int]
    target_reps: Mapped[int]
    target_sets: Mapped[int]
    completed_sets: Mapped[int]
    partials: Mapped[int]
    status: Mapped[str] = mapped_column(String(16))
    angles: Mapped[dict | None] = mapped_column(JSON)
    arm_reps: Mapped[dict | None] = mapped_column(JSON)
    sets: Mapped[list["WorkoutSet"]] = relationship(cascade="all, delete-orphan", order_by="WorkoutSet.number")
    events: Mapped[list["FeedbackEvent"]] = relationship(cascade="all, delete-orphan", order_by="FeedbackEvent.offset")
    __table_args__ = (
        UniqueConstraint("user_id", "client_id", name="unique_user_workout"),
        CheckConstraint("duration >= 0 AND reps >= 0 AND partials >= 0", name="valid_workout_totals"),
    )


class WorkoutSet(Base):
    __tablename__ = "workout_sets"
    id: Mapped[int] = mapped_column(primary_key=True)
    workout_id: Mapped[int] = mapped_column(ForeignKey("workouts.id", ondelete="CASCADE"), index=True)
    number: Mapped[int]
    reps: Mapped[int]
    duration: Mapped[int]
    __table_args__ = (UniqueConstraint("workout_id", "number", name="unique_set_number"),)


class FeedbackEvent(Base):
    __tablename__ = "feedback_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    workout_id: Mapped[int] = mapped_column(ForeignKey("workouts.id", ondelete="CASCADE"), index=True)
    rule: Mapped[str] = mapped_column(String(40))
    offset: Mapped[int]
    angle: Mapped[float | None]
