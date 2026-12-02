from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

Exercise = Literal[
    "squat", "curl", "push-up", "plank", "reverse-lunge", "glute-bridge",
    "overhead-press", "bent-over-dumbbell-row", "calf-raise", "bird-dog",
    "romanian-deadlift", "wall-sit",
]
HOLD_EXERCISES = {"plank", "wall-sit"}
Password = Annotated[str, Field(min_length=8, max_length=128)]
Name = Annotated[str, Field(min_length=1, max_length=80, pattern=r"\S")]
Angle = Annotated[float, Field(ge=0, le=180)]


class Login(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class Register(Login):
    name: Name
    password: Password


class ProfileEdit(BaseModel):
    name: Name
    email: EmailStr


class PasswordEdit(BaseModel):
    current: str = Field(min_length=1, max_length=128)
    replacement: Password


class ConfirmPassword(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class TrainingProfile(BaseModel):
    injury: Literal["none", "knee", "shoulder", "back", "wrist", "ankle", "other"] = "none"
    note: str = Field(default="", max_length=200)
    reviewed: bool = False
    experience: Literal["new", "regular", "experienced"] = "regular"
    focus: Literal["balanced", "upper", "lower", "core"] = "balanced"
    duration_minutes: int | None = Field(default=None, ge=5, le=90)
    preferred_days: list[Annotated[int, Field(ge=0, le=6)]] = Field(default_factory=list, max_length=7)

    @model_validator(mode="after")
    def clear_unused_details(self):
        if self.injury != "other":
            self.note = ""
        if self.injury in {"none", "other"}:
            self.reviewed = False
        return self


class FitnessAssessment(BaseModel):
    age: int = Field(ge=20, le=120)
    height: float = Field(ge=80, le=260)
    weight: float = Field(ge=25, le=400)
    sex: Literal["female", "male"] | None = None
    goal: Literal["lose", "gain", "weight-gain", "maintain", "general"]
    activity: Literal["low", "light", "moderate", "high"]


class SkippedFitnessAssessment(BaseModel):
    skipped: Literal[True]


class VoiceCoachPreferences(BaseModel):
    language: Literal["en", "hi", "hinglish"] = "en"
    mode: Literal["basic", "detailed"] = "basic"
    rate: float = Field(default=0.95, ge=0.7, le=1.3)
    volume: float = Field(default=0.85, ge=0, le=1)
    steps: bool = True
    corrections: bool = True
    repetitions: bool = True
    motivation: bool = False
    rest: bool = True


class Preferences(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    goal: int = Field(ge=1, le=21)
    fitness_goal: str = Field(max_length=500)
    exercise: Exercise
    voice: bool
    voice_coach: VoiceCoachPreferences | None = None
    mirror: bool
    camera: str = Field(max_length=255)
    theme: Literal["dark", "light", "system"]
    store_events: bool
    plan_equipment: Literal["any", "bodyweight", "dumbbells"] | None = None
    avoid_exercises: list[Exercise] | None = Field(default=None, max_length=12)
    pause_for_review: bool | None = None
    training_profile: TrainingProfile | None = None
    fitness_assessment: FitnessAssessment | SkippedFitnessAssessment | None = None

    @field_validator("avoid_exercises")
    @classmethod
    def unique_exercises(cls, value):
        return list(dict.fromkeys(value)) if value is not None else None


class Profile(ProfileEdit):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime
    settings: Preferences


class WorkoutCheckIn(BaseModel):
    effort: Literal["normal", "light", "rest"]


class DailyWorkoutCheckIn(BaseModel):
    day: str
    effort: Literal["normal", "light", "rest"] | None


class SetData(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    number: int = Field(ge=1, le=20)
    reps: int = Field(ge=0, le=200)
    duration: int = Field(ge=0, le=86400)


class EventData(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    rule: Literal["upper_arm_drift", "torso_lean", "partial_rep", "fast_movement"]
    offset: int = Field(ge=0, le=86400)
    angle: Angle | None = None


class Angles(BaseModel):
    min: Angle
    max: Angle
    mean: Angle
    samples: int = Field(ge=1)

    @model_validator(mode="after")
    def ordered(self):
        if not self.min <= self.mean <= self.max:
            raise ValueError("Angle statistics must be ordered")
        return self


class ArmReps(BaseModel):
    left: int = Field(ge=0, le=4000)
    right: int = Field(ge=0, le=4000)


class WorkoutData(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    client_id: UUID
    exercise: Exercise
    started_at: datetime
    ended_at: datetime
    duration: int = Field(ge=0, le=86400)
    reps: int = Field(ge=0, le=4000)
    target_reps: int = Field(ge=1, le=200)
    target_sets: int = Field(ge=1, le=20)
    completed_sets: int = Field(ge=0, le=20)
    partials: int = Field(ge=0, le=10000)
    status: Literal["finished", "ended"]
    angles: Angles | None = None
    arm_reps: ArmReps | None = None
    sets: list[SetData] = Field(max_length=20)
    events: list[EventData] = Field(default_factory=list, max_length=500)


class WorkoutCreate(WorkoutData):
    started_at: AwareDatetime
    ended_at: AwareDatetime

    @model_validator(mode="after")
    def check_totals(self):
        elapsed = (self.ended_at - self.started_at).total_seconds()
        if (self.started_at.year < 1970 or self.ended_at > datetime.now(timezone.utc) + timedelta(minutes=10)
                or elapsed < 0 or self.duration > elapsed + 1):
            raise ValueError("Invalid workout times")
        if len(self.sets) > self.target_sets or self.reps != sum(s.reps for s in self.sets):
            raise ValueError("Set totals do not match workout totals")
        if [s.number for s in self.sets] != list(range(1, len(self.sets) + 1)):
            raise ValueError("Sets must be consecutive")
        hold = self.exercise in HOLD_EXERCISES
        if hold and (self.reps or self.partials):
            raise ValueError("Timed holds cannot contain repetitions")
        scores = [s.duration if hold else s.reps for s in self.sets]
        if any(score > self.target_reps for score in scores):
            raise ValueError("Set result exceeds the target")
        if (sum(score == self.target_reps for score in scores) != self.completed_sets
                or (self.status == "finished") != (self.completed_sets == self.target_sets)):
            raise ValueError("Invalid completed set count or status")
        if sum(s.duration for s in self.sets) > self.duration or any(e.offset > self.duration for e in self.events):
            raise ValueError("Set or feedback times exceed workout duration")
        if self.exercise != "curl" and self.arm_reps is not None:
            raise ValueError("Arm counts are only supported for curls")
        return self


class WorkoutRead(WorkoutData):
    id: int


class WorkoutPage(BaseModel):
    items: list[WorkoutRead]
    total: int


class DayStats(BaseModel):
    date: str
    workouts: int
    reps: int
    duration: int


class Activity(BaseModel):
    workouts: int
    reps: int
    duration: int
    streak: int
    weekly_count: int
    goal: int
    active_days: int
    days: list[DayStats]
    weeks: list[DayStats]
    months: list[DayStats]
    distribution: dict[str, int]
    records: dict[str, int]
