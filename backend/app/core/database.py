"""SQLAlchemy database engine and session management with PostgreSQL primary and SQLite fallback."""
import logging
from pathlib import Path
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

Base = declarative_base()


def _build_engine():
    db_url = (settings.DATABASE_URL or "").strip()
    if db_url:
        try:
            eng = create_engine(db_url, pool_pre_ping=True)
            with eng.connect() as conn:
                conn.execute(text("SELECT 1"))
            logger.info("Connected to primary database.")
            return eng
        except Exception as exc:
            if not settings.USE_SQLITE_FALLBACK:
                raise
            logger.warning("Primary database unavailable (%s); falling back to SQLite.", exc)

    sqlite_path = Path(settings.SQLITE_PATH)
    if not sqlite_path.is_absolute():
        sqlite_path = Path(__file__).resolve().parents[2] / sqlite_path
    sqlite_url = f"sqlite:///{sqlite_path.as_posix()}"
    logger.info("Using SQLite database at %s", sqlite_path)
    return create_engine(sqlite_url, connect_args={"check_same_thread": False})


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
