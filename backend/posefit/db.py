from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Config(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="POSEFIT_", env_file=Path(__file__).resolve().parents[2] / ".env",
        extra="ignore",
    )
    database_url: str = "sqlite:///./posefit.sqlite3"
    origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    secure_cookie: bool = False
    session_hours: int = 24 * 7


config = Config()
engine = create_engine(config.database_url, pool_pre_ping=True)
if engine.dialect.name == "sqlite":
    @event.listens_for(engine, "connect")
    def enable_fk(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")


class Base(DeclarativeBase):
    pass


SessionLocal = sessionmaker(engine, expire_on_commit=False)


def db_session():
    with SessionLocal() as db:
        yield db
