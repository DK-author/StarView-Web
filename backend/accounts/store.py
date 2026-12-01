"""Аккаунты, учебные классы, библиотека файлов и пометки на точках.

Хранилище — обычный SQLite из стандартной библиотеки: никаких новых
зависимостей и никакого внешнего сервера. Файл базы лежит рядом с проектом
(``data/starview.db``), поэтому вся установка остаётся переносимой: папку
можно скопировать на флешку вместе с базой.

Пароли не хранятся в открытом виде: PBKDF2-HMAC-SHA256 с индивидуальной солью.
Токены сессий тоже не хранятся как есть — только их SHA-256.
"""

from __future__ import annotations

import hashlib
import json
import re
import secrets
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

from backend.config import DATA_DIR, DB_PATH

PBKDF2_ROUNDS = 210_000
TOKEN_TTL_DAYS = 30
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
    channel TEXT DEFAULT '',
    title TEXT NOT NULL,
    body TEXT DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_annotations_library ON annotations(library_id);
CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_class ON memberships(class_id);
CREATE INDEX IF NOT EXISTS idx_library_owner ON library(owner_id);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_class_files_class ON class_files(class_id);
CREATE INDEX IF NOT EXISTS idx_class_files_library ON class_files(library_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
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
        _initialized = True


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), PBKDF2_ROUNDS
    ).hex()


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _public_user(row: sqlite3.Row | dict) -> dict:
    return {
        "id": int(row["id"]),
        "email": row["email"],
        "name": row["name"],
        "role": row["role"],
        "created_at": row["created_at"],
    }


# ------------------------------- аккаунты -------------------------------


def register(email: str, name: str, password: str, role: str = "student") -> dict:
    email = (email or "").strip().lower()
    name = (name or "").strip()
    role = role if role in ("student", "teacher") else "student"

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
                "INSERT INTO users (email, name, role, salt, password_hash, created_at)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (email, name, role, salt, password_hash, _now()),
            )
            user_id = int(cursor.lastrowid)
            row = connection.execute(
                "SELECT * FROM users WHERE id = ?", (user_id,)
            ).fetchone()
    except sqlite3.IntegrityError as exc:
        raise AccountError("Аккаунт с такой почтой уже существует") from exc

    return _public_user(row)


def authenticate(email: str, password: str) -> dict:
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
    return _public_user(row)


def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(days=TOKEN_TTL_DAYS)
    with db() as connection:
        connection.execute(
            "INSERT INTO sessions (token_hash, user_id, created_at, expires_at)"
            " VALUES (?, ?, ?, ?)",
            (_hash_token(token), user_id, _now(), expires.isoformat(timespec="seconds")),
        )
        # Старые сессии не копятся бесконечно.
        connection.execute(
            "DELETE FROM sessions WHERE expires_at < ?", (_now(),)
        )
    return token


def user_by_token(token: str | None) -> dict | None:
    if not token:
        return None
    with db() as connection:
        row = connection.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id"
            " WHERE s.token_hash = ? AND s.expires_at > ?",
            (_hash_token(token), _now()),
        ).fetchone()
    return _public_user(row) if row else None


def delete_session(token: str | None) -> None:
    if not token:
        return
    with db() as connection:
        connection.execute(
            "DELETE FROM sessions WHERE token_hash = ?", (_hash_token(token),)
        )


def update_profile(user_id: int, name: str | None, role: str | None) -> dict:
    fields: list[str] = []
    values: list[object] = []
    if name is not None:
        name = name.strip()
        if len(name) < 2:
            raise AccountError("Имя должно содержать минимум 2 символа")
        fields.append("name = ?")
        values.append(name)
    if role is not None:
        if role not in ("student", "teacher"):
            raise AccountError("Неизвестная роль")
        fields.append("role = ?")
        values.append(role)
    if not fields:
        raise AccountError("Нет изменений")
    values.append(user_id)
    with db() as connection:
        connection.execute(f"UPDATE users SET {', '.join(fields)} WHERE id = ?", values)
        row = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return _public_user(row)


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


def create_class(owner: dict, name: str, subject: str = "") -> dict:
    if owner["role"] != "teacher":
        raise AccountError("Класс может создать только преподаватель")
    name = (name or "").strip()
    if len(name) < 2:
        raise AccountError("Название класса слишком короткое")
    with db() as connection:
        code = _class_code(connection)
        cursor = connection.execute(
            "INSERT INTO classes (code, name, subject, owner_id, created_at)"
            " VALUES (?, ?, ?, ?, ?)",
            (code, name, (subject or "").strip(), owner["id"], _now()),
        )
        class_id = int(cursor.lastrowid)
        connection.execute(
            "INSERT INTO memberships (class_id, user_id, joined_at) VALUES (?, ?, ?)",
            (class_id, owner["id"], _now()),
        )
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
       (SELECT COUNT(*) FROM memberships m WHERE m.class_id = c.id) AS members,
       (SELECT COUNT(*) FROM class_files f WHERE f.class_id = c.id) AS files,
       (c.owner_id = ?) AS is_owner
FROM classes c
JOIN users u ON u.id = c.owner_id
"""


def _class_row(row: sqlite3.Row) -> dict:
    return {
        "id": int(row["id"]),
        "code": row["code"],
        "name": row["name"],
        "subject": row["subject"] or "",
        "owner_id": int(row["owner_id"]),
        "owner_name": row["owner_name"],
        "members": int(row["members"]),
        "files": int(row["files"]),
        "is_owner": bool(row["is_owner"]),
        "created_at": row["created_at"],
    }


def list_classes(user: dict) -> list[dict]:
    with db() as connection:
        rows = connection.execute(
            CLASS_SELECT
            + " JOIN memberships m ON m.class_id = c.id WHERE m.user_id = ?"
            " ORDER BY c.created_at DESC",
            (user["id"], user["id"]),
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
            CLASS_SELECT + " WHERE c.id = ?", (user["id"], class_id)
        ).fetchone()
    if row is None:
        raise AccountError("Класс не найден")
    return _class_row(row)


def class_detail(class_id: int, user: dict) -> dict:
    summary = class_summary(class_id, user)
    with db() as connection:
        members = connection.execute(
            "SELECT u.id, u.name, u.email, u.role, m.joined_at"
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
    summary["members_detail"] = [
        {
            "id": int(row["id"]),
            "name": row["name"],
            "email": row["email"],
            "role": row["role"],
            "joined_at": row["joined_at"],
        }
        for row in members
    ]
    summary["files_detail"] = [_library_row(row) for row in files]
    summary["is_member"] = any(item["id"] == user["id"] for item in summary["members_detail"])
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
        "created_at": row["created_at"],
    }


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
) -> dict:
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO library (owner_id, filename, stored_name, size_bytes, rows, cols,"
            " channel, channels, unit, scale, thumb, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
                _now(),
            ),
        )
        library_id = int(cursor.lastrowid)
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
        where.append("l.is_public = 1")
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
    with db() as connection:
        row = connection.execute(
            "SELECT owner_id FROM library WHERE id = ?", (library_id,)
        ).fetchone()
        if row is None:
            raise AccountError("Файл не найден")
        if int(row["owner_id"]) != user["id"]:
            raise AccountError("Менять доступ может только владелец")
        connection.execute(
            "UPDATE library SET is_public = ? WHERE id = ?",
            (1 if is_public else 0, library_id),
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
        "channel": row["channel"] or "",
        "title": row["title"],
        "body": row["body"] or "",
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
            " channel, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                library_id,
                user["id"],
                int(class_id) if class_id else None,
                float(col),
                float(row),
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


init_db()
