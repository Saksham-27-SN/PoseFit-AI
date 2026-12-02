from collections import defaultdict, deque
from datetime import timedelta
from hashlib import sha256
from secrets import token_urlsafe
from threading import Lock
from time import monotonic
from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response
from pwdlib import PasswordHash
from sqlalchemy import delete
from sqlalchemy.orm import Session

from .db import config, db_session
from .models import AuthSession, User, utcnow

Db = Annotated[Session, Depends(db_session)]
passwords = PasswordHash.recommended()
dummy_hash = passwords.hash(token_urlsafe(32))
COOKIE = "posefit_session"
_attempts = defaultdict(deque)
_lock = Lock()


def rate_limit(request: Request):
    now = monotonic()
    ip = request.client.host if request.client else "unknown"
    with _lock:
        for key, times in list(_attempts.items()):
            while times and now - times[0] >= 300:
                times.popleft()
            if not times:
                del _attempts[key]
        times = _attempts[ip]
        if len(times) >= 25:
            raise HTTPException(429, "Too many account requests. Try again in a few minutes.",
                                headers={"Retry-After": "300"})
        times.append(now)


def token_digest(request: Request):
    token = request.cookies.get(COOKIE, "")
    return sha256(token.encode()).hexdigest() if token else None


def new_session(db: Db, user: User, response: Response):
    token = token_urlsafe(32)
    ttl = timedelta(hours=config.session_hours)
    db.execute(delete(AuthSession).where(AuthSession.expires_at <= utcnow()))
    db.add(AuthSession(token_hash=sha256(token.encode()).hexdigest(), user_id=user.id, expires_at=utcnow() + ttl))
    db.commit()
    response.set_cookie(COOKIE, token, httponly=True, secure=config.secure_cookie, samesite="lax",
                        max_age=int(ttl.total_seconds()), path="/api")


def current_user(request: Request, db: Db):
    digest = token_digest(request)
    session = db.get(AuthSession, digest) if digest else None
    if session is None or session.expires_at <= utcnow():
        raise HTTPException(401, "Please sign in to continue.")
    user = db.get(User, session.user_id)
    if user is None:
        raise HTTPException(401, "Please sign in to continue.")
    return user


CurrentUser = Annotated[User, Depends(current_user)]
