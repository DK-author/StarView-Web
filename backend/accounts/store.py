"""Аккаунты, учебные классы, библиотека файлов и пометки на точках.

Хранилище — обычный SQLite из стандартной библиотеки: никаких новых
зависимостей и никакого внешнего сервера. Файл базы лежит рядом с проектом
(``data/starview.db``), поэтому вся установка остаётся переносимой: папку
можно скопировать на флешку вместе с базой.

Пароли не хранятся в открытом виде: PBKDF2-HMAC-SHA256 с индивидуальной солью.
Токены сессий тоже не хранятся как есть — только их SHA-256.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import struct
import time
import re
import secrets
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

from backend.config import AVATAR_DIR, DATA_DIR, DB_PATH, LIBRARY_DIR

PBKDF2_ROUNDS = 210_000
TOKEN_TTL_DAYS = 30
# Короткий access-токен (Bearer) живёт минуты; refresh — дни, в HttpOnly cookie.
ACCESS_TTL_MINUTES = 15
REFRESH_TTL_DAYS = 30
# Подбор кода класса: жёсткий лимит попыток на IP и на аккаунт.
JOIN_ATTEMPT_LIMIT = 5
JOIN_ATTEMPT_WINDOW_MINUTES = 15
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

_init_lock = threading.Lock()
_initialized = False


class AccountError(Exception):
    """Ошибка с текстом для пользователя."""


SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);

-- Refresh-токены живут отдельно от коротких access-сессий: rotation каждый
-- раз создаёт новую пару, старый refresh помечается использованным, а его
-- повторное предъявление трактуется как кража и сбрасывает все сессии.
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    family_id TEXT NOT NULL DEFAULT '',
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    used_at TEXT DEFAULT '',
    revoked_at TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_refresh_user ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_hash ON refresh_tokens(token_hash);

CREATE TABLE IF NOT EXISTS classes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    subject TEXT DEFAULT '',
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memberships (
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TEXT NOT NULL,
    PRIMARY KEY (class_id, user_id)
);

CREATE TABLE IF NOT EXISTS library (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    rows INTEGER NOT NULL DEFAULT 0,
    cols INTEGER NOT NULL DEFAULT 0,
    channel TEXT DEFAULT '',
    channels TEXT DEFAULT '[]',
    unit TEXT DEFAULT '',
    scale REAL DEFAULT 0,
    thumb TEXT DEFAULT '',
    is_public INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS library_folders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    path TEXT NOT NULL,
    is_public INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE (owner_id, path)
);

CREATE TABLE IF NOT EXISTS favorites (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    library_id INTEGER NOT NULL REFERENCES library(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, library_id)
);

CREATE TABLE IF NOT EXISTS class_files (
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    library_id INTEGER NOT NULL REFERENCES library(id) ON DELETE CASCADE,
    added_at TEXT NOT NULL,
    PRIMARY KEY (class_id, library_id)
);

CREATE TABLE IF NOT EXISTS annotations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    library_id INTEGER NOT NULL REFERENCES library(id) ON DELETE CASCADE,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
    col REAL NOT NULL,
    row REAL NOT NULL,
    width REAL NOT NULL DEFAULT 0,
    height REAL NOT NULL DEFAULT 0,
    channel TEXT DEFAULT '',
    title TEXT NOT NULL,
    body TEXT DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_annotations_library ON annotations(library_id);
CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_class ON memberships(class_id);
CREATE INDEX IF NOT EXISTS idx_library_owner ON library(owner_id);
CREATE INDEX IF NOT EXISTS idx_library_folders_owner ON library_folders(owner_id);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_class_files_class ON class_files(class_id);
CREATE INDEX IF NOT EXISTS idx_class_files_library ON class_files(library_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- ----------------------- новые таблицы -----------------------
CREATE TABLE IF NOT EXISTS sessions_ext (
    token_hash TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE,
    user_agent TEXT DEFAULT '',
    ip TEXT DEFAULT '',
    last_seen_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS recovery_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    used_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS class_staff (
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'co_teacher',
    added_at TEXT NOT NULL,
    PRIMARY KEY (class_id, user_id)
);

CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS group_members (
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    instructions TEXT DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'report',
    deadline TEXT DEFAULT '',
    max_points INTEGER NOT NULL DEFAULT 100,
    rubric TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'draft',
    target TEXT NOT NULL DEFAULT 'all',
    target_group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
    target_user_ids TEXT DEFAULT '[]',
    created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT DEFAULT '',
    closed_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS assignment_materials (
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    library_id INTEGER NOT NULL REFERENCES library(id) ON DELETE CASCADE,
    added_at TEXT NOT NULL,
    PRIMARY KEY (assignment_id, library_id)
);

CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    version INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'draft',
    submitted_at TEXT DEFAULT '',
    grade REAL,
    feedback TEXT DEFAULT '',
    reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TEXT DEFAULT '',
    content TEXT DEFAULT '{}',
    file_library_id INTEGER REFERENCES library(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (assignment_id, student_id, version)
);

CREATE TABLE IF NOT EXISTS submission_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT DEFAULT '',
    pinned INTEGER NOT NULL DEFAULT 0,
    target TEXT NOT NULL DEFAULT 'all',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcement_reads (
    announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    read_at TEXT NOT NULL,
    PRIMARY KEY (announcement_id, user_id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL DEFAULT 'info',
    title TEXT NOT NULL,
    body TEXT DEFAULT '',
    link TEXT DEFAULT '',
    read_at TEXT DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_type TEXT DEFAULT '',
    target_id INTEGER,
    details TEXT DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_class_staff_class ON class_staff(class_id);
CREATE INDEX IF NOT EXISTS idx_class_staff_user ON class_staff(user_id);
CREATE INDEX IF NOT EXISTS idx_groups_class ON groups(class_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_assignments_class ON assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON assignments(status);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(status);
CREATE INDEX IF NOT EXISTS idx_submission_comments_sub ON submission_comments(submission_id);
CREATE INDEX IF NOT EXISTS idx_announcements_class ON announcements(class_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read_at);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_log(actor_id);

-- Попытки входа по коду класса: лимит 5 за 15 минут на IP и на аккаунт.
CREATE TABLE IF NOT EXISTS join_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip TEXT NOT NULL DEFAULT '',
    user_id INTEGER,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_join_attempts_ip ON join_attempts(ip, created_at);
CREATE INDEX IF NOT EXISTS idx_join_attempts_user ON join_attempts(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_target ON audit_log(target_type, target_id);
"""



def _connect() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=15, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA synchronous = NORMAL")
    return connection


@contextmanager
def db():
    connection = _connect()
    try:
        yield connection
        connection.commit()
    finally:
        connection.close()


def init_db() -> None:
    global _initialized
    with _init_lock:
        if _initialized:
            return
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        with db() as connection:
            connection.execute("PRAGMA journal_mode = WAL")
            connection.execute("PRAGMA cache_size = -8000")
            connection.executescript(SCHEMA)
            # Миграции: добавление новых колонок в существующие таблицы.
            _MIGRATIONS = [
                "ALTER TABLE users ADD COLUMN bio TEXT DEFAULT ''",
                "ALTER TABLE users ADD COLUMN group_name TEXT DEFAULT ''",
                "ALTER TABLE users ADD COLUMN avatar_color TEXT DEFAULT ''",
                "ALTER TABLE users ADD COLUMN surname TEXT DEFAULT ''",
                "ALTER TABLE users ADD COLUMN avatar TEXT DEFAULT ''",
                "ALTER TABLE users ADD COLUMN locale TEXT DEFAULT 'ru'",
                "ALTER TABLE users ADD COLUMN last_seen_at TEXT DEFAULT ''",
                "ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'",
                "ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE users ADD COLUMN totp_secret TEXT DEFAULT ''",
                "ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE classes ADD COLUMN description TEXT DEFAULT ''",
                "ALTER TABLE classes ADD COLUMN semester TEXT DEFAULT ''",
                "ALTER TABLE classes ADD COLUMN group_name TEXT DEFAULT ''",
                "ALTER TABLE classes ADD COLUMN status TEXT DEFAULT 'active'",
                "ALTER TABLE classes ADD COLUMN color TEXT DEFAULT ''",
                "ALTER TABLE classes ADD COLUMN starts_at TEXT DEFAULT ''",
                "ALTER TABLE classes ADD COLUMN ends_at TEXT DEFAULT ''",
                "ALTER TABLE classes ADD COLUMN allow_student_files INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE classes ADD COLUMN default_deadline_days INTEGER NOT NULL DEFAULT 7",
                "ALTER TABLE classes ADD COLUMN invite_expires_at TEXT DEFAULT ''",
                "ALTER TABLE classes ADD COLUMN archived_at TEXT DEFAULT ''",
                "ALTER TABLE classes ADD COLUMN cover_thumb TEXT DEFAULT ''",
                "ALTER TABLE classes ADD COLUMN kind TEXT DEFAULT 'educational'",
                "ALTER TABLE memberships ADD COLUMN status TEXT DEFAULT 'active'",
                "ALTER TABLE memberships ADD COLUMN group_id INTEGER",
                "ALTER TABLE memberships ADD COLUMN role_in_class TEXT DEFAULT 'student'",
                "ALTER TABLE library ADD COLUMN description TEXT DEFAULT ''",
                "ALTER TABLE library ADD COLUMN tags TEXT DEFAULT ''",
                "ALTER TABLE library ADD COLUMN folder TEXT DEFAULT ''",
                "ALTER TABLE library ADD COLUMN download_count INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE library ADD COLUMN last_opened_at TEXT DEFAULT ''",
                "ALTER TABLE annotations ADD COLUMN status TEXT DEFAULT 'open'",
                "ALTER TABLE annotations ADD COLUMN resolved_by INTEGER",
                "ALTER TABLE annotations ADD COLUMN resolved_at TEXT DEFAULT ''",
                "ALTER TABLE annotations ADD COLUMN priority TEXT DEFAULT 'normal'",
                "ALTER TABLE annotations ADD COLUMN updated_at TEXT DEFAULT ''",
                "ALTER TABLE annotations ADD COLUMN width REAL NOT NULL DEFAULT 0",
                "ALTER TABLE annotations ADD COLUMN height REAL NOT NULL DEFAULT 0",
            ]
            for stmt in _MIGRATIONS:
                try:
                    connection.execute(stmt)
                except sqlite3.OperationalError:
                    pass  # колонка уже существует
            # Папки, сохранённые до появления таблицы, заводим из путей файлов.
            for row in connection.execute(
                "SELECT DISTINCT owner_id, folder FROM library WHERE folder <> ''"
            ).fetchall():
                _ensure_folder_chain(connection, int(row["owner_id"]), row["folder"])
        _initialized = True
        cleanup_expired_sessions()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")

def cleanup_expired_sessions() -> int:
    """Удалить просроченные сессии и их расширенные метаданные."""
    now = _now()
    with db() as connection:
        cursor = connection.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
        return int(cursor.rowcount or 0)


def _hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), PBKDF2_ROUNDS
    ).hex()


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _public_user(row: sqlite3.Row | dict) -> dict:
    keys = row.keys() if hasattr(row, "keys") else []
    def get(key, default=None):
        try:
            return row[key]
        except (KeyError, IndexError, TypeError):
            return default
    return {
        "id": int(row["id"]),
        "email": row["email"],
        "name": row["name"],
        "surname": get("surname", "") or "",
        "role": row["role"],
        "bio": get("bio", "") or "",
        "group_name": get("group_name", "") or "",
        "avatar_color": get("avatar_color", "") or "",
        "avatar": get("avatar", "") or "",
        "locale": get("locale", "ru") or "ru",
        "status": get("status", "active") or "active",
        "is_admin": bool(get("is_admin", 0)),
        "totp_enabled": bool(get("totp_enabled", 0)),
        # Академические поля хаба: ORCID даёт отметку подтверждённого исследователя.
        "orcid": get("orcid", "") or "",
        "affiliation": get("affiliation", "") or "",
        "research_interests": get("research_interests", "") or "",
        "is_verified_researcher": bool(get("is_verified_researcher", 0)),
        "profile_public": bool(get("profile_public", 1)),
        "created_at": row["created_at"],
        "last_seen_at": get("last_seen_at", "") or "",
    }


# ------------------------------- аккаунты -------------------------------


def register(
    email: str,
    name: str,
    password: str,
    role: str = "student",
    surname: str = "",
) -> dict:
    email = (email or "").strip().lower()
    name = (name or "").strip()
    surname = (surname or "").strip()[:60]
    # Права администратора при самостоятельной регистрации не выдаются:
    # иначе первый же запрос к /auth/register даёт полный доступ.
    if role == "admin":
        raise AccountError("Роль администратора назначает только администратор")
    role = role if role in ("student", "assistant", "teacher", "observer") else "student"

    if not EMAIL_RE.match(email):
        raise AccountError("Введите корректный адрес электронной почты")
    if len(name) < 2:
        raise AccountError("Имя должно содержать минимум 2 символа")
    if len(password or "") < 6:
        raise AccountError("Пароль должен содержать минимум 6 символов")

    salt = secrets.token_hex(16)
    password_hash = _hash_password(password, salt)
    try:
        with db() as connection:
            cursor = connection.execute(
                "INSERT INTO users (email, name, surname, role, salt, password_hash, created_at)"
                " VALUES (?, ?, ?, ?, ?, ?, ?)",
                (email, name, surname, role, salt, password_hash, _now()),
            )
            user_id = int(cursor.lastrowid)
            row = connection.execute(
                "SELECT * FROM users WHERE id = ?", (user_id,)
            ).fetchone()
    except sqlite3.IntegrityError as exc:
        raise AccountError("Аккаунт с такой почтой уже существует") from exc

    return _public_user(row)


def authenticate(email: str, password: str, totp_code: str = "") -> dict:
    email = (email or "").strip().lower()
    with db() as connection:
        row = connection.execute(
            "SELECT * FROM users WHERE email = ?", (email,)
        ).fetchone()
    if row is None:
        raise AccountError("Неверная почта или пароль")
    candidate = _hash_password(password or "", row["salt"])
    if not secrets.compare_digest(candidate, row["password_hash"]):
        raise AccountError("Неверная почта или пароль")
    try:
        status = row["status"] or "active"
    except (KeyError, IndexError):
        status = "active"
    if status == "disabled":
        raise AccountError("Аккаунт отключён")
    try:
        enabled = int(row["totp_enabled"] or 0)
    except (KeyError, IndexError):
        enabled = 0
    try:
        secret = row["totp_secret"] or ""
    except (KeyError, IndexError):
        secret = ""
    if enabled:
        ok = _totp_verify(secret, totp_code or "")
        if not ok:
            # Попробовать резервный код.
            ok = _consume_recovery_code(int(row["id"]), totp_code or "")
        if not ok:
            raise AccountError("Неверный код двухфакторной аутентификации")
    return _public_user(row)


def create_session(user_id: int, user_agent: str = "", ip: str = "") -> str:
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TTL_MINUTES)
    th = _hash_token(token)
    with db() as connection:
        connection.execute(
            "INSERT INTO sessions (token_hash, user_id, created_at, expires_at)"
            " VALUES (?, ?, ?, ?)",
            (th, user_id, _now(), expires.isoformat(timespec="seconds")),
        )
        try:
            connection.execute(
                "INSERT OR REPLACE INTO sessions_ext (token_hash, user_agent, ip, last_seen_at)"
                " VALUES (?, ?, ?, ?)",
                (th, (user_agent or "")[:500], (ip or "")[:64], _now()),
            )
        except Exception:
            pass
        # Старые сессии не копятся бесконечно.
        connection.execute(
            "DELETE FROM sessions WHERE expires_at < ?", (_now(),)
        )
    return token


def create_refresh_token(user_id: int, family_id: str = "") -> str:
    """Новый refresh-токен; family связывает цепочку ротаций одного входа."""
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(days=REFRESH_TTL_DAYS)
    with db() as connection:
        connection.execute(
            "INSERT INTO refresh_tokens (user_id, token_hash, family_id, created_at, expires_at)"
            " VALUES (?, ?, ?, ?, ?)",
            (int(user_id), _hash_token(token), family_id or secrets.token_urlsafe(16), _now(), expires.isoformat(timespec="seconds")),
        )
        connection.execute("DELETE FROM refresh_tokens WHERE expires_at < ?", (_now(),))
    return token


def rotate_refresh_token(refresh_token: str | None) -> dict | None:
    """Обменять refresh на новую пару.

    Возвращает {"user", "refresh", "access"} или None. Повторное предъявление
    уже использованного токена = кража: отзываются все сессии и refresh-токены.
    """
    if not refresh_token:
        return None
    token_hash = _hash_token(refresh_token)
    with db() as connection:
        row = connection.execute(
            "SELECT * FROM refresh_tokens WHERE token_hash = ?", (token_hash,)
        ).fetchone()
        if row is None:
            return None
        if row["used_at"] or row["revoked_at"]:
            user_id = int(row["user_id"])
            connection.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
            connection.execute(
                "UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at = ''",
                (_now(), user_id),
            )
            _audit(user_id, "auth.refresh_reuse", "user", user_id, {})
            return None
        if row["expires_at"] <= _now():
            return None
        user_id = int(row["user_id"])
        family_id = row["family_id"] or ""
        connection.execute(
            "UPDATE refresh_tokens SET used_at = ? WHERE token_hash = ?", (_now(), token_hash)
        )
        user_row = connection.execute(
            "SELECT * FROM users WHERE id = ? AND COALESCE(status, 'active') != 'disabled'",
            (user_id,),
        ).fetchone()
        if user_row is None:
            return None
        user = _public_user(user_row)
    new_refresh = create_refresh_token(user_id, family_id)
    access = create_session(user_id)
    return {"user": user, "refresh": new_refresh, "access": access}


def revoke_refresh_token(refresh_token: str | None) -> None:
    if not refresh_token:
        return
    with db() as connection:
        connection.execute(
            "UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at = ''",
            (_now(), _hash_token(refresh_token)),
        )


def delete_all_sessions(user_id: int) -> None:
    """Сбросить все access-сессии и refresh-токены пользователя."""
    with db() as connection:
        connection.execute("DELETE FROM sessions WHERE user_id = ?", (int(user_id),))
        connection.execute(
            "UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at = ''",
            (_now(), int(user_id)),
        )


def user_by_refresh(refresh_token: str | None) -> dict | None:
    """Пользователь по действующему (не отозванному и не использованному) refresh-токену."""
    if not refresh_token:
        return None
    with db() as connection:
        row = connection.execute(
            "SELECT u.* FROM refresh_tokens r JOIN users u ON u.id = r.user_id"
            " WHERE r.token_hash = ? AND r.expires_at > ? AND r.used_at = '' AND r.revoked_at = ''"
            " AND COALESCE(u.status, 'active') != 'disabled'",
            (_hash_token(refresh_token), _now()),
        ).fetchone()
    return _public_user(row) if row else None


def user_by_token(token: str | None) -> dict | None:
    if not token:
        return None
    with db() as connection:
        row = connection.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id"
            " WHERE s.token_hash = ? AND s.expires_at > ?"
            " AND COALESCE(u.status, 'active') != 'disabled'",
            (_hash_token(token), _now()),
        ).fetchone()
    return _public_user(row) if row else None


def change_password(user: dict, old_password: str, new_password: str) -> None:
    if len(new_password or "") < 6:
        raise AccountError("Пароль должен быть не короче 6 символов")
    with db() as connection:
        row = connection.execute(
            "SELECT password_hash, salt FROM users WHERE id = ?", (int(user["id"]),)
        ).fetchone()
    if row is None:
        raise AccountError("Пользователь не найден")
    if not secrets.compare_digest(_hash_password(old_password or "", row["salt"]), row["password_hash"]):
        raise AccountError("Неверный текущий пароль")
    salt = secrets.token_hex(16)
    pwd_hash = _hash_password(new_password, salt)
    with db() as connection:
        connection.execute(
            "UPDATE users SET password_hash = ?, salt = ? WHERE id = ?",
            (pwd_hash, salt, int(user["id"])),
        )
    _audit(user["id"], "password.change", "user", user["id"], {})


def delete_session(token: str | None) -> None:
    if not token:
        return
    with db() as connection:
        connection.execute(
            "DELETE FROM sessions WHERE token_hash = ?", (_hash_token(token),)
        )


def delete_account(user: dict, password: str) -> None:
    with db() as connection:
        row = connection.execute(
            "SELECT password_hash, salt FROM users WHERE id = ?", (int(user["id"]),)
        ).fetchone()
    if row is None:
        raise AccountError("Пользователь не найден")
    if not secrets.compare_digest(_hash_password(password or "", row["salt"]), row["password_hash"]):
        raise AccountError("Неверный пароль")
    # Собрать файлы библиотеки и аватар для удаления с диска.
    stored_names = []
    avatar_name = ""
    with db() as connection:
        profile = connection.execute(
            "SELECT avatar FROM users WHERE id = ?", (int(user["id"]),)
        ).fetchone()
        if profile is not None:
            avatar_name = profile["avatar"] or ""
        for r in connection.execute(
            "SELECT stored_name FROM library WHERE owner_id = ?", (int(user["id"]),)
        ).fetchall():
            stored_names.append(r["stored_name"])
        # Удалить данные пользователя (каскады сработают по FK, но явно чистим).
        connection.execute("DELETE FROM recovery_codes WHERE user_id = ?", (int(user["id"]),))
        connection.execute("DELETE FROM sessions WHERE user_id = ?", (int(user["id"]),))
        connection.execute("DELETE FROM memberships WHERE user_id = ?", (int(user["id"]),))
        connection.execute("DELETE FROM class_staff WHERE user_id = ?", (int(user["id"]),))
        connection.execute("DELETE FROM annotations WHERE author_id = ?", (int(user["id"]),))
        connection.execute("DELETE FROM library WHERE owner_id = ?", (int(user["id"]),))
        # Классы, созданные пользователем — удаляем вместе с ними.
        for r in connection.execute(
            "SELECT id FROM classes WHERE owner_id = ?", (int(user["id"]),)
        ).fetchall():
            cid = int(r["id"])
            connection.execute("DELETE FROM class_files WHERE class_id = ?", (cid,))
            connection.execute("DELETE FROM assignments WHERE class_id = ?", (cid,))
            connection.execute("DELETE FROM memberships WHERE class_id = ?", (cid,))
            connection.execute("DELETE FROM class_staff WHERE class_id = ?", (cid,))
            connection.execute("DELETE FROM classes WHERE id = ?", (cid,))
        connection.execute("DELETE FROM users WHERE id = ?", (int(user["id"]),))
    for name in stored_names:
        try:
            (LIBRARY_DIR / name).unlink(missing_ok=True)
        except Exception:
            pass
    if avatar_name and re.fullmatch(r"[A-Za-z0-9._-]{1,80}", avatar_name):
        try:
            (AVATAR_DIR / avatar_name).unlink(missing_ok=True)
        except Exception:
            pass
    _audit(user["id"], "account.delete", "user", user["id"], {})


def update_profile(
    user_id: int,
    name: str | None = None,
    surname: str | None = None,
    role: str | None = None,
    bio: str | None = None,
    group_name: str | None = None,
    avatar_color: str | None = None,
    avatar: str | None = None,
    locale: str | None = None,
    status: str | None = None,
) -> dict:
    fields: list[str] = []
    values: list[object] = []
    if name is not None:
        name = name.strip()
        if len(name) < 2:
            raise AccountError("Имя должно содержать минимум 2 символа")
        fields.append("name = ?")
        values.append(name)
    if surname is not None:
        surname = surname.strip()
        if len(surname) > 60:
            raise AccountError("Фамилия длиннее 60 символов")
        fields.append("surname = ?")
        values.append(surname)
    if role is not None:
        if role not in ("student", "assistant", "teacher", "observer", "admin"):
            raise AccountError("Неизвестная роль")
        fields.append("role = ?")
        values.append(role)
    if bio is not None:
        fields.append("bio = ?")
        values.append(bio.strip()[:500])
    if group_name is not None:
        fields.append("group_name = ?")
        values.append(group_name.strip()[:80])
    if avatar is not None:
        # Имя файла в папке data/avatars: буквы-цифры, точка и дефис, без путей.
        safe = str(avatar).strip()
        if safe and not re.fullmatch(r"[A-Za-z0-9._-]{1,80}", safe):
            raise AccountError("Недопустимое имя файла аватара")
        fields.append("avatar = ?")
        values.append(safe)
    if avatar_color is not None:
        fields.append("avatar_color = ?")
        values.append(avatar_color.strip()[:20])
    if locale is not None:
        if locale not in ("ru", "be", "en"):
            raise AccountError("Неизвестный язык")
        fields.append("locale = ?")
        values.append(locale)
    if status is not None:
        if status not in ("active", "disabled"):
            raise AccountError("Неизвестный статус")
        fields.append("status = ?")
        values.append(status)
    if not fields:
        raise AccountError("Нет изменений")
    values.append(user_id)
    with db() as connection:
        connection.execute(f"UPDATE users SET {', '.join(fields)} WHERE id = ?", values)
        row = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return _public_user(row)


def touch_last_seen(user_id: int) -> None:
    with db() as connection:
        connection.execute("UPDATE users SET last_seen_at = ? WHERE id = ?", (_now(), user_id))


# -------------------------------- классы --------------------------------


def _class_code(connection: sqlite3.Connection) -> str:
    for _ in range(20):
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        exists = connection.execute(
            "SELECT 1 FROM classes WHERE code = ?", (code,)
        ).fetchone()
        if not exists:
            return code
    raise AccountError("Не удалось создать код класса, попробуйте ещё раз")


def create_class(
    owner: dict,
    name: str,
    subject: str = "",
    description: str = "",
    semester: str = "",
    group_name: str = "",
    color: str = "",
    starts_at: str = "",
    ends_at: str = "",
    allow_student_files: bool = False,
    default_deadline_days: int = 7,
    kind: str = "educational",
) -> dict:
    if owner["role"] not in ("teacher", "assistant", "admin"):
        raise AccountError("Класс может создать только преподаватель")
    name = (name or "").strip()
    if len(name) < 2:
        raise AccountError("Название класса слишком короткое")
    with db() as connection:
        code = _class_code(connection)
        kind = (kind or "educational").strip().lower()
        if kind not in ("educational", "research"):
            kind = "educational"
        cursor = connection.execute(
            "INSERT INTO classes (code, name, subject, description, semester, group_name,"
            " color, starts_at, ends_at, allow_student_files, default_deadline_days,"
            " owner_id, created_at, status, kind, group_type, join_policy)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)",
            (
                code,
                name,
                (subject or "").strip(),
                (description or "").strip()[:2000],
                (semester or "").strip()[:80],
                (group_name or "").strip()[:80],
                (color or "").strip()[:20],
                (starts_at or "").strip()[:40],
                (ends_at or "").strip()[:40],
                1 if allow_student_files else 0,
                int(default_deadline_days or 7),
                owner["id"],
                _now(),
                kind,
                # Тип группы хаба: исследовательская — лаборатория LAB, учебная — CLASS.
                "LAB" if kind == "research" else "CLASS",
                "invite" if kind == "research" else "code",
            ),
        )
        class_id = int(cursor.lastrowid)
        connection.execute(
            "INSERT INTO memberships (class_id, user_id, joined_at, status, role_in_class)"
            " VALUES (?, ?, ?, 'active', 'student')",
            (class_id, owner["id"], _now()),
        )
        # владелец — в class_staff
        connection.execute(
            "INSERT OR IGNORE INTO class_staff (class_id, user_id, role, added_at)"
            " VALUES (?, ?, 'owner', ?)",
            (class_id, owner["id"], _now()),
        )
    _audit(owner["id"], "class.create", "class", class_id, {"name": name})
    return class_summary(class_id, owner)


def join_class(user: dict, code: str) -> dict:
    code = (code or "").strip().upper()
    if not code:
        raise AccountError("Введите код класса")
    with db() as connection:
        row = connection.execute(
            "SELECT * FROM classes WHERE code = ?", (code,)
        ).fetchone()
        if row is None:
            raise AccountError("Класс с таким кодом не найден")
        connection.execute(
            "INSERT OR IGNORE INTO memberships (class_id, user_id, joined_at)"
            " VALUES (?, ?, ?)",
            (int(row["id"]), user["id"], _now()),
        )
    return class_detail(int(row["id"]), user)


CLASS_SELECT = """
SELECT c.*,
       u.name AS owner_name,
       (SELECT COUNT(*) FROM memberships m WHERE m.class_id = c.id AND m.status='active') AS members,
       (SELECT COUNT(*) FROM class_files f WHERE f.class_id = c.id) AS files,
       (c.owner_id = ?) AS is_owner,
       COALESCE((SELECT role FROM class_staff s WHERE s.class_id=c.id AND s.user_id=?), '') AS my_staff_role
FROM classes c
JOIN users u ON u.id = c.owner_id
"""


def _class_row(row: sqlite3.Row) -> dict:
    def g(key, default=None):
        try:
            return row[key]
        except (KeyError, IndexError):
            return default
    return {
        "id": int(row["id"]),
        "code": row["code"],
        "name": row["name"],
        "subject": row["subject"] or "",
        "description": g("description", "") or "",
        "semester": g("semester", "") or "",
        "group_name": g("group_name", "") or "",
        "status": g("status", "active") or "active",
        "color": g("color", "") or "",
        "starts_at": g("starts_at", "") or "",
        "ends_at": g("ends_at", "") or "",
        "allow_student_files": bool(g("allow_student_files", 0)),
        "default_deadline_days": int(g("default_deadline_days", 7) or 7),
        "invite_expires_at": g("invite_expires_at", "") or "",
        "archived_at": g("archived_at", "") or "",
        "cover_thumb": g("cover_thumb", "") or "",
        "kind": g("kind", "educational") or "educational",
        "owner_id": int(row["owner_id"]),
        "owner_name": row["owner_name"],
        "members": int(row["members"]),
        "files": int(row["files"]),
        "is_owner": bool(row["is_owner"]),
        "my_staff_role": g("my_staff_role", "") or "",
        "created_at": row["created_at"],
    }


def list_classes(user: dict) -> list[dict]:
    with db() as connection:
        rows = connection.execute(
            CLASS_SELECT
            + " JOIN memberships m ON m.class_id = c.id WHERE m.user_id = ?"
            " ORDER BY c.created_at DESC",
            (user["id"], user["id"], user["id"]),
        ).fetchall()
    return [_class_row(row) for row in rows]


def class_visible(class_id: int, user: dict) -> bool:
    with db() as connection:
        row = connection.execute(
            "SELECT 1 FROM memberships WHERE class_id = ? AND user_id = ?",
            (class_id, user["id"]),
        ).fetchone()
    return row is not None


def class_summary(class_id: int, user: dict) -> dict:
    if not class_visible(class_id, user):
        raise AccountError("Класс не найден")
    with db() as connection:
        row = connection.execute(
            CLASS_SELECT + " WHERE c.id = ?", (user["id"], user["id"], class_id)
        ).fetchone()
    if row is None:
        raise AccountError("Класс не найден")
    return _class_row(row)


def class_detail(class_id: int, user: dict) -> dict:
    summary = class_summary(class_id, user)
    with db() as connection:
        members = connection.execute(
            "SELECT u.id, u.name, u.email, u.role, u.group_name, m.joined_at, m.status, m.role_in_class, m.group_id"
            " FROM memberships m JOIN users u ON u.id = m.user_id"
            " WHERE m.class_id = ? ORDER BY u.role DESC, u.name",
            (class_id,),
        ).fetchall()
        files = connection.execute(
            "SELECT l.*, u.name AS owner_name,"
            " EXISTS(SELECT 1 FROM favorites f WHERE f.library_id = l.id AND f.user_id = ?) AS favorite"
            " FROM class_files cf JOIN library l ON l.id = cf.library_id"
            " JOIN users u ON u.id = l.owner_id WHERE cf.class_id = ?"
            " ORDER BY cf.added_at DESC",
            (user["id"], class_id),
        ).fetchall()
        staff = connection.execute(
            "SELECT s.user_id, s.role, u.name, u.email FROM class_staff s JOIN users u ON u.id=s.user_id WHERE s.class_id=?",
            (class_id,),
        ).fetchall()
        groups = connection.execute(
            "SELECT g.id, g.name, (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id=g.id) AS members"
            " FROM groups g WHERE g.class_id=? ORDER BY g.name",
            (class_id,),
        ).fetchall()
        assign_count = connection.execute(
            "SELECT COUNT(*) AS c FROM assignments WHERE class_id=?", (class_id,)
        ).fetchone()["c"]
        ann_count = connection.execute(
            "SELECT COUNT(*) AS c FROM announcements WHERE class_id=?", (class_id,)
        ).fetchone()["c"]
    summary["members_detail"] = [
        {
            "id": int(row["id"]),
            "name": row["name"],
            "email": row["email"],
            "role": row["role"],
            "group_name": row["group_name"] or "",
            "joined_at": row["joined_at"],
            "status": row["status"] or "active",
            "role_in_class": row["role_in_class"] or "student",
            "group_id": row["group_id"],
        }
        for row in members
    ]
    summary["files_detail"] = [_library_row(row) for row in files]
    summary["staff"] = [
        {"user_id": int(r["user_id"]), "name": r["name"], "email": r["email"], "role": r["role"]}
        for r in staff
    ]
    summary["groups"] = [{"id": int(g["id"]), "name": g["name"], "members": int(g["members"])} for g in groups]
    summary["assignments_count"] = int(assign_count)
    summary["announcements_count"] = int(ann_count)
    summary["is_member"] = any(item["id"] == user["id"] for item in summary["members_detail"])
    summary["can_manage"] = bool(summary["is_owner"]) or summary["my_staff_role"] in ("owner", "co_teacher", "assistant") or user.get("is_admin")
    summary["can_grade"] = bool(summary["is_owner"]) or summary["my_staff_role"] in ("owner", "co_teacher", "assistant") or user.get("is_admin")
    return summary


def delete_class(class_id: int, user: dict) -> None:
    with db() as connection:
        row = connection.execute(
            "SELECT owner_id FROM classes WHERE id = ?", (class_id,)
        ).fetchone()
        if row is None:
            raise AccountError("Класс не найден")
        if int(row["owner_id"]) != user["id"]:
            raise AccountError("Удалить класс может только его создатель")
        connection.execute("DELETE FROM classes WHERE id = ?", (class_id,))


def add_class_file(class_id: int, library_id: int, user: dict) -> None:
    summary = class_summary(class_id, user)
    if not summary["is_owner"]:
        raise AccountError("Добавлять файлы в класс может только преподаватель")
    with db() as connection:
        owned = connection.execute(
            "SELECT 1 FROM library WHERE id = ?", (library_id,)
        ).fetchone()
        if owned is None:
            raise AccountError("Файл библиотеки не найден")
        connection.execute(
            "INSERT OR IGNORE INTO class_files (class_id, library_id, added_at)"
            " VALUES (?, ?, ?)",
            (class_id, library_id, _now()),
        )


def remove_class_file(class_id: int, library_id: int, user: dict) -> None:
    summary = class_summary(class_id, user)
    if not summary["is_owner"]:
        raise AccountError("Убирать файлы из класса может только преподаватель")
    with db() as connection:
        connection.execute(
            "DELETE FROM class_files WHERE class_id = ? AND library_id = ?",
            (class_id, library_id),
        )


def remove_member(class_id: int, member_id: int, user: dict) -> None:
    summary = class_summary(class_id, user)
    if not summary["is_owner"]:
        raise AccountError("Удалять участников может только преподаватель")
    if member_id == user["id"]:
        raise AccountError("Нельзя удалить себя из класса")
    with db() as connection:
        connection.execute(
            "DELETE FROM memberships WHERE class_id = ? AND user_id = ?",
            (class_id, member_id),
        )


# ------------------------------- библиотека -------------------------------

LIBRARY_SELECT = """
SELECT l.*, u.name AS owner_name,
       EXISTS(SELECT 1 FROM favorites f WHERE f.library_id = l.id AND f.user_id = :uid) AS favorite
FROM library l JOIN users u ON u.id = l.owner_id
"""


def _library_row(row: sqlite3.Row) -> dict:
    try:
        thumb = json.loads(row["thumb"]) if row["thumb"] else None
    except (TypeError, ValueError):
        thumb = None
    try:
        channels = json.loads(row["channels"]) if row["channels"] else []
    except (TypeError, ValueError):
        channels = []
    return {
        "id": int(row["id"]),
        "owner_id": int(row["owner_id"]),
        "owner_name": row["owner_name"] if "owner_name" in row.keys() else "",
        "filename": row["filename"],
        "stored_name": row["stored_name"],
        "size_bytes": int(row["size_bytes"]),
        "rows": int(row["rows"]),
        "cols": int(row["cols"]),
        "channel": row["channel"] or "",
        "channels": channels,
        "unit": row["unit"] or "",
        "scale_nm_per_pixel": float(row["scale"] or 0),
        "thumb": thumb,
        "is_public": bool(row["is_public"]),
        "favorite": bool(row["favorite"]),
        "folder": (row["folder"] or "") if "folder" in row.keys() else "",
        # Поля хаба: пространство, видимость, публикация, клонирование.
        "workspace_kind": (row["workspace_kind"] if "workspace_kind" in row.keys() else "personal") or "personal",
        "workspace_id": int((row["workspace_id"] if "workspace_id" in row.keys() else 0) or 0),
        "visibility": (row["visibility"] if "visibility" in row.keys() else "private") or "private",
        "public_title": (row["public_title"] if "public_title" in row.keys() else "") or "",
        "public_description": (row["public_description"] if "public_description" in row.keys() else "") or "",
        "material": (row["material"] if "material" in row.keys() else "") or "",
        "medium": (row["medium"] if "medium" in row.keys() else "") or "",
        "probe_type": (row["probe_type"] if "probe_type" in row.keys() else "") or "",
        "license": (row["license"] if "license" in row.keys() else "") or "",
        "allow_raw_download": bool(int((row["allow_raw_download"] if "allow_raw_download" in row.keys() else 0) or 0)),
        "allow_fork": bool(int((row["allow_fork"] if "allow_fork" in row.keys() else 1) or 0)),
        "allow_comments": bool(int((row["allow_comments"] if "allow_comments" in row.keys() else 1) or 0)),
        "forked_from": (row["forked_from"] if "forked_from" in row.keys() else None),
        "published_at": (row["published_at"] if "published_at" in row.keys() else "") or "",
        "views": int((row["views"] if "views" in row.keys() else 0) or 0),
        "forks": int((row["forks"] if "forks" in row.keys() else 0) or 0),
        "created_at": row["created_at"],
    }


def _clean_folder(value: str) -> str:
    """Относительный путь папки: без ведущих слешей и выхода выше корня."""
    parts = []
    for part in str(value or "").replace("\\", "/").split("/"):
        part = part.strip()
        if part and part not in (".", ".."):
            parts.append(part[:80])
    return "/".join(parts)[:300]


def _ensure_folder_chain(connection, owner_id: int, path: str) -> None:
    """Записать все уровни пути: «A/B/C» → A, A/B, A/B/C (родители нужны меню)."""
    folder = _clean_folder(path)
    if not folder:
        return
    parts = folder.split("/")
    stamp = _now()
    for index in range(1, len(parts) + 1):
        connection.execute(
            "INSERT OR IGNORE INTO library_folders (owner_id, path, is_public, created_at)"
            " VALUES (?, ?, 0, ?)",
            (int(owner_id), "/".join(parts[:index]), stamp),
        )


def add_library(
    owner: dict,
    filename: str,
    stored_name: str,
    size_bytes: int,
    rows: int,
    cols: int,
    channel: str,
    channels: list[str],
    unit: str,
    scale: float,
    thumb: dict | None,
    is_public: bool = False,
    folder: str = "",
) -> dict:
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO library (owner_id, filename, stored_name, size_bytes, rows, cols,"
            " channel, channels, unit, scale, thumb, is_public, folder, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                owner["id"],
                filename,
                stored_name,
                int(size_bytes),
                int(rows),
                int(cols),
                channel,
                json.dumps(channels),
                unit,
                float(scale or 0),
                json.dumps(thumb) if thumb else "",
                1 if is_public else 0,
                _clean_folder(folder),
                _now(),
            ),
        )
        library_id = int(cursor.lastrowid)
        _ensure_folder_chain(connection, int(owner["id"]), folder)
    return get_library(library_id, owner)


def _access_clause() -> str:
    return (
        "(l.owner_id = :uid OR l.is_public = 1 OR EXISTS("
        "SELECT 1 FROM class_files cf JOIN memberships m ON m.class_id = cf.class_id"
        " WHERE cf.library_id = l.id AND m.user_id = :uid))"
    )


def list_library(user: dict, scope: str = "mine", class_id: int | None = None) -> list[dict]:
    params: dict[str, object] = {"uid": user["id"]}
    where = [_access_clause()]
    join = ""
    if scope == "mine":
        where.append("l.owner_id = :uid")
    elif scope == "favorites":
        where.append(
            "EXISTS(SELECT 1 FROM favorites f WHERE f.library_id = l.id AND f.user_id = :uid)"
        )
    elif scope == "public":
        # Файл виден всем, если опубликован сам или лежит в опубликованной папке.
        where.append(
            "(l.is_public = 1 OR EXISTS (SELECT 1 FROM library_folders lf"
            " WHERE lf.owner_id = l.owner_id AND lf.is_public = 1"
            " AND (l.folder = lf.path OR l.folder LIKE lf.path || '/%')))"
        )
    elif scope == "class":
        if not class_id:
            raise AccountError("Не указан класс")
        if not class_visible(int(class_id), user):
            raise AccountError("Класс не найден")
        join = " JOIN class_files cf ON cf.library_id = l.id "
        where.append("cf.class_id = :class_id")
        params["class_id"] = int(class_id)

    query = LIBRARY_SELECT + join + " WHERE " + " AND ".join(where) + " ORDER BY l.created_at DESC"
    with db() as connection:
        rows = connection.execute(query, params).fetchall()
    return [_library_row(row) for row in rows]


def get_library(library_id: int, user: dict) -> dict:
    with db() as connection:
        row = connection.execute(
            LIBRARY_SELECT + f" WHERE l.id = :id AND {_access_clause()}",
            {"uid": user["id"], "id": library_id},
        ).fetchone()
    if row is None:
        raise AccountError("Файл не найден в библиотеке")
    return _library_row(row)


FOLDER_SELECT = (
    "SELECT f.id, f.owner_id, f.path, f.is_public, f.created_at,"
    " u.name AS owner_name, u.surname AS owner_surname,"
    " (SELECT COUNT(*) FROM library l WHERE l.owner_id = f.owner_id"
    "   AND (l.folder = f.path OR l.folder LIKE f.path || '/%')) AS files"
    " FROM library_folders f JOIN users u ON u.id = f.owner_id"
)


def _folder_row(row: sqlite3.Row) -> dict:
    path = row["path"] or ""
    owner = " ".join(
        part for part in (row["owner_name"], row["owner_surname"]) if part
    ).strip()
    parent = path.rsplit("/", 1)[0] if "/" in path else ""
    return {
        "id": int(row["id"]),
        "owner_id": int(row["owner_id"]),
        "owner_name": owner,
        "path": path,
        "name": path.rsplit("/", 1)[-1],
        "parent": parent,
        "depth": path.count("/"),
        "is_public": bool(row["is_public"]),
        "files": int(row["files"] or 0),
        "created_at": row["created_at"],
    }


def list_folders(user: dict, scope: str = "mine") -> list[dict]:
    """Сохранённые папки: свои для библиотеки, опубликованные — для каталога."""
    where = "f.is_public = 1" if scope == "public" else "f.owner_id = :uid"
    query = FOLDER_SELECT + " WHERE " + where + " ORDER BY f.path COLLATE NOCASE"
    with db() as connection:
        rows = connection.execute(query, {"uid": user["id"]}).fetchall()
    return [_folder_row(row) for row in rows]


def set_folder_public(folder_id: int, user: dict, value: bool) -> dict:
    """Публикация папки: флаг папки и её файлов — для будущих файлов тоже."""
    with db() as connection:
        row = connection.execute(
            "SELECT id, owner_id, path FROM library_folders WHERE id = ?", (folder_id,)
        ).fetchone()
        if row is None:
            raise AccountError("Папка не найдена")
        if int(row["owner_id"]) != user["id"]:
            raise AccountError("Публиковать папку может только её владелец")
        if value:
            raise AccountError("Папка публикуется по файлам: у каждого свой паспорт данных")
        connection.execute("UPDATE library_folders SET is_public = 0 WHERE id = ?", (folder_id,))
        connection.execute(
            "UPDATE library SET is_public = 0, visibility = 'private', published_at = ''"
            " WHERE owner_id = ? AND (folder = ? OR folder LIKE ?)",
            (int(row["owner_id"]), row["path"], row["path"] + "/%"),
        )
        updated = connection.execute(FOLDER_SELECT + " WHERE f.id = ?", (folder_id,)).fetchone()
    return _folder_row(updated)


def library_owned(library_id: int, owner_id: int) -> dict | None:
    with db() as connection:
        row = connection.execute(
            "SELECT * FROM library WHERE id = ? AND owner_id = ?", (library_id, owner_id)
        ).fetchone()
    return dict(row) if row else None


def delete_library(library_id: int, user: dict) -> str:
    with db() as connection:
        row = connection.execute(
            "SELECT owner_id, stored_name FROM library WHERE id = ?", (library_id,)
        ).fetchone()
        if row is None:
            raise AccountError("Файл не найден")
        if int(row["owner_id"]) != user["id"]:
            raise AccountError("Удалить файл может только его владелец")
        connection.execute("DELETE FROM library WHERE id = ?", (library_id,))
    return row["stored_name"]


def toggle_favorite(library_id: int, user: dict) -> bool:
    get_library(library_id, user)
    with db() as connection:
        row = connection.execute(
            "SELECT 1 FROM favorites WHERE user_id = ? AND library_id = ?",
            (user["id"], library_id),
        ).fetchone()
        if row:
            connection.execute(
                "DELETE FROM favorites WHERE user_id = ? AND library_id = ?",
                (user["id"], library_id),
            )
            return False
        connection.execute(
            "INSERT INTO favorites (user_id, library_id, created_at) VALUES (?, ?, ?)",
            (user["id"], library_id, _now()),
        )
        return True


def set_public(library_id: int, user: dict, is_public: bool) -> dict:
    """Старый маршрут публикации: только снять с публикации.

    Включить публичность в один клик нельзя: нужен паспорт данных, поэтому
    включение идёт через POST /api/hub/files/{id}/publish.
    """
    with db() as connection:
        row = connection.execute(
            "SELECT owner_id FROM library WHERE id = ?", (library_id,)
        ).fetchone()
        if row is None:
            raise AccountError("Файл не найден")
        if int(row["owner_id"]) != user["id"]:
            raise AccountError("Менять доступ может только владелец")
        if is_public:
            raise AccountError("Публикация требует паспорт данных")
        connection.execute(
            "UPDATE library SET is_public = 0, visibility = 'private', published_at = '' WHERE id = ?",
            (library_id,),
        )
    return get_library(library_id, user)


# -------------------------------- пометки --------------------------------


def _annotation_row(row: sqlite3.Row) -> dict:
    return {
        "id": int(row["id"]),
        "library_id": int(row["library_id"]),
        "author_id": int(row["author_id"]),
        "author_name": row["author_name"] if "author_name" in row.keys() else "",
        "class_id": int(row["class_id"]) if row["class_id"] is not None else None,
        "col": float(row["col"]),
        "row": float(row["row"]),
        "width": float(row["width"] or 0),
        "height": float(row["height"] or 0),
        "channel": row["channel"] or "",
        "title": row["title"],
        "body": row["body"] or "",
        "status": row["status"] if "status" in row.keys() else "open",
        "priority": row["priority"] if "priority" in row.keys() else "normal",
        "updated_at": row["updated_at"] if "updated_at" in row.keys() else "",
        "created_at": row["created_at"],
    }


def list_annotations(library_id: int, user: dict) -> list[dict]:
    get_library(library_id, user)
    with db() as connection:
        rows = connection.execute(
            "SELECT a.*, u.name AS author_name FROM annotations a"
            " JOIN users u ON u.id = a.author_id"
            " WHERE a.library_id = ? ORDER BY a.created_at",
            (library_id,),
        ).fetchall()
    return [_annotation_row(row) for row in rows]


def add_annotation(
    library_id: int,
    user: dict,
    col: float,
    row: float,
    title: str,
    body: str = "",
    channel: str = "",
    class_id: int | None = None,
    width: float = 0.0,
    height: float = 0.0,
) -> dict:
    get_library(library_id, user)
    if user["role"] != "teacher":
        raise AccountError("Пометки на точках оставляет преподаватель")
    title = (title or "").strip()
    if not title:
        raise AccountError("Введите текст пометки")
    if class_id is not None and not class_visible(int(class_id), user):
        raise AccountError("Класс не найден")
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO annotations (library_id, author_id, class_id, col, row,"
            " width, height, channel, title, body, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                library_id,
                user["id"],
                int(class_id) if class_id else None,
                float(col),
                float(row),
                max(0.0, float(width or 0)),
                max(0.0, float(height or 0)),
                channel or "",
                title[:160],
                body[:2000],
                _now(),
            ),
        )
        annotation_id = int(cursor.lastrowid)
        row_data = connection.execute(
            "SELECT a.*, u.name AS author_name FROM annotations a"
            " JOIN users u ON u.id = a.author_id WHERE a.id = ?",
            (annotation_id,),
        ).fetchone()
    return _annotation_row(row_data)


def delete_annotation(annotation_id: int, user: dict) -> None:
    with db() as connection:
        row = connection.execute(
            "SELECT a.author_id, l.owner_id FROM annotations a"
            " JOIN library l ON l.id = a.library_id WHERE a.id = ?",
            (annotation_id,),
        ).fetchone()
        if row is None:
            raise AccountError("Пометка не найдена")
        if int(row["author_id"]) != user["id"] and int(row["owner_id"]) != user["id"]:
            raise AccountError("Удалить пометку может автор или владелец файла")
        connection.execute("DELETE FROM annotations WHERE id = ?", (annotation_id,))


def update_annotation(
    annotation_id: int,
    user: dict,
    title: str | None = None,
    body: str | None = None,
    status: str | None = None,
    priority: str | None = None,
    col: float | None = None,
    row: float | None = None,
    width: float | None = None,
    height: float | None = None,
    channel: str | None = None,
) -> dict:
    """Правка пометки: автор, владелец файла или администратор."""
    with db() as connection:
        existing = connection.execute(
            "SELECT a.author_id, l.owner_id FROM annotations a"
            " JOIN library l ON l.id = a.library_id WHERE a.id = ?",
            (annotation_id,),
        ).fetchone()
        if existing is None:
            raise AccountError("Пометка не найдена")
        allowed = (
            int(existing["author_id"]) == user["id"]
            or int(existing["owner_id"]) == user["id"]
            or bool(user.get("is_admin"))
        )
        if not allowed:
            raise AccountError("Изменять пометку может автор или владелец файла")
        fields: list[str] = []
        values: list[object] = []
        if title:
            fields.append("title = ?")
            values.append(title.strip()[:160])
        if body is not None:
            fields.append("body = ?")
            values.append(body[:2000])
        if status:
            fields.append("status = ?")
            values.append(status)
        if priority:
            fields.append("priority = ?")
            values.append(priority)
        if col is not None:
            fields.append("col = ?")
            values.append(float(col))
        if row is not None:
            fields.append("row = ?")
            values.append(float(row))
        if width is not None:
            fields.append("width = ?")
            values.append(max(0.0, float(width)))
        if height is not None:
            fields.append("height = ?")
            values.append(max(0.0, float(height)))
        if channel is not None:
            fields.append("channel = ?")
            values.append(channel)
        if not fields:
            raise AccountError("Нет изменений")
        fields.append("updated_at = ?")
        values.append(_now())
        values.append(annotation_id)
        connection.execute(f"UPDATE annotations SET {', '.join(fields)} WHERE id = ?", values)
        row_data = connection.execute(
            "SELECT a.*, u.name AS author_name FROM annotations a"
            " JOIN users u ON u.id = a.author_id WHERE a.id = ?",
            (annotation_id,),
        ).fetchone()
    return _annotation_row(row_data)



# ------------------------------- аудит -------------------------------


def _audit(actor_id: int | None, action: str, target_type: str = "", target_id: int | None = None, details: dict | None = None) -> None:
    try:
        with db() as connection:
            connection.execute(
                "INSERT INTO audit_log (actor_id, action, target_type, target_id, details, created_at)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (actor_id, action, target_type, int(target_id) if target_id is not None else None,
                 json.dumps(details or {}, ensure_ascii=False), _now()),
            )
    except Exception:
        pass


# ------------------------------- уведомления -------------------------------


def notify(user_id: int, kind: str, title: str, body: str = "", link: str = "") -> None:
    with db() as connection:
        connection.execute(
            "INSERT INTO notifications (user_id, kind, title, body, link, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?)",
            (user_id, kind, title[:200], (body or "")[:2000], (link or "")[:500], _now()),
        )


def list_notifications(user: dict, unread_only: bool = False, limit: int = 50) -> list[dict]:
    with db() as connection:
        query = "SELECT * FROM notifications WHERE user_id = ?"
        params: list[object] = [user["id"]]
        if unread_only:
            query += " AND read_at = ''"
        query += " ORDER BY created_at DESC LIMIT ?"
        params.append(int(limit))
        rows = connection.execute(query, params).fetchall()
    return [
        {
            "id": int(r["id"]),
            "kind": r["kind"],
            "title": r["title"],
            "body": r["body"] or "",
            "link": r["link"] or "",
            "read": bool(r["read_at"]),
            "read_at": r["read_at"] or "",
            "created_at": r["created_at"],
        }
        for r in rows
    ]


def mark_notification_read(notification_id: int, user: dict) -> None:
    with db() as connection:
        connection.execute(
            "UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?",
            (_now(), notification_id, user["id"]),
        )


def mark_all_notifications_read(user: dict) -> None:
    with db() as connection:
        connection.execute(
            "UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at = ''",
            (_now(), user["id"]),
        )


# ------------------------------- управление классом -------------------------------


def workspace_role(class_row: dict, user: dict) -> str:
    """Роль пользователя внутри одного пространства (класса/лаборатории)."""
    if user.get("is_admin"):
        return "owner"
    if class_row.get("is_owner") or class_row.get("my_staff_role") == "owner":
        return "owner"
    staff = class_row.get("my_staff_role") or ""
    if staff in ("co_teacher", "assistant"):
        return staff
    return "student"


def list_workspaces(user: dict) -> dict:
    """Единый список пространств: личное + лаборатории + учебные классы."""
    classes = list_classes(user)
    labs, courses = [], []
    for item in classes:
        role = workspace_role(item, user)
        entry = {
            "id": item["id"], "name": item["name"], "kind": item.get("kind") or "educational",
            "role": role, "status": item.get("status") or "active",
            "color": item.get("color") or "", "members": item.get("members") or 0,
        }
        (labs if entry["kind"] == "research" else courses).append(entry)
    return {
        "personal": {"id": 0, "name": user.get("name") or "", "kind": "personal", "role": "owner"},
        "labs": labs,
        "courses": courses,
    }


def is_class_manager(class_id: int, user: dict) -> bool:
    if user.get("is_admin"):
        return True
    with db() as connection:
        row = connection.execute(
            "SELECT owner_id FROM classes WHERE id = ?", (class_id,)
        ).fetchone()
        if row is None:
            return False
        if int(row["owner_id"]) == user["id"]:
            return True
        staff = connection.execute(
            "SELECT role FROM class_staff WHERE class_id = ? AND user_id = ?",
            (class_id, user["id"]),
        ).fetchone()
        return staff is not None and staff["role"] in ("owner", "co_teacher", "assistant")


def update_class(class_id: int, user: dict, **fields) -> dict:
    if not is_class_manager(class_id, user):
        raise AccountError("Изменять класс может только преподаватель")
    allowed = {
        "name", "subject", "description", "semester", "group_name", "status", "color",
        "starts_at", "ends_at", "allow_student_files", "default_deadline_days",
    }
    updates: list[str] = []
    values: list[object] = []
    for key, value in fields.items():
        if key not in allowed:
            continue
        if key == "name":
            value = (value or "").strip()
            if len(value) < 2:
                raise AccountError("Название класса слишком короткое")
        if key == "allow_student_files":
            value = 1 if value else 0
        if key in ("subject", "description", "semester", "group_name", "color", "starts_at", "ends_at"):
            value = (value or "").strip()
        updates.append(f"{key} = ?")
        values.append(value)
    if not updates:
        raise AccountError("Нет изменений")
    values.append(class_id)
    with db() as connection:
        connection.execute(f"UPDATE classes SET {', '.join(updates)} WHERE id = ?", values)
    _audit(user["id"], "class.update", "class", class_id, {k: v for k, v in fields.items() if k in allowed})
    return class_summary(class_id, user)


def archive_class(class_id: int, user: dict, archive: bool = True) -> dict:
    if not is_class_manager(class_id, user):
        raise AccountError("Архивировать класс может только преподаватель")
    with db() as connection:
        connection.execute(
            "UPDATE classes SET status = ?, archived_at = ? WHERE id = ?",
            ("archived" if archive else "active", _now() if archive else "", class_id),
        )
    _audit(user["id"], "class.archive" if archive else "class.unarchive", "class", class_id, {})
    return class_summary(class_id, user)


def regenerate_code(class_id: int, user: dict) -> dict:
    if not is_class_manager(class_id, user):
        raise AccountError("Изменять код может только преподаватель")
    with db() as connection:
        code = _class_code(connection)
        connection.execute("UPDATE classes SET code = ? WHERE id = ?", (code, class_id))
    _audit(user["id"], "class.regenerate_code", "class", class_id, {"code": code})
    return class_summary(class_id, user)


def set_invite_expiry(class_id: int, user: dict, expires_at: str = "") -> dict:
    if not is_class_manager(class_id, user):
        raise AccountError("Изменять срок приглашения может только преподаватель")
    with db() as connection:
        connection.execute("UPDATE classes SET invite_expires_at = ? WHERE id = ?", ((expires_at or "").strip(), class_id))
    return class_summary(class_id, user)


def add_staff(class_id: int, user: dict, member_id: int, role: str = "co_teacher") -> None:
    if not is_class_manager(class_id, user):
        raise AccountError("Добавлять преподавателей может только владелец")
    if role not in ("co_teacher", "assistant", "observer"):
        raise AccountError("Неизвестная роль")
    with db() as connection:
        # только владелец/админ может добавлять staff
        owner_row = connection.execute("SELECT owner_id FROM classes WHERE id = ?", (class_id,)).fetchone()
        if owner_row is None or (int(owner_row["owner_id"]) != user["id"] and not user.get("is_admin")):
            raise AccountError("Добавлять преподавателей может только владелец")
        member = connection.execute(
            "SELECT 1 FROM users WHERE id = ?", (member_id,)
        ).fetchone()
        if member is None:
            raise AccountError("Пользователь не найден")
        connection.execute(
            "INSERT OR REPLACE INTO class_staff (class_id, user_id, role, added_at) VALUES (?, ?, ?, ?)",
            (class_id, member_id, role, _now()),
        )
        # добавляем в memberships если ещё не там
        connection.execute(
            "INSERT OR IGNORE INTO memberships (class_id, user_id, joined_at, status, role_in_class)"
            " VALUES (?, ?, ?, 'active', 'student')",
            (class_id, member_id, _now()),
        )
    _audit(user["id"], "class.add_staff", "class", class_id, {"member_id": member_id, "role": role})


def remove_staff(class_id: int, user: dict, member_id: int) -> None:
    if not is_class_manager(class_id, user):
        raise AccountError("Удалять преподавателей может только владелец")
    with db() as connection:
        owner_row = connection.execute("SELECT owner_id FROM classes WHERE id = ?", (class_id,)).fetchone()
        if owner_row is None or (int(owner_row["owner_id"]) != user["id"] and not user.get("is_admin")):
            raise AccountError("Удалять преподавателей может только владелец")
        connection.execute(
            "DELETE FROM class_staff WHERE class_id = ? AND user_id = ?", (class_id, member_id)
        )
    _audit(user["id"], "class.remove_staff", "class", class_id, {"member_id": member_id})


def create_group(class_id: int, user: dict, name: str) -> dict:
    if not is_class_manager(class_id, user):
        raise AccountError("Создавать группы может только преподаватель")
    name = (name or "").strip()
    if len(name) < 2:
        raise AccountError("Название группы слишком короткое")
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO groups (class_id, name, created_at) VALUES (?, ?, ?)",
            (class_id, name, _now()),
        )
        group_id = int(cursor.lastrowid)
    _audit(user["id"], "group.create", "group", group_id, {"class_id": class_id, "name": name})
    return {"id": group_id, "name": name}


def delete_group(class_id: int, group_id: int, user: dict) -> None:
    if not is_class_manager(class_id, user):
        raise AccountError("Удалять группы может только преподаватель")
    with db() as connection:
        connection.execute("DELETE FROM groups WHERE id = ? AND class_id = ?", (group_id, class_id))
        connection.execute("UPDATE memberships SET group_id = NULL WHERE group_id = ?", (group_id,))
    _audit(user["id"], "group.delete", "group", group_id, {"class_id": class_id})


def add_group_member(group_id: int, user_id: int, actor: dict) -> None:
    with db() as connection:
        g = connection.execute("SELECT class_id FROM groups WHERE id = ?", (group_id,)).fetchone()
        if g is None:
            raise AccountError("Группа не найдена")
        class_id = int(g["class_id"])
        if not is_class_manager(class_id, actor):
            raise AccountError("Добавлять в группу может только преподаватель")
        member = connection.execute(
            "SELECT 1 FROM memberships WHERE class_id = ? AND user_id = ?",
            (class_id, user_id),
        ).fetchone()
        if member is None:
            raise AccountError("Участник не найден в классе")
        connection.execute("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)", (group_id, user_id))
        connection.execute("UPDATE memberships SET group_id = ? WHERE class_id = ? AND user_id = ?", (group_id, class_id, user_id))
    _audit(actor["id"], "group.add_member", "group", group_id, {"user_id": user_id})


def remove_group_member(group_id: int, user_id: int, actor: dict) -> None:
    with db() as connection:
        g = connection.execute("SELECT class_id FROM groups WHERE id = ?", (group_id,)).fetchone()
        if g is None:
            raise AccountError("Группа не найдена")
        class_id = int(g["class_id"])
        if not is_class_manager(class_id, actor):
            raise AccountError("Удалять из группы может только преподаватель")
        connection.execute("DELETE FROM group_members WHERE group_id = ? AND user_id = ?", (group_id, user_id))
        connection.execute("UPDATE memberships SET group_id = NULL WHERE class_id = ? AND user_id = ? AND group_id = ?", (class_id, user_id, group_id))
    _audit(actor["id"], "group.remove_member", "group", group_id, {"user_id": user_id})


def _join_rate_limited(user_id: int | None, ip: str) -> bool:
    """Лимит подбора кода: не более N попыток за окно на IP и на аккаунт."""
    since = (datetime.now(timezone.utc) - timedelta(minutes=JOIN_ATTEMPT_WINDOW_MINUTES)).isoformat(timespec="seconds")
    with db() as connection:
        connection.execute("DELETE FROM join_attempts WHERE created_at < ?", (since,))
        checks = []
        if (ip or "").strip():
            checks.append(("ip = ?", ((ip or "")[:64],)))
        if user_id:
            checks.append(("user_id = ?", (int(user_id),)))
        for clause, params in checks:
            count = connection.execute(
                f"SELECT COUNT(*) AS n FROM join_attempts WHERE {clause} AND created_at >= ?",
                (*params, since),
            ).fetchone()["n"]
            if int(count) >= JOIN_ATTEMPT_LIMIT:
                return True
    return False


def _record_join_attempt(user_id: int | None, ip: str) -> None:
    with db() as connection:
        connection.execute(
            "INSERT INTO join_attempts (user_id, ip, created_at) VALUES (?, ?, ?)",
            (int(user_id) if user_id else None, (ip or "")[:64], _now()),
        )


def join_class(user: dict, code: str, ip: str = "") -> dict:
    code = (code or "").strip().upper()
    if not code:
        raise AccountError("Введите код класса")
    if _join_rate_limited(user["id"], ip):
        _audit(user["id"], "class.join_rate_limited", "user", user["id"], {"ip": (ip or "")[:64]})
        raise AccountError("Слишком много попыток входа по коду. Подождите 15 минут.")
    with db() as connection:
        row = connection.execute("SELECT * FROM classes WHERE code = ?", (code,)).fetchone()
        if row is None:
            _record_join_attempt(user["id"], ip)
            raise AccountError("Класс с таким кодом не найден")
        class_id = int(row["id"])
        # срок приглашения
        invite_expires = row["invite_expires_at"] if "invite_expires_at" in row.keys() else ""
        if invite_expires:
            try:
                if datetime.fromisoformat(invite_expires) < datetime.now(timezone.utc):
                    raise AccountError("Срок действия кода приглашения истёк")
            except ValueError:
                pass
        if (row["status"] if "status" in row.keys() else "active") == "archived":
            raise AccountError("Класс архивирован")
        connection.execute(
            "INSERT OR IGNORE INTO memberships (class_id, user_id, joined_at, status, role_in_class)"
            " VALUES (?, ?, ?, 'active', 'student')",
            (class_id, user["id"], _now()),
        )
    _audit(user["id"], "class.join", "class", class_id, {"code": code})
    # уведомление владельцу
    try:
        with db() as connection:
            owner = connection.execute("SELECT owner_id FROM classes WHERE id = ?", (class_id,)).fetchone()
        if owner:
            notify(int(owner["owner_id"]), "class_join", f"Новый участник в классе", f"{user['name']} присоединился по коду {code}", f"class:{class_id}")
    except Exception:
        pass
    return class_detail(class_id, user)


def delete_class(class_id: int, user: dict) -> None:
    with db() as connection:
        row = connection.execute("SELECT owner_id FROM classes WHERE id = ?", (class_id,)).fetchone()
        if row is None:
            raise AccountError("Класс не найден")
        if int(row["owner_id"]) != user["id"] and not user.get("is_admin"):
            raise AccountError("Удалить класс может только его создатель")
        connection.execute("DELETE FROM classes WHERE id = ?", (class_id,))
    _audit(user["id"], "class.delete", "class", class_id, {})


def add_class_file(class_id: int, library_id: int, user: dict) -> None:
    if not is_class_manager(class_id, user):
        raise AccountError("Добавлять файлы в класс может только преподаватель")
    with db() as connection:
        owned = connection.execute(
            "SELECT owner_id, is_public FROM library WHERE id = ?", (library_id,)
        ).fetchone()
        if owned is None:
            raise AccountError("Файл библиотеки не найден")
        if (
            int(owned["owner_id"]) != user["id"]
            and not owned["is_public"]
            and not user.get("is_admin")
        ):
            raise AccountError("Добавить в класс можно только свой файл")
        connection.execute(
            "INSERT OR IGNORE INTO class_files (class_id, library_id, added_at) VALUES (?, ?, ?)",
            (class_id, library_id, _now()),
        )
    _audit(user["id"], "class.add_file", "class", class_id, {"library_id": library_id})


def remove_class_file(class_id: int, library_id: int, user: dict) -> None:
    if not is_class_manager(class_id, user):
        raise AccountError("Убирать файлы из класса может только преподаватель")
    with db() as connection:
        connection.execute("DELETE FROM class_files WHERE class_id = ? AND library_id = ?", (class_id, library_id))
    _audit(user["id"], "class.remove_file", "class", class_id, {"library_id": library_id})


def remove_member(class_id: int, member_id: int, user: dict) -> None:
    if not is_class_manager(class_id, user):
        raise AccountError("Удалять участников может только преподаватель")
    if member_id == user["id"]:
        raise AccountError("Нельзя удалить себя из класса")
    with db() as connection:
        connection.execute("DELETE FROM memberships WHERE class_id = ? AND user_id = ?", (class_id, member_id))
        connection.execute("DELETE FROM class_staff WHERE class_id = ? AND user_id = ?", (class_id, member_id))
        connection.execute("DELETE FROM group_members WHERE user_id = ? AND group_id IN (SELECT id FROM groups WHERE class_id = ?)", (member_id, class_id))
    _audit(user["id"], "class.remove_member", "class", class_id, {"member_id": member_id})


# ------------------------------- задания -------------------------------


def _assignment_row(row) -> dict:
    def g(key, default=None):
        try:
            return row[key]
        except (KeyError, IndexError):
            return default
    try:
        rubric = json.loads(g("rubric", "[]") or "[]")
    except (TypeError, ValueError):
        rubric = []
    try:
        target_user_ids = json.loads(g("target_user_ids", "[]") or "[]")
    except (TypeError, ValueError):
        target_user_ids = []
    return {
        "id": int(row["id"]),
        "class_id": int(row["class_id"]),
        "title": row["title"],
        "description": g("description", "") or "",
        "instructions": g("instructions", "") or "",
        "kind": g("kind", "report") or "report",
        "deadline": g("deadline", "") or "",
        "max_points": int(g("max_points", 100) or 100),
        "rubric": rubric,
        "status": g("status", "draft") or "draft",
        "target": g("target", "all") or "all",
        "target_group_id": g("target_group_id"),
        "target_user_ids": target_user_ids,
        "created_by": int(row["created_by"]),
        "created_at": row["created_at"],
        "updated_at": g("updated_at", "") or "",
        "published_at": g("published_at", "") or "",
        "closed_at": g("closed_at", "") or "",
    }


def create_assignment(class_id: int, user: dict, **fields) -> dict:
    if not is_class_manager(class_id, user):
        raise AccountError("Создавать задания может только преподаватель")
    title = (fields.get("title") or "").strip()
    if len(title) < 2:
        raise AccountError("Название задания слишком короткое")
    if fields.get("target_group_id"):
        with db() as connection:
            group = connection.execute(
                "SELECT 1 FROM groups WHERE id = ? AND class_id = ?",
                (int(fields["target_group_id"]), class_id),
            ).fetchone()
        if group is None:
            raise AccountError("Группа не найдена")
    now = _now()
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO assignments (class_id, title, description, instructions, kind, deadline,"
            " max_points, rubric, status, target, target_group_id, target_user_ids, created_by,"
            " created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?)",
            (
                class_id,
                title,
                (fields.get("description") or "").strip()[:4000],
                (fields.get("instructions") or "").strip()[:8000],
                fields.get("kind") or "report",
                (fields.get("deadline") or "").strip()[:40],
                int(fields.get("max_points") or 100),
                json.dumps(fields.get("rubric") or [], ensure_ascii=False),
                fields.get("target") or "all",
                fields.get("target_group_id"),
                json.dumps(fields.get("target_user_ids") or [], ensure_ascii=False),
                user["id"],
                now,
                now,
            ),
        )
        assignment_id = int(cursor.lastrowid)
        # материалы: только свои или уже публичные файлы
        for lid in fields.get("materials") or []:
            try:
                lib = connection.execute(
                    "SELECT owner_id, is_public FROM library WHERE id = ?", (int(lid),)
                ).fetchone()
                if lib is None:
                    continue
                if (
                    int(lib["owner_id"]) != user["id"]
                    and not lib["is_public"]
                    and not user.get("is_admin")
                ):
                    continue
                connection.execute(
                    "INSERT OR IGNORE INTO assignment_materials (assignment_id, library_id, added_at) VALUES (?, ?, ?)",
                    (assignment_id, int(lid), now),
                )
            except Exception:
                pass
    _audit(user["id"], "assignment.create", "assignment", assignment_id, {"class_id": class_id, "title": title})
    return get_assignment(assignment_id, user)


def get_assignment(assignment_id: int, user: dict) -> dict:
    with db() as connection:
        row = connection.execute("SELECT * FROM assignments WHERE id = ?", (assignment_id,)).fetchone()
        if row is None:
            raise AccountError("Задание не найдено")
        a = _assignment_row(row)
        class_id = a["class_id"]
        if not class_visible(class_id, user) and not is_class_manager(class_id, user):
            raise AccountError("Задание не найдено")
        manager = is_class_manager(class_id, user)
        # Черновик виден только преподавателям: раньше он открывался по прямому id.
        if not manager and a["status"] == "draft":
            raise AccountError("Задание не найдено")
        mats = connection.execute(
            "SELECT l.*, u.name AS owner_name, EXISTS(SELECT 1 FROM favorites f WHERE f.library_id=l.id AND f.user_id=?) AS favorite"
            " FROM assignment_materials am JOIN library l ON l.id=am.library_id JOIN users u ON u.id=l.owner_id WHERE am.assignment_id=?",
            (user["id"], assignment_id),
        ).fetchall()
        a["materials"] = [_library_row(r) for r in mats]
        # сдачи
        subs = connection.execute(
            "SELECT s.*, u.name AS student_name FROM submissions s JOIN users u ON u.id=s.student_id"
            " WHERE s.assignment_id = ? ORDER BY s.version DESC, s.created_at DESC",
            (assignment_id,),
        ).fetchall()
        a["submissions"] = [_submission_row(s) for s in subs]
        # Студент видит только свою сдачу, а не работы всего класса.
        if not manager:
            a["submissions"] = [s for s in a["submissions"] if s["student_id"] == user["id"]]
        # комментарии по сдачам не тянем здесь
    return a


def _submission_row(row) -> dict:
    def g(key, default=None):
        try:
            return row[key]
        except (KeyError, IndexError):
            return default
    try:
        content = json.loads(g("content", "{}") or "{}")
    except (TypeError, ValueError):
        content = {}
    return {
        "id": int(row["id"]),
        "assignment_id": int(row["assignment_id"]),
        "student_id": int(row["student_id"]),
        "student_name": g("student_name", "") or "",
        "version": int(row["version"]),
        "status": g("status", "draft") or "draft",
        "submitted_at": g("submitted_at", "") or "",
        "grade": g("grade"),
        "feedback": g("feedback", "") or "",
        "reviewer_id": g("reviewer_id"),
        "reviewed_at": g("reviewed_at", "") or "",
        "content": content,
        "file_library_id": g("file_library_id"),
        "created_at": row["created_at"],
        "updated_at": g("updated_at", "") or "",
    }


def list_assignments(class_id: int, user: dict) -> list[dict]:
    if not class_visible(class_id, user) and not is_class_manager(class_id, user):
        raise AccountError("Класс не найден")
    with db() as connection:
        rows = connection.execute(
            "SELECT * FROM assignments WHERE class_id = ? ORDER BY created_at DESC", (class_id,)
        ).fetchall()
    result = []
    for r in rows:
        a = _assignment_row(r)
        # студенты видят только published/closed
        if not is_class_manager(class_id, user) and a["status"] == "draft":
            continue
        result.append(a)
    return result


def my_assignments(user: dict) -> list[dict]:
    """Задания, адресованные пользователю и ещё не сданные.

    Для кнопки «Задание» в шапке: draft-задания не видны, закрытые без сдачи
    остаются как просроченные, преподаватели и ассистенты класса в список не
    попадают — им кнопка не нужна.
    """
    with db() as connection:
        rows = connection.execute(
            "SELECT a.*, c.name AS class_name, m.group_id AS my_group_id"
            " FROM assignments a"
            " JOIN memberships m ON m.class_id = a.class_id AND m.user_id = ?"
            " JOIN classes c ON c.id = a.class_id"
            " WHERE a.status IN ('published', 'closed')"
            " ORDER BY a.created_at DESC",
            (user["id"],),
        ).fetchall()
        submissions = connection.execute(
            "SELECT assignment_id, status, grade FROM submissions"
            " WHERE student_id = ? ORDER BY version DESC",
            (user["id"],),
        ).fetchall()

    latest: dict[int, sqlite3.Row] = {}
    for row in submissions:
        latest.setdefault(int(row["assignment_id"]), row)

    now = _now()[:10]
    tasks: list[dict] = []
    for row in rows:
        class_id = int(row["class_id"])
        if is_class_manager(class_id, user):
            continue
        target = row["target"] or "all"
        if target == "group":
            my_group = row["my_group_id"]
            if my_group is None or int(row["target_group_id"] or 0) != int(my_group):
                continue
        elif target in ("users", "selected"):
            try:
                ids = json.loads(row["target_user_ids"] or "[]")
            except (TypeError, ValueError):
                ids = []
            if int(user["id"]) not in [int(i) for i in ids if str(i).isdigit()]:
                continue
        submission = latest.get(int(row["id"]))
        status = (submission["status"] if submission else "") or ""
        if status in ("submitted", "graded"):
            continue
        deadline = (row["deadline"] or "")[:10]
        tasks.append(
            {
                "id": int(row["id"]),
                "class_id": class_id,
                "class_name": row["class_name"],
                "title": row["title"],
                "deadline": row["deadline"] or "",
                "overdue": bool(deadline) and deadline < now,
                "status": status or "new",
                "grade": submission["grade"] if submission else None,
            }
        )
    return tasks


def update_assignment(assignment_id: int, user: dict, **fields) -> dict:
    a = get_assignment(assignment_id, user)
    class_id = a["class_id"]
    if not is_class_manager(class_id, user):
        raise AccountError("Изменять задание может только преподаватель")
    allowed = {"title", "description", "instructions", "kind", "deadline", "max_points", "rubric", "status", "target", "target_group_id", "target_user_ids"}
    updates: list[str] = []
    values: list[object] = []
    for key, value in fields.items():
        if key not in allowed:
            continue
        if key == "title":
            value = (value or "").strip()
            if len(value) < 2:
                raise AccountError("Название задания слишком короткое")
        if key in ("description", "instructions"):
            value = (value or "").strip()
        if key == "rubric":
            value = json.dumps(value or [], ensure_ascii=False)
        if key == "target_user_ids":
            value = json.dumps(value or [], ensure_ascii=False)
        if key == "target_group_id" and value:
            with db() as connection:
                group = connection.execute(
                    "SELECT 1 FROM groups WHERE id = ? AND class_id = ?",
                    (int(value), class_id),
                ).fetchone()
            if group is None:
                raise AccountError("Группа не найдена")
        if key == "status":
            if value not in ("draft", "published", "closed"):
                raise AccountError("Неизвестный статус задания")
            if value == "published":
                updates.append("published_at = ?")
                values.append(_now())
            if value == "closed":
                updates.append("closed_at = ?")
                values.append(_now())
        updates.append(f"{key} = ?")
        values.append(value)
    if not updates:
        raise AccountError("Нет изменений")
    updates.append("updated_at = ?")
    values.append(_now())
    values.append(assignment_id)
    with db() as connection:
        connection.execute(f"UPDATE assignments SET {', '.join(updates)} WHERE id = ?", values)
        # материалы: замена если передано
        if "materials" in fields:
            connection.execute("DELETE FROM assignment_materials WHERE assignment_id = ?", (assignment_id,))
            for lid in fields.get("materials") or []:
                try:
                    lib = connection.execute(
                        "SELECT owner_id, is_public FROM library WHERE id = ?", (int(lid),)
                    ).fetchone()
                    if lib is None:
                        continue
                    if (
                        int(lib["owner_id"]) != user["id"]
                        and not lib["is_public"]
                        and not user.get("is_admin")
                    ):
                        continue
                    connection.execute(
                        "INSERT OR IGNORE INTO assignment_materials (assignment_id, library_id, added_at) VALUES (?, ?, ?)",
                        (assignment_id, int(lid), _now()),
                    )
                except Exception:
                    pass
    _audit(user["id"], "assignment.update", "assignment", assignment_id, {k: v for k, v in fields.items() if k in allowed})
    # уведомление студентам при публикации
    if fields.get("status") == "published":
        try:
            with db() as connection:
                members = connection.execute(
                    "SELECT user_id FROM memberships WHERE class_id = ? AND status='active'", (class_id,)
                ).fetchall()
            for m in members:
                notify(int(m["user_id"]), "assignment", "Новое задание", a["title"], f"assignment:{assignment_id}")
        except Exception:
            pass
    return get_assignment(assignment_id, user)


def delete_assignment(assignment_id: int, user: dict) -> None:
    a = get_assignment(assignment_id, user)
    if not is_class_manager(a["class_id"], user):
        raise AccountError("Удалять задание может только преподаватель")
    with db() as connection:
        connection.execute("DELETE FROM assignments WHERE id = ?", (assignment_id,))
    _audit(user["id"], "assignment.delete", "assignment", assignment_id, {})


def submit_assignment(assignment_id: int, user: dict, content: dict | None = None, file_library_id: int | None = None, as_draft: bool = False) -> dict:
    a = get_assignment(assignment_id, user)
    class_id = a["class_id"]
    if not class_visible(class_id, user):
        raise AccountError("Задание не найдено")
    if a["status"] not in ("published", "closed"):
        raise AccountError("Задание ещё не опубликовано")
    if file_library_id is not None:
        try:
            get_library(int(file_library_id), user)
        except AccountError as exc:
            raise AccountError("Файл для сдачи не найден") from exc
    now = _now()
    status = "draft" if as_draft else "submitted"
    submitted_at = "" if as_draft else now
    with db() as connection:
        # версия
        last = connection.execute(
            "SELECT MAX(version) AS v FROM submissions WHERE assignment_id = ? AND student_id = ?",
            (assignment_id, user["id"]),
        ).fetchone()
        version = int((last["v"] if last and last["v"] is not None else 0)) + 1
        # если уже есть сданная — новая версия
        cursor = connection.execute(
            "INSERT INTO submissions (assignment_id, student_id, version, status, submitted_at, content,"
            " file_library_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (assignment_id, user["id"], version, status, submitted_at,
             json.dumps(content or {}, ensure_ascii=False), file_library_id, now, now),
        )
        sub_id = int(cursor.lastrowid)
        # уведомление преподавателям
    try:
        with db() as connection:
            managers = connection.execute(
                "SELECT user_id FROM class_staff WHERE class_id = ?", (class_id,)
            ).fetchall()
            owner = connection.execute("SELECT owner_id FROM classes WHERE id = ?", (class_id,)).fetchone()
        recipients = {int(m["user_id"]) for m in managers}
        if owner:
            recipients.add(int(owner["owner_id"]))
        for rid in recipients:
            notify(rid, "submission", "Новая сдача", f"{user['name']}: {a['title']}", f"submission:{sub_id}")
    except Exception:
        pass
    _audit(user["id"], "submission.create", "submission", sub_id, {"assignment_id": assignment_id, "status": status})
    return get_submission(sub_id, user)


def get_submission(submission_id: int, user: dict) -> dict:
    with db() as connection:
        row = connection.execute(
            "SELECT s.*, u.name AS student_name FROM submissions s JOIN users u ON u.id=s.student_id WHERE s.id = ?",
            (submission_id,),
        ).fetchone()
        if row is None:
            raise AccountError("Сдача не найдена")
        sub = _submission_row(row)
        a = None
        try:
            a = get_assignment(sub["assignment_id"], user)
        except Exception:
            pass
        class_id = a["class_id"] if a else None
        # доступ: студент-владелец или менеджер класса
        if sub["student_id"] != user["id"] and not (class_id and is_class_manager(class_id, user)):
            raise AccountError("Сдача не найдена")
        comments = connection.execute(
            "SELECT c.*, u.name AS author_name FROM submission_comments c JOIN users u ON u.id=c.author_id"
            " WHERE c.submission_id = ? ORDER BY c.created_at", (submission_id,),
        ).fetchall()
        sub["comments"] = [
            {"id": int(c["id"]), "author_id": int(c["author_id"]), "author_name": c["author_name"],
             "body": c["body"], "created_at": c["created_at"]}
            for c in comments
        ]
    return sub


def grade_submission(submission_id: int, user: dict, grade: float | None, feedback: str = "", status: str = "graded") -> dict:
    sub = get_submission(submission_id, user)
    a = get_assignment(sub["assignment_id"], user)
    if not is_class_manager(a["class_id"], user):
        raise AccountError("Оценивать может только преподаватель")
    if status not in ("graded", "returned"):
        raise AccountError("Неизвестный статус оценки")
    with db() as connection:
        connection.execute(
            "UPDATE submissions SET grade = ?, feedback = ?, status = ?, reviewer_id = ?, reviewed_at = ?, updated_at = ?"
            " WHERE id = ?",
            (grade, (feedback or "").strip()[:4000], status, user["id"], _now(), _now(), submission_id),
        )
    _audit(user["id"], "submission.grade", "submission", submission_id, {"grade": grade, "status": status})
    # уведомление студенту
    try:
        notify(sub["student_id"], "grade", "Оценка по заданию", f"{a['title']}: {grade}", f"submission:{submission_id}")
    except Exception:
        pass
    return get_submission(submission_id, user)


def add_submission_comment(submission_id: int, user: dict, body: str) -> dict:
    sub = get_submission(submission_id, user)
    a = get_assignment(sub["assignment_id"], user)
    if sub["student_id"] != user["id"] and not is_class_manager(a["class_id"], user):
        raise AccountError("Нет доступа")
    body = (body or "").strip()
    if not body:
        raise AccountError("Введите текст комментария")
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO submission_comments (submission_id, author_id, body, created_at) VALUES (?, ?, ?, ?)",
            (submission_id, user["id"], body[:4000], _now()),
        )
        cid = int(cursor.lastrowid)
    # уведомление другой стороне
    try:
        if sub["student_id"] != user["id"]:
            notify(sub["student_id"], "comment", "Новый комментарий", body[:200], f"submission:{submission_id}")
        else:
            # уведомить менеджеров
            with db() as connection:
                managers = connection.execute(
                    "SELECT user_id FROM class_staff WHERE class_id = ?", (a["class_id"],)
                ).fetchall()
                owner = connection.execute("SELECT owner_id FROM classes WHERE id = ?", (a["class_id"],)).fetchone()
            recipients = {int(m["user_id"]) for m in managers}
            if owner:
                recipients.add(int(owner["owner_id"]))
            for rid in recipients:
                notify(rid, "comment", "Новый комментарий", body[:200], f"submission:{submission_id}")
    except Exception:
        pass
    _audit(user["id"], "submission.comment", "submission", submission_id, {})
    return {"id": cid}


# ------------------------------- объявления -------------------------------


def create_announcement(class_id: int, user: dict, title: str, body: str = "", pinned: bool = False, target: str = "all") -> dict:
    if not is_class_manager(class_id, user):
        raise AccountError("Публиковать объявления может только преподаватель")
    title = (title or "").strip()
    if len(title) < 2:
        raise AccountError("Заголовок слишком короткий")
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO announcements (class_id, author_id, title, body, pinned, target, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?)",
            (class_id, user["id"], title, (body or "").strip()[:8000], 1 if pinned else 0, target or "all", _now()),
        )
        ann_id = int(cursor.lastrowid)
        members = connection.execute(
            "SELECT user_id FROM memberships WHERE class_id = ? AND status='active'", (class_id,)
        ).fetchall()
    target = target or "all"
    for m in members:
        if int(m["user_id"]) == user["id"]:
            continue
        if target != "all":
            recipient_manager = is_class_manager(class_id, {"id": int(m["user_id"])})
            if target == "students" and recipient_manager:
                continue
            if target == "staff" and not recipient_manager:
                continue
        notify(int(m["user_id"]), "announcement", title, (body or "")[:200], f"announcement:{ann_id}")
    _audit(user["id"], "announcement.create", "announcement", ann_id, {"class_id": class_id})
    return get_announcement(ann_id, user)


def get_announcement(announcement_id: int, user: dict) -> dict:
    with db() as connection:
        row = connection.execute(
            "SELECT a.*, u.name AS author_name FROM announcements a JOIN users u ON u.id=a.author_id WHERE a.id = ?",
            (announcement_id,),
        ).fetchone()
        if row is None:
            raise AccountError("Объявление не найдено")
        return _announcement_row(row)


def _announcement_row(row) -> dict:
    return {
        "id": int(row["id"]),
        "class_id": int(row["class_id"]),
        "author_id": int(row["author_id"]),
        "author_name": row["author_name"] if "author_name" in row.keys() else "",
        "title": row["title"],
        "body": row["body"] or "",
        "pinned": bool(row["pinned"]),
        "target": row["target"] or "all",
        "created_at": row["created_at"],
    }


def list_announcements(class_id: int, user: dict) -> list[dict]:
    if not class_visible(class_id, user) and not is_class_manager(class_id, user):
        raise AccountError("Класс не найден")
    with db() as connection:
        rows = connection.execute(
            "SELECT a.*, u.name AS author_name FROM announcements a JOIN users u ON u.id=a.author_id"
            " WHERE a.class_id = ? ORDER BY a.pinned DESC, a.created_at DESC", (class_id,)
        ).fetchall()
    # Объявления «только преподавателям» не должны попадать студентам.
    manager = is_class_manager(class_id, user)
    return [
        _announcement_row(r)
        for r in rows
        if manager or (r["target"] or "all") != "staff"
    ]


def delete_announcement(announcement_id: int, user: dict) -> None:
    with db() as connection:
        row = connection.execute("SELECT class_id, author_id FROM announcements WHERE id = ?", (announcement_id,)).fetchone()
        if row is None:
            raise AccountError("Объявление не найдено")
        class_id = int(row["class_id"])
        if not is_class_manager(class_id, user) and int(row["author_id"]) != user["id"]:
            raise AccountError("Удалять объявление может только автор или преподаватель")
        connection.execute("DELETE FROM announcements WHERE id = ?", (announcement_id,))
    _audit(user["id"], "announcement.delete", "announcement", announcement_id, {})


def mark_announcement_read(announcement_id: int, user: dict) -> None:
    with db() as connection:
        connection.execute(
            "INSERT OR IGNORE INTO announcement_reads (announcement_id, user_id, read_at) VALUES (?, ?, ?)",
            (announcement_id, user["id"], _now()),
        )


# ------------------------------- прогресс -------------------------------


def student_progress(user: dict, class_id: int | None = None) -> list[dict]:
    """Прогресс студента по заданиям класса/всех классов."""
    classes = [class_id] if class_id else [c["id"] for c in list_classes(user)]
    result = []
    for cid in classes:
        try:
            assignments = list_assignments(cid, user)
            assignments = [get_assignment(a["id"], user) for a in assignments]
        except Exception:
            continue
        for a in assignments:
            subs = [s for s in a.get("submissions", []) if s["student_id"] == user["id"]]
            latest = subs[0] if subs else None
            status = "not_started"
            if latest:
                status = latest["status"]
                if latest["status"] == "graded":
                    status = "graded"
                elif latest["status"] == "returned":
                    status = "needs_revision"
            # просрочка
            overdue = False
            if a.get("deadline") and status in ("not_started", "draft"):
                try:
                    if datetime.fromisoformat(a["deadline"]) < datetime.now(timezone.utc):
                        overdue = True
                except ValueError:
                    pass
            result.append({
                "class_id": cid,
                "assignment_id": a["id"],
                "title": a["title"],
                "status": status,
                "grade": latest["grade"] if latest else None,
                "deadline": a.get("deadline", ""),
                "overdue": overdue,
                "submitted_at": latest["submitted_at"] if latest else "",
            })
    return result


def class_progress(class_id: int, user: dict) -> dict:
    """Сводка прогресса класса для преподавателя."""
    if not is_class_manager(class_id, user):
        raise AccountError("Доступ запрещён")
    assignments = [get_assignment(a["id"], user) for a in list_assignments(class_id, user)]
    detail = class_detail(class_id, user)
    staff_ids = {int(s["user_id"]) for s in detail.get("staff", [])}
    # В сводке успеваемости — только студенты, без преподавателей и ассистентов.
    members = [
        m
        for m in detail.get("members_detail", [])
        if m["role_in_class"] == "student"
        and m["id"] not in staff_ids
        and m["role"] not in ("teacher", "admin")
    ]
    matrix = []
    for m in members:
        row = {"student_id": m["id"], "student_name": m["name"], "tasks": {}}
        for a in assignments:
            subs = [s for s in a.get("submissions", []) if s["student_id"] == m["id"]]
            latest = subs[0] if subs else None
            row["tasks"][a["id"]] = {
                "status": latest["status"] if latest else "not_started",
                "grade": latest["grade"] if latest else None,
            }
        matrix.append(row)
    return {
        "class_id": class_id,
        "assignments": [{"id": a["id"], "title": a["title"], "deadline": a.get("deadline", "")} for a in assignments],
        "students": matrix,
    }


# ------------------------------- экспорт -------------------------------


def export_class_csv(class_id: int, user: dict) -> str:
    if not is_class_manager(class_id, user):
        raise AccountError("Доступ запрещён")
    progress = class_progress(class_id, user)
    lines = []
    header = ["student"] + [a["title"] for a in progress["assignments"]]
    # BOM помогает Excel открыть русский CSV без кракозябр.
    lines.append(",".join(_csv_escape(h) for h in header))
    for s in progress["students"]:
        row = [s["student_name"]]
        for a in progress["assignments"]:
            t = s["tasks"].get(a["id"], {})
            val = t.get("status", "not_started")
            if t.get("grade") is not None:
                val = f"{val}:{t['grade']}"
            row.append(val)
        lines.append(",".join(_csv_escape(v) for v in row))
    return "\ufeff" + "\n".join(lines)


def _csv_escape(value) -> str:
    text = str(value or "")
    if "," in text or '"' in text or "\n" in text:
        return '"' + text.replace('"', '""') + '"'
    return text


# ------------------------------- аудит чтение -------------------------------


def list_audit(user: dict, target_type: str = "", target_id: int | None = None, limit: int = 100) -> list[dict]:
    if not user.get("is_admin") and user["role"] not in ("teacher", "assistant"):
        raise AccountError("Доступ запрещён")
    with db() as connection:
        query = "SELECT a.*, u.name AS actor_name FROM audit_log a LEFT JOIN users u ON u.id=a.actor_id WHERE 1=1"
        params: list[object] = []
        if target_type:
            query += " AND a.target_type = ?"
            params.append(target_type)
        if target_id is not None:
            query += " AND a.target_id = ?"
            params.append(target_id)
        query += " ORDER BY a.created_at DESC LIMIT ?"
        params.append(int(limit))
        rows = connection.execute(query, params).fetchall()
    return [
        {
            "id": int(r["id"]),
            "actor_id": r["actor_id"],
            "actor_name": r["actor_name"] if "actor_name" in r.keys() else "",
            "action": r["action"],
            "target_type": r["target_type"] or "",
            "target_id": r["target_id"],
            "details": r["details"] or "{}",
            "created_at": r["created_at"],
        }
        for r in rows
    ]


init_db()


# ------------------------------- 2FA (TOTP) -------------------------------


def _totp_secret_new() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def _totp_code(secret: str, counter: int | None = None) -> str:
    if counter is None:
        counter = int(time.time()) // 30
    key = base64.b32decode(secret + "=" * ((8 - len(secret) % 8) % 8))
    msg = struct.pack(">Q", counter)
    h = hmac.new(key, msg, hashlib.sha1).digest()
    o = h[-1] & 0x0F
    code = (struct.unpack(">I", h[o:o + 4])[0] & 0x7FFFFFFF) % 1000000
    return f"{code:06d}"


def _totp_verify(secret: str, code: str) -> bool:
    code = (code or "").strip()
    if not secret or not code or not code.isdigit():
        return False
    counter = int(time.time()) // 30
    for dt in (-1, 0, 1):
        if _totp_code(secret, counter + dt) == code:
            return True
    return False


def setup_2fa(user: dict) -> dict:
    if not user:
        raise AccountError("Требуется вход")
    secret = _totp_secret_new()
    with db() as connection:
        connection.execute(
            "UPDATE users SET totp_secret = ?, totp_enabled = 0 WHERE id = ?",
            (secret, int(user["id"])),
        )
    issuer = "StarView"
    account = user.get("email") or str(user["id"])
    otpauth = (
        f"otpauth://totp/{issuer}:{account}?secret={secret}&issuer={issuer}&digits=6&period=30"
    )
    return {"secret": secret, "otpauth": otpauth}


def verify_2fa(user: dict, code: str) -> dict:
    with db() as connection:
        row = connection.execute(
            "SELECT totp_secret FROM users WHERE id = ?", (int(user["id"]),)
        ).fetchone()
    if not row or not row["totp_secret"]:
        raise AccountError("Сначала запросите настройку 2FA")
    if not _totp_verify(row["totp_secret"], code):
        raise AccountError("Неверный код")
    with db() as connection:
        connection.execute(
            "UPDATE users SET totp_enabled = 1 WHERE id = ?", (int(user["id"]),)
        )
        # Сгенерировать резервные коды (10 штук).
        codes = [secrets.token_hex(4).upper() for _ in range(10)]
        connection.execute("DELETE FROM recovery_codes WHERE user_id = ?", (int(user["id"]),))
        for code in codes:
            connection.execute(
                "INSERT INTO recovery_codes (user_id, code_hash) VALUES (?, ?)",
                (int(user["id"]), _hash_token(code)),
            )
    _audit(user["id"], "2fa.enable", "user", user["id"], {})
    refreshed = None
    with db() as connection:
        refreshed = connection.execute(
            "SELECT * FROM users WHERE id = ?", (int(user["id"]),)
        ).fetchone()
        result = _public_user(refreshed) if refreshed else user
    return {"user": result, "recovery_codes": codes}


def disable_2fa(user: dict, password: str) -> dict:
    with db() as connection:
        row = connection.execute(
            "SELECT password_hash, salt FROM users WHERE id = ?", (int(user["id"]),)
        ).fetchone()
    if row is None:
        raise AccountError("Пользователь не найден")
    if not secrets.compare_digest(_hash_password(password or "", row["salt"]), row["password_hash"]):
        raise AccountError("Неверный пароль")
    with db() as connection:
        connection.execute(
            "UPDATE users SET totp_secret = '', totp_enabled = 0 WHERE id = ?",
            (int(user["id"]),),
        )
    _audit(user["id"], "2fa.disable", "user", user["id"], {})
    with db() as connection:
        refreshed = connection.execute(
            "SELECT * FROM users WHERE id = ?", (int(user["id"]),)
        ).fetchone()
    return _public_user(refreshed) if refreshed else user


# ------------------------------- сессии -------------------------------


def list_sessions(user: dict, current_token: str | None = None) -> list[dict]:
    current_hash = _hash_token(current_token) if current_token else None
    with db() as connection:
        rows = connection.execute(
            "SELECT s.token_hash, s.created_at, s.expires_at, e.user_agent, e.ip, e.last_seen_at "
            "FROM sessions s LEFT JOIN sessions_ext e ON e.token_hash = s.token_hash "
            "WHERE s.user_id = ? ORDER BY s.created_at DESC",
            (int(user["id"]),),
        ).fetchall()
    out = []
    for r in rows:
        out.append({
            "token_hash": r["token_hash"],
            "created_at": r["created_at"],
            "expires_at": r["expires_at"],
            "user_agent": r["user_agent"] if "user_agent" in r.keys() else "",
            "ip": r["ip"] if "ip" in r.keys() else "",
            "last_seen_at": r["last_seen_at"] if "last_seen_at" in r.keys() else "",
            "is_current": r["token_hash"] == current_hash,
        })
    return out


def revoke_session(user: dict, token_hash: str) -> None:
    with db() as connection:
        connection.execute(
            "DELETE FROM sessions WHERE token_hash = ? AND user_id = ?",
            (token_hash, int(user["id"])),
        )


def revoke_other_sessions(user: dict, current_token: str | None) -> int:
    current_hash = _hash_token(current_token) if current_token else None
    with db() as connection:
        if current_hash:
            cur = connection.execute(
                "DELETE FROM sessions WHERE user_id = ? AND token_hash != ?",
                (int(user["id"]), current_hash),
            )
        else:
            cur = connection.execute(
                "DELETE FROM sessions WHERE user_id = ?", (int(user["id"]),)
            )
    return cur.rowcount if hasattr(cur, "rowcount") else 0


def _consume_recovery_code(user_id: int, code: str) -> bool:
    code = (code or "").strip().upper()
    if not code:
        return False
    h = _hash_token(code)
    with db() as connection:
        row = connection.execute(
            "SELECT id FROM recovery_codes WHERE user_id = ? AND code_hash = ? AND (used_at IS NULL OR used_at = '')",
            (user_id, h),
        ).fetchone()
        if row is None:
            return False
        connection.execute(
            "UPDATE recovery_codes SET used_at = ? WHERE id = ?",
            (_now(), int(row["id"])),
        )
    _audit(user_id, "2fa.recovery_used", "user", user_id, {})
    return True


def regenerate_recovery_codes(user: dict, password: str) -> list[str]:
    with db() as connection:
        row = connection.execute(
            "SELECT password_hash, salt FROM users WHERE id = ?", (int(user["id"]),)
        ).fetchone()
    if row is None:
        raise AccountError("Пользователь не найден")
    if not secrets.compare_digest(_hash_password(password or "", row["salt"]), row["password_hash"]):
        raise AccountError("Неверный пароль")
    codes = [secrets.token_hex(4).upper() for _ in range(10)]
    with db() as connection:
        connection.execute("DELETE FROM recovery_codes WHERE user_id = ?", (int(user["id"]),))
        for code in codes:
            connection.execute(
                "INSERT INTO recovery_codes (user_id, code_hash) VALUES (?, ?)",
                (int(user["id"]), _hash_token(code)),
            )
    _audit(user["id"], "2fa.recovery_regenerate", "user", user["id"], {})
    return codes
