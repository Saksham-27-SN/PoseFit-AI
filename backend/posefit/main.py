from datetime import date, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import selectinload

from .analytics import aggregate
from .auth import COOKIE, CurrentUser, Db, dummy_hash, new_session, passwords, rate_limit, token_digest
from .db import config
from .nutrition import router as nutrition_router
from .models import AuthSession, FeedbackEvent, Settings, User, Workout, WorkoutSet, utcnow
from .schemas import (Activity, ConfirmPassword, DailyWorkoutCheckIn, Exercise, FitnessAssessment, Login, PasswordEdit,
                      Preferences, Profile, ProfileEdit, Register, SkippedFitnessAssessment, WorkoutCheckIn, WorkoutCreate,
                      WorkoutPage, WorkoutRead)

app = FastAPI(title="PoseFit AI", version="1.0.0", docs_url="/api/docs", openapi_url="/api/openapi.json")
origins = [x.strip() for x in config.origins.split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True,
                   allow_methods=["GET", "POST", "PUT", "DELETE"], allow_headers=["Content-Type"])
api = APIRouter(prefix="/api")
EARLIEST_DATE = date(1970, 1, 1)


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, error: RequestValidationError):
    issues = [{"loc": issue["loc"], "msg": issue["msg"], "type": issue["type"]} for issue in error.errors()]
    return JSONResponse({"detail": issues}, status_code=422)



@app.middleware("http")
async def browser_origin(request: Request, call_next):
    if request.url.path.startswith("/api/") and request.method in {"POST", "PUT", "DELETE", "PATCH"}:
        origin = request.headers.get("origin")
        if request.headers.get("sec-fetch-site") == "cross-site" and origin not in origins:
            return JSONResponse({"detail": "Request origin is not allowed."}, status_code=403)
        if origin and origin not in origins and origin != str(request.base_url).rstrip("/"):
            return JSONResponse({"detail": "Request origin is not allowed."}, status_code=403)
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@api.get("/health")
def health(db: Db):
    try:
        db.execute(text("SELECT 1 FROM users LIMIT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(503, "Database is unavailable or migrations have not been applied.") from exc
    return {"status": "ok"}


@api.post("/auth/register", response_model=Profile, status_code=201, dependencies=[Depends(rate_limit)])
def register(data: Register, db: Db, response: Response):
    user = User(name=data.name.strip(), email=data.email.casefold(), password_hash=passwords.hash(data.password),
                settings=Settings())
    db.add(user)
    try:
        db.flush()
        new_session(db, user, response)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "An account already uses this email.") from exc
    return user


@api.post("/auth/login", response_model=Profile, dependencies=[Depends(rate_limit)])
def login(data: Login, db: Db, request: Request, response: Response):
    user = db.scalar(select(User).where(User.email == data.email.casefold()))
    valid = passwords.verify(data.password, user.password_hash if user else dummy_hash)
    if not user or not valid:
        raise HTTPException(401, "Email or password is incorrect.")
    digest = token_digest(request)
    if digest:
        db.execute(delete(AuthSession).where(AuthSession.token_hash == digest))
    new_session(db, user, response)
    return user


@api.post("/auth/logout", status_code=204)
def logout(request: Request, response: Response, db: Db):
    digest = token_digest(request)
    if digest:
        db.execute(delete(AuthSession).where(AuthSession.token_hash == digest))
        db.commit()
    response.delete_cookie(COOKIE, path="/api")


@api.get("/me", response_model=Profile)
def profile(user: CurrentUser):
    return user


@api.put("/me", response_model=Profile)
def update_profile(data: ProfileEdit, user: CurrentUser, db: Db):
    user.name = data.name.strip()
    user.email = data.email.casefold()
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "An account already uses this email.") from exc
    return user


@api.put("/me/password", status_code=204, dependencies=[Depends(rate_limit)])
def change_password(data: PasswordEdit, response: Response, user: CurrentUser, db: Db):
    if not passwords.verify(data.current, user.password_hash):
        raise HTTPException(400, "Current password is incorrect.")
    user.password_hash = passwords.hash(data.replacement)
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
    new_session(db, user, response)


@api.delete("/me", status_code=204, dependencies=[Depends(rate_limit)])
def remove_account(data: ConfirmPassword, response: Response, user: CurrentUser, db: Db):
    if not passwords.verify(data.password, user.password_hash):
        raise HTTPException(400, "Password is incorrect.")
    db.delete(user)
    db.commit()
    response.delete_cookie(COOKIE, path="/api")


@api.get("/settings", response_model=Preferences)
def settings(user: CurrentUser):
    return user.settings


@api.put("/settings", response_model=Preferences)
def update_settings(data: Preferences, user: CurrentUser, db: Db):
    if data.goal > 7 and data.goal != user.settings.goal:
        raise HTTPException(422, "Choose between 1 and 7 workout days per week.")
    for name, value in data.model_dump(exclude_unset=True, exclude={"fitness_assessment"}).items():
        setattr(user.settings, name, value)
    db.commit()
    return user.settings


@api.put("/fitness-assessment", response_model=Profile)
def save_fitness_assessment(data: FitnessAssessment | SkippedFitnessAssessment, user: CurrentUser, db: Db):
    user.settings.fitness_assessment = data.model_dump()
    db.commit()
    return user


@api.get("/workout-check-in", response_model=DailyWorkoutCheckIn)
def workout_check_in(user: CurrentUser):
    day = utcnow().date().isoformat()
    saved = user.settings.workout_check_in or {}
    return {"day": day, "effort": saved.get("effort") if saved.get("day") == day else None}


@api.put("/workout-check-in", response_model=DailyWorkoutCheckIn)
def save_workout_check_in(data: WorkoutCheckIn, user: CurrentUser, db: Db):
    day = utcnow().date().isoformat()
    check_in = {"day": day, "effort": data.effort}
    user.settings.workout_check_in = check_in
    db.commit()
    return check_in


def owned(user: User):
    return select(Workout).where(Workout.user_id == user.id)


@api.post("/workouts", response_model=WorkoutRead, status_code=201)
def create_workout(data: WorkoutCreate, user: CurrentUser, db: Db, response: Response):
    lookup = owned(user).where(Workout.client_id == str(data.client_id))
    result = db.scalar(lookup)
    if result:
        response.status_code = 200
        return result
    values = data.model_dump(exclude={"sets", "events", "client_id", "started_at", "ended_at"})
    workout = Workout(**values, user_id=user.id, client_id=str(data.client_id),
                      started_at=data.started_at.astimezone(timezone.utc).replace(tzinfo=None),
                      ended_at=data.ended_at.astimezone(timezone.utc).replace(tzinfo=None),
                      sets=[WorkoutSet(**s.model_dump()) for s in data.sets],
                      events=[FeedbackEvent(**e.model_dump()) for e in data.events] if user.settings.store_events else [])
    db.add(workout)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        result = db.scalar(lookup)
        if result is None:
            raise
        response.status_code = 200
        return result
    return workout


@api.get("/workouts", response_model=WorkoutPage)
def list_workouts(user: CurrentUser, db: Db, exercise: Exercise | None = None,
                  query: Annotated[str, Query(max_length=80)] = "", since: date | None = None,
                  until: date | None = None, sort: Literal["newest", "oldest", "reps", "duration"] = "newest",
                  offset: Annotated[int, Query(ge=0)] = 0, limit: Annotated[int, Query(ge=1, le=100)] = 15):
    if since and until and since > until:
        raise HTTPException(422, "The start date must precede the end date.")
    statement = owned(user)
    if exercise:
        statement = statement.where(Workout.exercise == exercise)
    if query.strip():
        search = query.strip().casefold()
        names = {
            "squat": "bodyweight squats squat", "curl": "standing dumbbell biceps curls curl",
            "push-up": "push up", "plank": "forearm plank", "reverse-lunge": "reverse lunge",
            "glute-bridge": "glute bridge", "overhead-press": "dumbbell overhead press",
            "bent-over-dumbbell-row": "bent over dumbbell row", "calf-raise": "bodyweight calf raise",
            "bird-dog": "bird dog", "romanian-deadlift": "dumbbell romanian deadlift", "wall-sit": "wall sit",
        }
        statement = statement.where(Workout.exercise.in_([key for key, name in names.items() if search in name]))
    if since:
        statement = statement.where(func.date(Workout.started_at) >= since)
    if until:
        statement = statement.where(func.date(Workout.started_at) <= until)
    order = {"newest": Workout.started_at.desc(), "oldest": Workout.started_at.asc(),
             "reps": Workout.reps.desc(), "duration": Workout.duration.desc()}
    total = db.scalar(select(func.count()).select_from(statement.subquery()))
    page = statement.options(selectinload(Workout.sets), selectinload(Workout.events))
    return {"items": list(db.scalars(page.order_by(order[sort], Workout.id.desc()).offset(offset).limit(limit))),
            "total": total}


def find_workout(workout_id: int, user: CurrentUser, db: Db):
    workout = db.scalar(owned(user).where(Workout.id == workout_id))
    if workout is None:
        raise HTTPException(404, "Workout not found.")
    return workout


@api.get("/workouts/{workout_id}", response_model=WorkoutRead)
def read_workout(workout: Annotated[Workout, Depends(find_workout)]):
    return workout


@api.delete("/workouts/{workout_id}", status_code=204)
def delete_workout(workout: Annotated[Workout, Depends(find_workout)], db: Db):
    db.delete(workout)
    db.commit()


@api.get("/analytics", response_model=Activity)
@api.get("/dashboard", response_model=Activity)
def analytics(user: CurrentUser, db: Db, since: date | None = None, until: date | None = None,
              all_time: bool = False, exercise: Exercise | None = None):
    today = utcnow().date()
    end = until or today
    if end < EARLIEST_DATE or end > today:
        raise HTTPException(422, "Choose an end date between 1970 and today.")
    start = max(since or end - timedelta(days=29), EARLIEST_DATE)
    if end < start or (end - start).days > 365:
        raise HTTPException(422, "Choose a date range of up to 366 days.")
    rows = [(ts.date(), exercise, reps, duration) for ts, exercise, reps, duration in db.execute(
        select(Workout.started_at, Workout.exercise, Workout.reps, Workout.duration).where(Workout.user_id == user.id))]
    result = aggregate(rows, start, end, today, user.settings.goal, exercise)
    if all_time:
        totals = [row for row in rows if exercise is None or row[1] == exercise]
        result.update(workouts=len(totals), reps=sum(row[2] for row in totals), duration=sum(row[3] for row in totals))
    return result


api.include_router(nutrition_router)
app.include_router(api)
