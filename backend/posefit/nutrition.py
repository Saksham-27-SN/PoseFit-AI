from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import Date, ForeignKey, JSON, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, mapped_column

from .auth import CurrentUser, Db
from .db import Base

router = APIRouter(prefix="/nutrition")
Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
FoodId = Annotated[str, StringConstraints(pattern=r"^[a-z0-9-]{1,50}$")]
Allergen = Literal["milk", "egg", "fish", "shellfish", "nuts", "peanuts", "wheat", "soy", "sesame"]


class NutritionPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    diet: Literal["vegetarian", "non-vegetarian", "vegan"]
    allergies: list[Allergen] = Field(default_factory=list, max_length=9)
    restrictions: list[Literal["gluten", "dairy", "egg", "legumes", "alliums"]] = Field(default_factory=list, max_length=5)
    preferred: list[FoodId] = Field(default_factory=list, max_length=16)
    other: str = Field(default="", max_length=200)
    medical: bool = False
    workout_meals: bool = False


class Nutrients(BaseModel):
    kcal: float = Field(ge=0, le=20000)
    protein: float = Field(ge=0, le=2000)
    carbs: float = Field(ge=0, le=3000)
    fat: float = Field(ge=0, le=2000)


class FoodLog(BaseModel):
    id: Label
    label: Label
    grams: float = Field(gt=0, le=2000)
    per100: Nutrients


class MealSnapshot(BaseModel):
    label: Label
    foods: list[FoodLog] = Field(min_length=1, max_length=8)


class DailyNutrition(BaseModel):
    version: int = Field(default=0, ge=0)
    water: int = Field(default=0, ge=0, le=12000)
    foods: list[FoodLog] = Field(default_factory=list, max_length=60)
    plan: list[MealSnapshot] = Field(default_factory=list, max_length=6)
    overrides: dict[Annotated[int, Field(ge=0, le=5)], Label] = Field(default_factory=dict, max_length=6)
    targets: Nutrients | None = None
    water_target: int | None = Field(default=None, ge=100, le=6000)


class NutritionSettings(Base):
    __tablename__ = "nutrition_preferences"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)


class NutritionDay(Base):
    __tablename__ = "nutrition_days"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    day: Mapped[date] = mapped_column(Date(), primary_key=True)
    version: Mapped[int]
    data: Mapped[dict] = mapped_column(JSON)


@router.get("/preferences", response_model=NutritionPreferences | None)
def preferences(user: CurrentUser, db: Db):
    row = db.get(NutritionSettings, user.id)
    return row.data if row else None


@router.put("/preferences", response_model=NutritionPreferences)
def save_preferences(data: NutritionPreferences, user: CurrentUser, db: Db):
    row = db.get(NutritionSettings, user.id)
    if row:
        row.data = data.model_dump()
    else:
        db.add(NutritionSettings(user_id=user.id, data=data.model_dump()))
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "Nutrition preferences changed. Reload and try again.") from error
    return data


@router.get("/days/{day}", response_model=DailyNutrition)
def daily_record(day: date, user: CurrentUser, db: Db):
    row = db.get(NutritionDay, (user.id, day))
    return {**row.data, "version": row.version} if row else DailyNutrition()


@router.put("/days/{day}", response_model=DailyNutrition)
def save_day(day: date, data: DailyNutrition, user: CurrentUser, db: Db):
    new_version = data.version + 1
    values = data.model_dump(exclude={"version"})
    if data.version:
        result = db.execute(update(NutritionDay).where(
            NutritionDay.user_id == user.id, NutritionDay.day == day, NutritionDay.version == data.version,
        ).values(data=values, version=new_version))
        if result.rowcount != 1:
            raise HTTPException(409, "This nutrition log changed in another tab. Reload before editing.")
    else:
        db.add(NutritionDay(user_id=user.id, day=day, version=new_version, data=values))
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "This nutrition log changed in another tab. Reload before editing.") from error
    return {**values, "version": new_version}
