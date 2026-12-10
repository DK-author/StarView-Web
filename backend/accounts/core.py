"""Ядро системы аккаунтов StarView Studio.

Один глобальный аккаунт, права от контекста пространства, неразрушающие
версии, публичный каталог и коллекции. Хранилище — SQLite из стандартной
библиотеки; новый файл ``data/accounts.db`` не пересекается с базой старой
версии, поэтому старые данные не ломаются.

Пароли: PBKDF2-HMAC-SHA256 с солью. Токены сессий хранятся только как SHA-256.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
import shutil
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

from backend.config import DATA_DIR, DB_PATH, LIBRARY_DIR

DB_FILE = DATA_DIR / "accounts.db"
PBKDF2_ROUNDS = 210_000
ACCESS_TTL_DAYS = 7
REFRESH_TTL_DAYS = 30
DEFAULT_QUOTA = 5 * 1024 * 1024 * 1024
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")
ORCID_RE = re.compile(r"^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$")
ACADEMIC_SUFFIXES = (".edu", ".ac.uk", ".ac.jp", ".ac.ru", ".ras.ru", ".edu.ru", ".uni-", ".universit")
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

WORKSPACE_KINDS = ("LAB", "CLASS")
VISIBILITIES = ("private", "workspace", "public")
MEDIA = ("air", "liquid", "vacuum")
LICENSES = ("CC BY 4.0", "CC BY-NC 4.0", "CC BY-SA 4.0", "CC0 1.0", "all-rights-reserved")
PASSPORT_FIELDS = ("title", "description", "material", "scan_mode", "medium", "probe", "license")

init_lock = threading.Lock()
initialized = False


class AccountError(Exception):
    """Ошибка с текстом для пользователя."""


SCHEMA = """
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    display_name TEXT NOT NULL,
    avatar_initials TEXT NOT NULL DEFAULT '',
    orcid_id TEXT DEFAULT '',
    institution TEXT DEFAULT '',
    is_verified_researcher INTEGER NOT NULL DEFAULT 0,
    storage_quota_bytes INTEGER NOT NULL DEFAULT 0,
    storage_used_bytes INTEGER NOT NULL DEFAULT 0,
    locale TEXT NOT NULL DEFAULT 'ru',
    bio TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS workspaces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK (kind IN ('LAB','CLASS')),
    name TEXT NOT NULL,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    join_policy TEXT NOT NULL DEFAULT 'invite',
    code TEXT NOT NULL DEFAULT '',
    code_expires_at TEXT NOT NULL DEFAULT '',
    code_limit INTEGER NOT NULL DEFAULT 0,
    code_used INTEGER NOT NULL DEFAULT 0,
    is_public INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    deleted_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS memberships (
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    joined_at TEXT NOT NULL,
    PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS invites (
    token TEXT PRIMARY KEY,
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role TEXT NOT NULL,
    created_by TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    accepted_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS join_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL,
    decided_by TEXT NOT NULL DEFAULT '',
    decided_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_kind TEXT NOT NULL DEFAULT 'personal',
    workspace_id INTEGER,
    folder TEXT NOT NULL DEFAULT '',
    filename TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    rows INTEGER NOT NULL DEFAULT 0,
    cols INTEGER NOT NULL DEFAULT 0,
    channel TEXT NOT NULL DEFAULT '',
    channels TEXT NOT NULL DEFAULT '[]',
    unit TEXT NOT NULL DEFAULT '',
    scale REAL NOT NULL DEFAULT 0,
    thumb TEXT NOT NULL DEFAULT '',
    visibility TEXT NOT NULL DEFAULT 'private',
    passport TEXT NOT NULL DEFAULT '{}',
    allow_raw_download INTEGER NOT NULL DEFAULT 1,
    allow_fork INTEGER NOT NULL DEFAULT 1,
    allow_comments INTEGER NOT NULL DEFAULT 1,
    forked_from INTEGER,
    views INTEGER NOT NULL DEFAULT 0,
    forks INTEGER NOT NULL DEFAULT 0,
    is_template INTEGER NOT NULL DEFAULT 0,
    processing TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS file_versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    pipeline TEXT NOT NULL DEFAULT '{}',
    author_id TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    version INTEGER NOT NULL DEFAULT 0,
    x REAL NOT NULL DEFAULT 0,
    y REAL NOT NULL DEFAULT 0,
    z REAL NOT NULL DEFAULT 0,
    camera TEXT NOT NULL DEFAULT '{}',
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    author_id TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_public INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS collection_items (
    collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    added_at TEXT NOT NULL,
    PRIMARY KEY (collection_id, file_id)
);

CREATE TABLE IF NOT EXISTS assessments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    template_file_id INTEGER,
    ground_truth TEXT NOT NULL DEFAULT '{}',
    tolerance_pct REAL NOT NULL DEFAULT 5,
    deadline TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    file_id INTEGER,
    measurements TEXT NOT NULL DEFAULT '{}',
    deviation TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'draft',
    grade REAL,
    feedback TEXT NOT NULL DEFAULT '',
    submitted_at TEXT NOT NULL DEFAULT '',
    reviewed_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    target_type TEXT NOT NULL DEFAULT '',
    target_id TEXT NOT NULL DEFAULT '',
    detail TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_files_owner ON files(owner_id);
CREATE INDEX IF NOT EXISTS idx_files_ws ON files(workspace_id);
CREATE INDEX IF NOT EXISTS idx_files_vis ON files(visibility);
CREATE INDEX IF NOT EXISTS idx_members_user ON memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_versions_file ON file_versions(file_id);
CREATE INDEX IF NOT EXISTS idx_pins_file ON pins(file_id);
CREATE INDEX IF NOT EXISTS idx_subs_assessment ON submissions(assessment_id);
"""


# ------------------------------- основа -------------------------------


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _future(days: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat(timespec="seconds")


def db() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_FILE, timeout=15)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys=ON")
    return connection


@contextmanager
def tx():
    connection = db()
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_db() -> None:
    global initialized
    if initialized:
        return
    with init_lock:
        if initialized:
            return
        DB_FILE.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(DB_FILE)
        try:
            connection.executescript(SCHEMA)
            connection.commit()
        finally:
            connection.close()
        initialized = True


def cleanup_expired_sessions() -> int:
    init_db()
    with tx() as connection:
        cursor = connection.execute(
            "DELETE FROM sessions WHERE expires_at < ?", (_now(),)
        )
        connection.execute("DELETE FROM refresh_tokens WHERE expires_at < ?", (_now(),))
        return cursor.rowcount


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), PBKDF2_ROUNDS
    ).hex()


def _initials(name: str) -> str:
    parts = [part for part in re.split(r"\s+", name.strip()) if part]
    if not parts:
        return "?"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[1][0]).upper()


def _is_academic(email: str) -> bool:
    domain = email.rsplit("@", 1)[-1].lower()
    return any(domain.endswith(suffix) or suffix in domain for suffix in ACADEMIC_SUFFIXES)


def _audit(user_id: str, action: str, target_type: str = "", target_id: str = "", detail: dict | None = None) -> None:
    try:
        with tx() as connection:
            connection.execute(
                "INSERT INTO audit(user_id, action, target_type, target_id, detail, created_at)"
                " VALUES(?,?,?,?,?,?)",
                (user_id, action, target_type, str(target_id), json.dumps(detail or {}, ensure_ascii=False), _now()),
            )
    except Exception:
        pass


# ------------------------------- аккаунт -------------------------------


def _public_user(row: sqlite3.Row | dict) -> dict:
    data = dict(row)
    return {
        "id": data["id"],
        "email": data["email"],
        "display_name": data["display_name"],
        "avatar_initials": data["avatar_initials"] or _initials(data["display_name"]),
        "orcid_id": data.get("orcid_id") or "",
        "institution": data.get("institution") or "",
        "is_verified_researcher": bool(data.get("is_verified_researcher")),
        "storage_quota_bytes": int(data.get("storage_quota_bytes") or DEFAULT_QUOTA),
        "storage_used_bytes": int(data.get("storage_used_bytes") or 0),
        "locale": data.get("locale") or "ru",
        "bio": data.get("bio") or "",
        "created_at": data.get("created_at") or "",
        "is_admin": False,
    }


def _user_row(connection: sqlite3.Connection, user_id: str) -> sqlite3.Row:
    row = connection.execute("SELECT * FROM users WHERE id = ?", (str(user_id),)).fetchone()
    if row is None:
        raise AccountError("Аккаунт не найден")
    return row


def register(email: str, name: str, password: str, surname: str = "", institution: str = "", orcid_id: str = "") -> dict:
    init_db()
    email = (email or "").strip().lower()
    display = " ".join(part for part in [name.strip(), surname.strip()] if part)
    if not EMAIL_RE.match(email):
        raise AccountError("Проверьте адрес почты")
    if len(display) < 2:
        raise AccountError("Укажите имя")
    if len(password) < 6:
        raise AccountError("Пароль короче 6 символов")
    orcid = (orcid_id or "").strip()
    if orcid and not ORCID_RE.match(orcid):
        raise AccountError("ORCID должен быть в формате 0000-0000-0000-0000")
    user_id = uuid.uuid4().hex
    salt = secrets.token_hex(16)
    verified = 1 if (orcid or _is_academic(email)) else 0
    with tx() as connection:
        exists = connection.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone()
        if exists:
            raise AccountError("Такая почта уже занята")
        connection.execute(
            "INSERT INTO users(id,email,password_hash,salt,display_name,avatar_initials,orcid_id,"
            "institution,is_verified_researcher,storage_quota_bytes,created_at,last_seen_at)"
            " VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
            (user_id, email, _hash_password(password, salt), salt, display, _initials(display),
             orcid, institution.strip(), verified, DEFAULT_QUOTA, _now(), _now()),
        )
        row = _user_row(connection, user_id)
    _audit(user_id, "account.register", "user", user_id)
    return _public_user(row)


def authenticate(email: str, password: str) -> dict:
    init_db()
    email = (email or "").strip().lower()
    with db() as connection:
        row = connection.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    if row is None:
        raise AccountError("Почта или пароль не подходят")
    digest = _hash_password(password or "", row["salt"])
    if not hmac.compare_digest(digest, row["password_hash"]):
        raise AccountError("Почта или пароль не подходят")
    with tx() as connection:
        connection.execute("UPDATE users SET last_seen_at = ? WHERE id = ?", (_now(), row["id"]))
    return _public_user(row)


def create_session(user_id: str, user_agent: str = "", ip: str = "") -> str:
    init_db()
    token = secrets.token_urlsafe(32)
    with tx() as connection:
        connection.execute(
            "INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)",
            (_hash_token(token), str(user_id), _now(), _future(ACCESS_TTL_DAYS)),
        )
        connection.execute("UPDATE users SET last_seen_at = ? WHERE id = ?", (_now(), str(user_id)))
    return token


def create_refresh_token(user_id: str) -> str:
    init_db()
    token = secrets.token_urlsafe(40)
    with tx() as connection:
        connection.execute(
            "INSERT INTO refresh_tokens(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)",
            (_hash_token(token), str(user_id), _now(), _future(REFRESH_TTL_DAYS)),
        )
    return token


def rotate_refresh_token(token: str | None) -> dict | None:
    init_db()
    if not token:
        return None
    with tx() as connection:
        row = connection.execute(
            "SELECT * FROM refresh_tokens WHERE token_hash = ? AND used_at = '' AND expires_at > ?",
            (_hash_token(token), _now()),
        ).fetchone()
        if row is None:
            return None
        connection.execute("UPDATE refresh_tokens SET used_at = ? WHERE token_hash = ?", (_now(), row["token_hash"]))
        user = _public_user(_user_row(connection, row["user_id"]))
    return {"access": create_session(user["id"]), "refresh": create_refresh_token(user["id"]), "user": user}


def revoke_refresh_token(token: str | None) -> None:
    if not token:
        return
    with tx() as connection:
        connection.execute("DELETE FROM refresh_tokens WHERE token_hash = ?", (_hash_token(token),))


def user_by_token(token: str | None) -> dict | None:
    if not token:
        return None
    init_db()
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
    with tx() as connection:
        connection.execute("DELETE FROM sessions WHERE token_hash = ?", (_hash_token(token),))


def update_account(user_id: str, **fields) -> dict:
    allowed = {"display_name", "institution", "orcid_id", "locale", "bio"}
    values = {key: value for key, value in fields.items() if key in allowed and value is not None}
    if "display_name" in values:
        values["display_name"] = values["display_name"].strip()
        if len(values["display_name"]) < 2:
            raise AccountError("Имя короче двух символов")
        values["avatar_initials"] = _initials(values["display_name"])
    if values.get("orcid_id"):
        if not ORCID_RE.match(values["orcid_id"]):
            raise AccountError("ORCID должен быть в формате 0000-0000-0000-0000")
        values["is_verified_researcher"] = 1
    if not values:
        raise AccountError("Нет изменений")
    columns = ", ".join(f"{key} = ?" for key in values)
    with tx() as connection:
        connection.execute(f"UPDATE users SET {columns} WHERE id = ?", (*values.values(), str(user_id)))
        row = _user_row(connection, user_id)
    return _public_user(row)


def change_password(user_id: str, old_password: str, new_password: str) -> None:
    if len(new_password or "") < 6:
        raise AccountError("Новый пароль короче 6 символов")
    with tx() as connection:
        row = _user_row(connection, user_id)
        if not hmac.compare_digest(_hash_password(old_password or "", row["salt"]), row["password_hash"]):
            raise AccountError("Старый пароль не подходит")
        salt = secrets.token_hex(16)
        connection.execute(
            "UPDATE users SET salt = ?, password_hash = ? WHERE id = ?",
            (salt, _hash_password(new_password, salt), str(user_id)),
        )


# ------------------------------- права -------------------------------


CAPABILITIES = (
    "file.read", "file.upload", "file.update", "file.delete", "file.download",
    "file.publish", "file.fork", "version.write", "comment.write",
    "member.manage", "workspace.settings", "workspace.delete",
    "assessment.manage", "assessment.submit", "assessment.grade", "collection.create",
)

_PERSONAL = {
    "file.read", "file.upload", "file.update", "file.delete", "file.download",
    "file.publish", "file.fork", "version.write", "comment.write", "collection.create",
}

ROLE_MATRIX: dict[str, set[str]] = {
    "personal": set(_PERSONAL),
    "owner": _PERSONAL | {
        "member.manage", "workspace.settings", "workspace.delete",
        "assessment.manage", "assessment.grade",
    },
    "admin": _PERSONAL | {"member.manage", "workspace.settings", "assessment.manage", "assessment.grade"},
    "researcher": _PERSONAL - {"file.publish"},
    "viewer": {"file.read", "file.download", "comment.write"},
    "instructor": _PERSONAL | {
        "member.manage", "workspace.settings", "assessment.manage",
        "assessment.grade", "comment.write",
    },
    "student": {"file.read", "file.upload", "file.update", "version.write", "comment.write", "assessment.submit", "file.download"},
    "guest": set(),
}

ROLE_TITLES = {
    "owner": "Руководитель",
    "admin": "Администратор",
    "researcher": "Исследователь",
    "viewer": "Наблюдатель",
    "instructor": "Преподаватель",
    "student": "Студент",
    "personal": "Личная библиотека",
    "guest": "Гость",
}


def workspace_role(workspace_id: int, user_id: str) -> str | None:
    with db() as connection:
        row = connection.execute(
            "SELECT role FROM memberships WHERE workspace_id = ? AND user_id = ?",
            (int(workspace_id), str(user_id)),
        ).fetchone()
    return row["role"] if row else None


def context(user_id: str | None, kind: str = "personal", workspace_id: int | None = None) -> dict:
    """Роль и возможности пользователя в конкретном пространстве."""
    if not user_id:
        return {"kind": "guest", "role": "guest", "workspace_id": None, "capabilities": []}
    kind = (kind or "personal").lower()
    if kind == "personal":
        return {"kind": "personal", "role": "personal", "workspace_id": None, "capabilities": sorted(_PERSONAL)}
    if kind not in ("lab", "class") or not workspace_id:
        raise AccountError("Пространство не найдено")
    init_db()
    with db() as connection:
        row = connection.execute(
            "SELECT * FROM workspaces WHERE id = ? AND deleted_at = ''", (int(workspace_id),)
        ).fetchone()
    if row is None or row["kind"] != kind.upper():
        raise AccountError("Пространство не найдено")
    role = workspace_role(workspace_id, user_id)
    if role is None:
        if row["is_public"] and kind == "lab" and user_id:
            role = "viewer"
        else:
            raise AccountError("Нет доступа к пространству")
    return {
        "kind": kind,
        "role": role,
        "workspace_id": int(workspace_id),
        "workspace": workspace_payload(row),
        "capabilities": sorted(ROLE_MATRIX.get(role, set())),
    }


def require_cap(ctx: dict, capability: str) -> None:
    if capability not in ctx.get("capabilities", []):
        raise AccountError("Недостаточно прав для этого действия")


def contexts(user: dict | None) -> dict:
    if not user:
        return {"personal": None, "workspaces": [], "public": True}
    init_db()
    with db() as connection:
        rows = connection.execute(
            "SELECT w.*, m.role, m.joined_at FROM workspaces w"
            " JOIN memberships m ON m.workspace_id = w.id"
            " WHERE m.user_id = ? AND w.deleted_at = '' ORDER BY w.created_at",
            (user["id"],),
        ).fetchall()
    items = []
    for row in rows:
        payload = workspace_payload(row)
        payload["role"] = row["role"]
        payload["role_title"] = ROLE_TITLES.get(row["role"], row["role"])
        payload["capabilities"] = sorted(ROLE_MATRIX.get(row["role"], set()))
        items.append(payload)
    return {"personal": {"kind": "personal", "name": "Личная библиотека", "role": "personal"}, "workspaces": items}


# ----------------------------- пространства -----------------------------


def _code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))


def workspace_payload(row: sqlite3.Row | dict) -> dict:
    data = dict(row)
    return {
        "id": data["id"],
        "kind": data["kind"],
        "name": data["name"],
        "owner_id": data["owner_id"],
        "join_policy": data.get("join_policy") or "invite",
        "code": data.get("code") or "",
        "code_expires_at": data.get("code_expires_at") or "",
        "code_limit": int(data.get("code_limit") or 0),
        "code_used": int(data.get("code_used") or 0),
        "is_public": bool(data.get("is_public")),
        "created_at": data.get("created_at") or "",
    }


def create_workspace(user: dict, kind: str, name: str, is_public: bool = False, join_policy: str = "invite") -> dict:
    init_db()
    kind = (kind or "").upper()
    if kind not in WORKSPACE_KINDS:
        raise AccountError("Тип группы: LAB или CLASS")
    if len((name or "").strip()) < 2:
        raise AccountError("Название короче двух символов")
    code = _code() if kind == "CLASS" else ""
    with tx() as connection:
        cursor = connection.execute(
            "INSERT INTO workspaces(kind,name,owner_id,join_policy,code,is_public,created_at)"
            " VALUES(?,?,?,?,?,?,?)",
            (kind, name.strip(), user["id"], join_policy or ("code" if kind == "CLASS" else "invite"),
             code, 1 if is_public and kind == "LAB" else 0, _now()),
        )
        workspace_id = cursor.lastrowid
        role = "instructor" if kind == "CLASS" else "owner"
        connection.execute(
            "INSERT INTO memberships(workspace_id,user_id,role,joined_at) VALUES(?,?,?,?)",
            (workspace_id, user["id"], role, _now()),
        )
        row = connection.execute("SELECT * FROM workspaces WHERE id = ?", (workspace_id,)).fetchone()
    payload = workspace_payload(row)
    payload["role"] = role
    payload["role_title"] = ROLE_TITLES.get(role, role)
    payload["capabilities"] = sorted(ROLE_MATRIX.get(role, set()))
    _audit(user["id"], "workspace.create", "workspace", str(workspace_id), {"kind": kind})
    return payload


def workspace_detail(workspace_id: int, user: dict) -> dict:
    ctx = context(user["id"], "lab" if _workspace_kind(workspace_id) == "LAB" else "class", workspace_id)
    with db() as connection:
        row = connection.execute("SELECT * FROM workspaces WHERE id = ?", (int(workspace_id),)).fetchone()
        members = connection.execute(
            "SELECT m.*, u.display_name, u.email, u.orcid_id, u.avatar_initials, u.is_verified_researcher"
            " FROM memberships m JOIN users u ON u.id = m.user_id"
            " WHERE m.workspace_id = ? ORDER BY m.joined_at",
            (int(workspace_id),),
        ).fetchall()
        requests = connection.execute(
            "SELECT r.*, u.display_name, u.email FROM join_requests r JOIN users u ON u.id = r.user_id"
            " WHERE r.workspace_id = ? AND r.status = 'pending' ORDER BY r.created_at",
            (int(workspace_id),),
        ).fetchall()
        invites = connection.execute(
            "SELECT * FROM invites WHERE workspace_id = ? AND accepted_at = '' ORDER BY created_at DESC",
            (int(workspace_id),),
        ).fetchall()
    payload = workspace_payload(row)
    payload.update(
        {
            "role": ctx["role"],
            "role_title": ROLE_TITLES.get(ctx["role"], ctx["role"]),
            "capabilities": ctx["capabilities"],
            "members": [
                {
                    "user_id": member["user_id"],
                    "display_name": member["display_name"],
                    "email": member["email"],
                    "orcid_id": member["orcid_id"] or "",
                    "avatar_initials": member["avatar_initials"],
                    "is_verified_researcher": bool(member["is_verified_researcher"]),
                    "role": member["role"],
                    "role_title": ROLE_TITLES.get(member["role"], member["role"]),
                    "joined_at": member["joined_at"],
                }
                for member in members
            ],
            "requests": [dict(item) for item in requests],
            "invites": [dict(item) for item in invites],
            "assessments": list_assessments(workspace_id),
        }
    )
    return payload


def _workspace_kind(workspace_id: int) -> str:
    with db() as connection:
        row = connection.execute("SELECT kind FROM workspaces WHERE id = ?", (int(workspace_id),)).fetchone()
    if row is None:
        raise AccountError("Пространство не найдено")
    return row["kind"]


def update_workspace(workspace_id: int, user: dict, **fields) -> dict:
    ctx = context(user["id"], "lab" if _workspace_kind(workspace_id) == "LAB" else "class", workspace_id)
    if "workspace.settings" not in ctx["capabilities"]:
        raise AccountError("Настройки меняет руководитель")
    allowed = {"name", "is_public", "join_policy"}
    values = {key: value for key, value in fields.items() if key in allowed and value is not None}
    if "name" in values:
        values["name"] = values["name"].strip()
        if len(values["name"]) < 2:
            raise AccountError("Название короче двух символов")
    if "is_public" in values:
        values["is_public"] = 1 if values["is_public"] else 0
    if not values:
        return workspace_detail(workspace_id, user)
    columns = ", ".join(f"{key} = ?" for key in values)
    with tx() as connection:
        connection.execute(f"UPDATE workspaces SET {columns} WHERE id = ?", (*values.values(), int(workspace_id)))
    return workspace_detail(workspace_id, user)


def delete_workspace(workspace_id: int, user: dict) -> None:
    ctx = context(user["id"], "lab" if _workspace_kind(workspace_id) == "LAB" else "class", workspace_id)
    if "workspace.delete" not in ctx["capabilities"]:
        raise AccountError("Удалить группу может только руководитель")
    with tx() as connection:
        connection.execute("UPDATE workspaces SET deleted_at = ? WHERE id = ?", (_now(), int(workspace_id)))
    _audit(user["id"], "workspace.delete", "workspace", str(workspace_id))


def rotate_code(workspace_id: int, user: dict, ttl_hours: int = 2, limit: int = 0) -> dict:
    ctx = context(user["id"], "class", workspace_id)
    if "workspace.settings" not in ctx["capabilities"]:
        raise AccountError("Код класса меняет преподаватель")
    code = _code()
    expires = (datetime.now(timezone.utc) + timedelta(hours=max(1, int(ttl_hours)))).isoformat(timespec="seconds")
    with tx() as connection:
        connection.execute(
            "UPDATE workspaces SET code = ?, code_expires_at = ?, code_limit = ?, code_used = 0 WHERE id = ?",
            (code, expires, max(0, int(limit)), int(workspace_id)),
        )
    return {"code": code, "expires_at": expires, "limit": max(0, int(limit))}


def invite_member(workspace_id: int, user: dict, email: str, role: str) -> dict:
    kind = _workspace_kind(workspace_id)
    ctx = context(user["id"], "lab" if kind == "LAB" else "class", workspace_id)
    if "member.manage" not in ctx["capabilities"]:
        raise AccountError("Приглашать может руководитель")
    email = (email or "").strip().lower()
    if not EMAIL_RE.match(email):
        raise AccountError("Проверьте адрес почты")
    allowed = ("admin", "researcher", "viewer") if kind == "LAB" else ("instructor", "student")
    if role not in allowed:
        role = allowed[-1]
    token = secrets.token_urlsafe(24)
    with tx() as connection:
        connection.execute(
            "INSERT INTO invites(token,workspace_id,email,role,created_by,expires_at) VALUES(?,?,?,?,?,?)",
            (token, int(workspace_id), email, role, user["id"], _future(7)),
        )
    return {"token": token, "email": email, "role": role, "expires_at": _future(7)}


def accept_invite(token: str, user: dict) -> dict:
    init_db()
    with tx() as connection:
        invite = connection.execute(
            "SELECT * FROM invites WHERE token = ? AND accepted_at = '' AND expires_at > ?",
            (token, _now()),
        ).fetchone()
        if invite is None:
            raise AccountError("Приглашение не найдено или истекло")
        if invite["email"] and invite["email"] != user["email"].lower():
            raise AccountError("Приглашение выдано на другую почту")
        connection.execute(
            "INSERT OR REPLACE INTO memberships(workspace_id,user_id,role,joined_at) VALUES(?,?,?,?)",
            (invite["workspace_id"], user["id"], invite["role"], _now()),
        )
        connection.execute("UPDATE invites SET accepted_at = ? WHERE token = ?", (_now(), token))
        row = connection.execute("SELECT * FROM workspaces WHERE id = ?", (invite["workspace_id"],)).fetchone()
    payload = workspace_payload(row)
    payload["role"] = invite["role"]
    return payload


def join_by_code(code: str, user: dict) -> dict:
    init_db()
    code = (code or "").strip().upper().replace(" ", "")
    with tx() as connection:
        row = connection.execute(
            "SELECT * FROM workspaces WHERE code = ? AND deleted_at = '' AND kind = 'CLASS'",
            (code,),
        ).fetchone()
        if row is None:
            raise AccountError("Код не найден")
        if row["code_expires_at"] and row["code_expires_at"] < _now():
            raise AccountError("Срок действия кода истёк")
        if row["code_limit"] and row["code_used"] >= row["code_limit"]:
            raise AccountError("Лимит активаций кода исчерпан")
        existing = connection.execute(
            "SELECT role FROM memberships WHERE workspace_id = ? AND user_id = ?",
            (row["id"], user["id"]),
        ).fetchone()
        role = existing["role"] if existing else "student"
        if not existing:
            connection.execute(
                "INSERT INTO memberships(workspace_id,user_id,role,joined_at) VALUES(?,?,?,?)",
                (row["id"], user["id"], "student", _now()),
            )
            connection.execute(
                "UPDATE workspaces SET code_used = code_used + 1 WHERE id = ?", (row["id"],)
            )
    payload = workspace_payload(row)
    payload["role"] = role
    return payload


def request_join(workspace_id: int, user: dict, message: str = "") -> dict:
    with tx() as connection:
        existing = connection.execute(
            "SELECT 1 FROM memberships WHERE workspace_id = ? AND user_id = ?",
            (int(workspace_id), user["id"]),
        ).fetchone()
        if existing:
            raise AccountError("Вы уже в группе")
        connection.execute(
            "INSERT INTO join_requests(workspace_id,user_id,message,created_at) VALUES(?,?,?,?)",
            (int(workspace_id), user["id"], (message or "")[:500], _now()),
        )
    return {"status": "pending"}


def decide_request(workspace_id: int, request_id: int, user: dict, approve: bool, role: str = "researcher") -> dict:
    kind = _workspace_kind(workspace_id)
    ctx = context(user["id"], "lab" if kind == "LAB" else "class", workspace_id)
    if "member.manage" not in ctx["capabilities"]:
        raise AccountError("Нет прав на заявки")
    with tx() as connection:
        request = connection.execute(
            "SELECT * FROM join_requests WHERE id = ? AND workspace_id = ? AND status = 'pending'",
            (int(request_id), int(workspace_id)),
        ).fetchone()
        if request is None:
            raise AccountError("Заявка не найдена")
        status = "approved" if approve else "rejected"
        connection.execute(
            "UPDATE join_requests SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?",
            (status, user["id"], _now(), int(request_id)),
        )
        if approve:
            connection.execute(
                "INSERT OR REPLACE INTO memberships(workspace_id,user_id,role,joined_at) VALUES(?,?,?,?)",
                (int(workspace_id), request["user_id"], role, _now()),
            )
    return {"status": status}


def set_member_role(workspace_id: int, user: dict, member_id: str, role: str) -> dict:
    kind = _workspace_kind(workspace_id)
    ctx = context(user["id"], "lab" if kind == "LAB" else "class", workspace_id)
    if "member.manage" not in ctx["capabilities"]:
        raise AccountError("Роли меняет руководитель")
    allowed = ("admin", "researcher", "viewer") if kind == "LAB" else ("instructor", "student")
    if role not in allowed:
        raise AccountError("Неизвестная роль")
    if member_id == user["id"]:
        raise AccountError("Свою роль сменить нельзя")
    with tx() as connection:
        owner = connection.execute(
            "SELECT owner_id FROM workspaces WHERE id = ?", (int(workspace_id),)
        ).fetchone()["owner_id"]
        if member_id == owner:
            raise AccountError("Роль руководителя не меняется")
        connection.execute(
            "UPDATE memberships SET role = ? WHERE workspace_id = ? AND user_id = ?",
            (role, int(workspace_id), member_id),
        )
    return {"user_id": member_id, "role": role}


def remove_member(workspace_id: int, user: dict, member_id: str) -> None:
    kind = _workspace_kind(workspace_id)
    ctx = context(user["id"], "lab" if kind == "LAB" else "class", workspace_id)
    if "member.manage" not in ctx["capabilities"]:
        raise AccountError("Исключает руководитель")
    if member_id == user["id"]:
        raise AccountError("Себя исключить нельзя")
    with tx() as connection:
        owner = connection.execute(
            "SELECT owner_id FROM workspaces WHERE id = ?", (int(workspace_id),)
        ).fetchone()["owner_id"]
        if member_id == owner:
            raise AccountError("Руководителя исключить нельзя")
        connection.execute(
            "DELETE FROM memberships WHERE workspace_id = ? AND user_id = ?",
            (int(workspace_id), member_id),
        )


# ------------------------------- файлы -------------------------------


def _file_payload(row: sqlite3.Row | dict, author: dict | None = None) -> dict:
    data = dict(row)
    try:
        passport = json.loads(data.get("passport") or "{}")
    except json.JSONDecodeError:
        passport = {}
    try:
        channels = json.loads(data.get("channels") or "[]")
    except json.JSONDecodeError:
        channels = []
    try:
        processing = json.loads(data.get("processing") or "{}")
    except json.JSONDecodeError:
        processing = {}
    return {
        "id": data["id"],
        "owner_id": data["owner_id"],
        "workspace_kind": data["workspace_kind"],
        "workspace_id": data.get("workspace_id"),
        "folder": data["folder"],
        "filename": data["filename"],
        "stored_name": data["stored_name"] if author else "",
        "size_bytes": data["size_bytes"],
        "rows": data["rows"],
        "cols": data["cols"],
        "channel": data["channel"],
        "channels": channels,
        "unit": data["unit"],
        "scale": data["scale"],
        "thumb": data["thumb"],
        "visibility": data["visibility"],
        "passport": passport,
        "allow_raw_download": bool(data["allow_raw_download"]),
        "allow_fork": bool(data["allow_fork"]),
        "allow_comments": bool(data["allow_comments"]),
        "forked_from": data.get("forked_from"),
        "views": int(data.get("views") or 0),
        "forks": int(data.get("forks") or 0),
        "is_template": bool(data.get("is_template")),
        "processing": processing,
        "created_at": data["created_at"],
        "updated_at": data["updated_at"],
        "author": author,
    }


def _author(connection: sqlite3.Connection, user_id: str) -> dict | None:
    row = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        return None
    data = _public_user(row)
    return {
        "id": data["id"],
        "display_name": data["display_name"],
        "avatar_initials": data["avatar_initials"],
        "orcid_id": data["orcid_id"],
        "institution": data["institution"],
        "is_verified_researcher": data["is_verified_researcher"],
    }


def add_library(user: dict, *, filename: str, stored_name: str, size_bytes: int, rows: int, cols: int,
                channel: str, channels: list, unit: str, scale: float, thumb: dict | str,
                workspace_kind: str = "personal", workspace_id: int | None = None,
                folder: str = "", visibility: str = "private", processing: dict | None = None,
                is_template: bool = False) -> dict:
    init_db()
    kind = (workspace_kind or "personal").lower()
    role_ctx = {"kind": "personal", "role": "personal", "capabilities": set(_PERSONAL)}
    if kind in ("lab", "class"):
        role_ctx = context(user["id"], kind, workspace_id)
        require_cap(role_ctx, "file.upload")
        if kind == "class" and role_ctx["role"] == "student" and visibility != "private":
            raise AccountError("Студент не публикует учебные файлы")
    thumb_text = thumb if isinstance(thumb, str) else json.dumps(thumb, ensure_ascii=False)
    now = _now()
    with tx() as connection:
        cursor = connection.execute(
            "INSERT INTO files(owner_id,workspace_kind,workspace_id,folder,filename,stored_name,size_bytes,"
            "rows,cols,channel,channels,unit,scale,thumb,visibility,processing,is_template,created_at,updated_at)"
            " VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (user["id"], kind, workspace_id, folder.strip(), filename, stored_name, int(size_bytes),
             int(rows), int(cols), channel, json.dumps(channels), unit, float(scale), thumb_text,
             "workspace" if kind != "personal" and visibility == "private" else visibility,
             json.dumps(processing or {}), 1 if is_template else 0, now, now),
        )
        file_id = cursor.lastrowid
        connection.execute(
            "INSERT INTO file_versions(file_id,version,label,pipeline,author_id,created_at) VALUES(?,?,?,?,?,?)",
            (file_id, 0, "Raw", json.dumps(processing or {}), user["id"], now),
        )
        connection.execute(
            "UPDATE users SET storage_used_bytes = storage_used_bytes + ? WHERE id = ?",
            (int(size_bytes), user["id"]),
        )
        row = connection.execute("SELECT * FROM files WHERE id = ?", (file_id,)).fetchone()
        author = _author(connection, user["id"])
    return _file_payload(row, author)


def _latest_version(connection: sqlite3.Connection, file_id: int) -> int:
    row = connection.execute(
        "SELECT COALESCE(MAX(version),0) AS v FROM file_versions WHERE file_id = ?", (int(file_id),)
    ).fetchone()
    return int(row["v"])


def _list_scope(ctx: dict, user_id: str) -> tuple[str, list]:
    """SQL-условие видимости файлов: студент CLASS не получает чужих строк."""
    kind = ctx["kind"]
    if kind == "personal":
        return "f.workspace_kind = 'personal' AND f.owner_id = ?", [user_id]
    workspace = int(ctx["workspace_id"])
    if kind == "class" and ctx["role"] == "student":
        return ("f.workspace_kind = 'class' AND f.workspace_id = ? AND (f.owner_id = ? OR f.is_template = 1)",
                [workspace, user_id])
    return "f.workspace_kind = ? AND f.workspace_id = ?", [kind, workspace]


def list_files(user: dict, kind: str = "personal", workspace_id: int | None = None,
               folder: str | None = None, scope: str = "all", query: str = "") -> list[dict]:
    init_db()
    ctx = context(user["id"], kind, workspace_id)
    where, params = _list_scope(ctx, user["id"])
    if scope == "public":
        where += " AND f.visibility = 'public'"
    elif scope == "forks":
        where += " AND f.forked_from IS NOT NULL"
    if folder is not None:
        where += " AND f.folder = ?"
        params.append(folder)
    if query:
        where += " AND (f.filename LIKE ? OR f.passport LIKE ?)"
        params.extend([f"%{query}%", f"%{query}%"])
    with db() as connection:
        rows = connection.execute(
            f"SELECT f.* FROM files f WHERE {where} ORDER BY f.updated_at DESC", params
        ).fetchall()
        authors = {row["owner_id"]: _author(connection, row["owner_id"]) for row in rows}
        pins = {
            row["file_id"]: row["n"]
            for row in connection.execute(
                "SELECT file_id, COUNT(*) AS n FROM pins GROUP BY file_id"
            ).fetchall()
        }
        versions = {
            row["file_id"]: row["v"]
            for row in connection.execute(
                "SELECT file_id, MAX(version) AS v FROM file_versions GROUP BY file_id"
            ).fetchall()
        }
        submissions = {
            row["file_id"]: row["status"]
            for row in connection.execute(
                "SELECT file_id, status FROM submissions WHERE file_id IS NOT NULL"
            ).fetchall()
        }
    items = []
    for row in rows:
        item = _file_payload(row, authors.get(row["owner_id"]))
        item["version"] = int(versions.get(row["id"], 0))
        item["pins_count"] = int(pins.get(row["id"], 0))
        item["submission_state"] = submissions.get(row["id"], "")
        items.append(item)
    return items


def get_file(file_id: int, user: dict | None, *, public_only: bool = False) -> dict:
    init_db()
    with db() as connection:
        row = connection.execute("SELECT * FROM files WHERE id = ?", (int(file_id),)).fetchone()
    if row is None:
        raise AccountError("Файл не найден")
    if public_only or row["visibility"] == "public":
        if row["visibility"] != "public":
            raise AccountError("Файл не опубликован")
        with db() as connection:
            author = _author(connection, row["owner_id"])
        payload = _file_payload(row, author)
        payload["version"] = _latest_version(db(), row["id"])
        return payload
    if not user:
        raise AccountError("Нужен вход в аккаунт")
    kind = row["workspace_kind"]
    if kind == "personal":
        if row["owner_id"] != user["id"]:
            raise AccountError("Нет доступа к файлу")
    else:
        ctx = context(user["id"], kind, row["workspace_id"])
        require_cap(ctx, "file.read")
        if kind == "class" and ctx["role"] == "student" and row["owner_id"] != user["id"] and not row["is_template"]:
            raise AccountError("Нет доступа к файлу")
    with db() as connection:
        author = _author(connection, row["owner_id"])
        payload = _file_payload(row, author)
        payload["version"] = _latest_version(connection, row["id"])
    return payload


def can_edit(file_row: sqlite3.Row | dict, user: dict) -> bool:
    kind = file_row["workspace_kind"]
    if kind == "personal":
        return file_row["owner_id"] == user["id"]
    ctx = context(user["id"], kind, file_row["workspace_id"])
    if kind == "class":
        if ctx["role"] == "student":
            return file_row["owner_id"] == user["id"]
        return "file.update" in ctx["capabilities"]
    if "file.update" not in ctx["capabilities"]:
        return False
    return ctx["role"] in ("owner", "admin", "researcher")


def move_file(file_id: int, user: dict, folder: str) -> dict:
    row = _file_row(file_id)
    if not can_edit(row, user):
        raise AccountError("Нет прав на перемещение")
    with tx() as connection:
        connection.execute(
            "UPDATE files SET folder = ?, updated_at = ? WHERE id = ?",
            (folder.strip(), _now(), int(file_id)),
        )
        updated = connection.execute("SELECT * FROM files WHERE id = ?", (int(file_id),)).fetchone()
    return _file_payload(updated)


def _file_row(file_id: int) -> sqlite3.Row:
    with db() as connection:
        row = connection.execute("SELECT * FROM files WHERE id = ?", (int(file_id),)).fetchone()
    if row is None:
        raise AccountError("Файл не найден")
    return row


def delete_file(file_id: int, user: dict) -> str:
    row = _file_row(file_id)
    if not can_edit(row, user):
        raise AccountError("Нет прав на удаление")
    if row["workspace_kind"] == "class" and context(user["id"], "class", row["workspace_id"])["role"] == "student":
        submission = _submission_for_file(file_id)
        if submission and submission["status"] == "submitted":
            raise AccountError("Работа на проверке — удаление закрыто")
    with tx() as connection:
        connection.execute("DELETE FROM files WHERE id = ?", (int(file_id),))
        connection.execute(
            "UPDATE users SET storage_used_bytes = MAX(0, storage_used_bytes - ?) WHERE id = ?",
            (int(row["size_bytes"]), row["owner_id"]),
        )
    return row["stored_name"]


def publish_file(file_id: int, user: dict, passport: dict, allow_raw_download: bool,
                 allow_fork: bool, allow_comments: bool) -> dict:
    row = _file_row(file_id)
    if row["workspace_kind"] == "class":
        raise AccountError("Учебные файлы не публикуются в сеть")
    if not can_edit(row, user):
        raise AccountError("Нет прав на публикацию")
    if row["workspace_kind"] == "lab":
        ctx = context(user["id"], "lab", row["workspace_id"])
        if ctx["role"] not in ("owner", "admin"):
            raise AccountError("Публикацию лаборатории подтверждает руководитель")
    missing = []
    for field in PASSPORT_FIELDS:
        value = passport.get(field)
        if not isinstance(value, str) or not value.strip():
            missing.append(field)
    if passport.get("medium") not in MEDIA:
        missing.append("medium")
    if passport.get("license") not in LICENSES:
        missing.append("license")
    if missing:
        raise AccountError("Заполните паспорт: " + ", ".join(sorted(set(missing))))
    clean = {key: str(passport.get(key, "")).strip() for key in PASSPORT_FIELDS}
    with tx() as connection:
        connection.execute(
            "UPDATE files SET visibility = 'public', passport = ?, allow_raw_download = ?,"
            " allow_fork = ?, allow_comments = ?, updated_at = ? WHERE id = ?",
            (json.dumps(clean, ensure_ascii=False), 1 if allow_raw_download else 0,
             1 if allow_fork else 0, 1 if allow_comments else 0, _now(), int(file_id)),
        )
        updated = connection.execute("SELECT * FROM files WHERE id = ?", (int(file_id),)).fetchone()
    _audit(user["id"], "file.publish", "file", str(file_id), {"license": clean["license"]})
    return _file_payload(updated)


def unpublish_file(file_id: int, user: dict) -> dict:
    row = _file_row(file_id)
    if not can_edit(row, user):
        raise AccountError("Нет прав на снятие публикации")
    with tx() as connection:
        connection.execute(
            "UPDATE files SET visibility = ?, updated_at = ? WHERE id = ?",
            ("workspace" if row["workspace_kind"] != "personal" else "private", _now(), int(file_id)),
        )
        updated = connection.execute("SELECT * FROM files WHERE id = ?", (int(file_id),)).fetchone()
    return _file_payload(updated)


def fork_file(file_id: int, user: dict, target_kind: str = "personal", target_workspace: int | None = None,
              folder: str = "") -> dict:
    source = _file_row(file_id)
    if source["visibility"] != "public":
        raise AccountError("Клонировать можно только опубликованный файл")
    if not source["allow_fork"]:
        raise AccountError("Автор запретил клонирование")
    kind = (target_kind or "personal").lower()
    if kind == "personal":
        target_workspace = None
    else:
        ctx = context(user["id"], kind, target_workspace)
        require_cap(ctx, "file.fork")
    stored = f"{uuid.uuid4().hex}.spm"
    source_path = LIBRARY_DIR / source["stored_name"]
    if not source_path.is_file():
        raise AccountError("Исходник потерян на диске")
    LIBRARY_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source_path, LIBRARY_DIR / stored)
    now = _now()
    with tx() as connection:
        cursor = connection.execute(
            "INSERT INTO files(owner_id,workspace_kind,workspace_id,folder,filename,stored_name,size_bytes,"
            "rows,cols,channel,channels,unit,scale,thumb,visibility,passport,allow_raw_download,"
            "allow_fork,allow_comments,forked_from,processing,created_at,updated_at)"
            " VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (user["id"], kind, target_workspace, folder.strip(), source["filename"], stored,
             source["size_bytes"], source["rows"], source["cols"], source["channel"], source["channels"],
             source["unit"], source["scale"], source["thumb"], "workspace" if kind != "personal" else "private",
             source["passport"], 0, 1, source["allow_comments"], source["id"], "{}", now, now),
        )
        copy_id = cursor.lastrowid
        connection.execute(
            "INSERT INTO file_versions(file_id,version,label,pipeline,author_id,created_at) VALUES(?,?,?,?,?,?)",
            (copy_id, 0, "Raw", "{}", user["id"], now),
        )
        connection.execute("UPDATE files SET forks = forks + 1 WHERE id = ?", (source["id"],))
        connection.execute(
            "UPDATE users SET storage_used_bytes = storage_used_bytes + ? WHERE id = ?",
            (int(source["size_bytes"]), user["id"]),
        )
        row = connection.execute("SELECT * FROM files WHERE id = ?", (copy_id,)).fetchone()
    return _file_payload(row)


def increment_views(file_id: int) -> None:
    try:
        with tx() as connection:
            connection.execute("UPDATE files SET views = views + 1 WHERE id = ?", (int(file_id),))
    except Exception:
        pass


# ------------------------------- версии -------------------------------


def list_versions(file_id: int, user: dict) -> list[dict]:
    get_file(file_id, user, public_only=not bool(user))
    with db() as connection:
        rows = connection.execute(
            "SELECT v.*, u.display_name FROM file_versions v LEFT JOIN users u ON u.id = v.author_id"
            " WHERE v.file_id = ? ORDER BY v.version",
            (int(file_id),),
        ).fetchall()
    return [
        {
            "id": row["id"],
            "version": row["version"],
            "label": row["label"],
            "pipeline": json.loads(row["pipeline"] or "{}"),
            "author_id": row["author_id"],
            "author_name": row["display_name"] or "",
            "created_at": row["created_at"],
        }
        for row in rows
    ]


def add_version(file_id: int, user: dict, label: str, pipeline: dict) -> dict:
    row = _file_row(file_id)
    if not can_edit(row, user):
        raise AccountError("Нет прав на новую версию")
    if row["workspace_kind"] == "class":
        submission = _submission_for_file(file_id)
        if submission and submission["status"] == "submitted":
            raise AccountError("Работа на проверке — редактирование закрыто")
    with tx() as connection:
        version = _latest_version(connection, file_id) + 1
        connection.execute(
            "INSERT INTO file_versions(file_id,version,label,pipeline,author_id,created_at) VALUES(?,?,?,?,?,?)",
            (int(file_id), version, (label or f"v.{version}")[:80], json.dumps(pipeline or {}),
             user["id"], _now()),
        )
        connection.execute(
            "UPDATE files SET processing = ?, updated_at = ? WHERE id = ?",
            (json.dumps(pipeline or {}), _now(), int(file_id)),
        )
    return {"version": version}


# -------------------------------- пины --------------------------------


def list_pins(file_id: int, user: dict | None) -> list[dict]:
    record = get_file(file_id, user, public_only=not bool(user))
    if record["visibility"] == "public" and not record["allow_comments"]:
        return []
    with db() as connection:
        rows = connection.execute(
            "SELECT p.*, u.display_name FROM pins p LEFT JOIN users u ON u.id = p.author_id"
            " WHERE p.file_id = ? ORDER BY p.created_at",
            (int(file_id),),
        ).fetchall()
    return [
        {
            "id": row["id"],
            "file_id": row["file_id"],
            "version": row["version"],
            "x": row["x"], "y": row["y"], "z": row["z"],
            "camera": json.loads(row["camera"] or "{}"),
            "title": row["title"],
            "body": row["body"],
            "author_id": row["author_id"],
            "author_name": row["display_name"] or "",
            "resolved": bool(row["resolved"]),
            "created_at": row["created_at"],
        }
        for row in rows
    ]


def add_pin(file_id: int, user: dict, x: float, y: float, z: float, title: str,
            body: str = "", version: int = 0, camera: dict | None = None) -> dict:
    record = get_file(file_id, user)
    if record["visibility"] == "public" and not record["allow_comments"]:
        raise AccountError("Комментарии к файлу отключены")
    if not title.strip():
        raise AccountError("Укажите заголовок метки")
    with tx() as connection:
        cursor = connection.execute(
            "INSERT INTO pins(file_id,version,x,y,z,camera,title,body,author_id,created_at)"
            " VALUES(?,?,?,?,?,?,?,?,?,?)",
            (int(file_id), int(version), float(x), float(y), float(z),
             json.dumps(camera or {}), title.strip()[:160], body.strip()[:2000], user["id"], _now()),
        )
        row = connection.execute("SELECT * FROM pins WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return {
        "id": row["id"], "file_id": row["file_id"], "version": row["version"],
        "x": row["x"], "y": row["y"], "z": row["z"],
        "camera": json.loads(row["camera"] or "{}"), "title": row["title"], "body": row["body"],
        "author_id": row["author_id"], "author_name": user["display_name"],
        "resolved": False, "created_at": row["created_at"],
    }


def update_pin(pin_id: int, user: dict, **fields) -> dict:
    with db() as connection:
        row = connection.execute("SELECT * FROM pins WHERE id = ?", (int(pin_id),)).fetchone()
    if row is None:
        raise AccountError("Метка не найдена")
    record = _file_row(row["file_id"])
    if row["author_id"] != user["id"] and not can_edit(record, user):
        raise AccountError("Нет прав на метку")
    values = {key: fields[key] for key in ("title", "body", "resolved") if fields.get(key) is not None}
    if "resolved" in values:
        values["resolved"] = 1 if values["resolved"] else 0
    if not values:
        raise AccountError("Нет изменений")
    columns = ", ".join(f"{key} = ?" for key in values)
    with tx() as connection:
        connection.execute(f"UPDATE pins SET {columns} WHERE id = ?", (*values.values(), int(pin_id)))
    return {"success": True}


def delete_pin(pin_id: int, user: dict) -> None:
    with db() as connection:
        row = connection.execute("SELECT * FROM pins WHERE id = ?", (int(pin_id),)).fetchone()
    if row is None:
        return
    record = _file_row(row["file_id"])
    if row["author_id"] != user["id"] and not can_edit(record, user):
        raise AccountError("Нет прав на метку")
    with tx() as connection:
        connection.execute("DELETE FROM pins WHERE id = ?", (int(pin_id),))


# ---------------------------- публичный каталог ----------------------------


def public_files(query: str = "", medium: str = "", verified: bool = False,
                 raw_only: bool = False, scan_mode: str = "") -> list[dict]:
    init_db()
    where = ["f.visibility = 'public'"]
    params: list = []
    if query:
        where.append("(f.passport LIKE ? OR f.filename LIKE ? OR u.display_name LIKE ? OR u.orcid_id LIKE ?)")
        params.extend([f"%{query}%"] * 4)
    if medium:
        where.append("json_extract(f.passport, '$.medium') = ?")
        params.append(medium)
    if scan_mode:
        where.append("json_extract(f.passport, '$.scan_mode') LIKE ?")
        params.append(f"%{scan_mode}%")
    if verified:
        where.append("u.is_verified_researcher = 1")
    if raw_only:
        where.append("f.allow_raw_download = 1")
    with db() as connection:
        rows = connection.execute(
            "SELECT f.*, u.display_name, u.orcid_id, u.institution, u.is_verified_researcher, u.avatar_initials"
            " FROM files f JOIN users u ON u.id = f.owner_id WHERE " + " AND ".join(where) +
            " ORDER BY f.updated_at DESC LIMIT 200",
            params,
        ).fetchall()
    items = []
    for row in rows:
        item = _file_payload(row)
        item["author"] = {
            "id": row["owner_id"], "display_name": row["display_name"],
            "orcid_id": row["orcid_id"] or "", "institution": row["institution"] or "",
            "is_verified_researcher": bool(row["is_verified_researcher"]),
            "avatar_initials": row["avatar_initials"],
        }
        items.append(item)
    return items


# ------------------------------- коллекции -------------------------------


def list_collections(user: dict | None, public: bool = False) -> list[dict]:
    init_db()
    with db() as connection:
        if public:
            rows = connection.execute(
                "SELECT c.*, u.display_name, COUNT(ci.file_id) AS n FROM collections c"
                " JOIN users u ON u.id = c.owner_id LEFT JOIN collection_items ci ON ci.collection_id = c.id"
                " WHERE c.is_public = 1 GROUP BY c.id ORDER BY c.created_at DESC",
            ).fetchall()
        elif user:
            rows = connection.execute(
                "SELECT c.*, u.display_name, COUNT(ci.file_id) AS n FROM collections c"
                " JOIN users u ON u.id = c.owner_id LEFT JOIN collection_items ci ON ci.collection_id = c.id"
                " WHERE c.owner_id = ? GROUP BY c.id ORDER BY c.created_at DESC",
                (user["id"],),
            ).fetchall()
        else:
            rows = []
    return [
        {
            "id": row["id"], "title": row["title"], "description": row["description"],
            "is_public": bool(row["is_public"]), "owner_id": row["owner_id"],
            "owner_name": row["display_name"], "items": int(row["n"]), "created_at": row["created_at"],
        }
        for row in rows
    ]


def create_collection(user: dict, title: str, description: str = "", is_public: bool = False) -> dict:
    if len((title or "").strip()) < 2:
        raise AccountError("Название коллекции короче двух символов")
    with tx() as connection:
        cursor = connection.execute(
            "INSERT INTO collections(owner_id,title,description,is_public,created_at) VALUES(?,?,?,?,?)",
            (user["id"], title.strip(), (description or "")[:1000], 1 if is_public else 0, _now()),
        )
        collection_id = cursor.lastrowid
    return {"id": collection_id, "title": title.strip(), "description": description,
            "is_public": bool(is_public), "items": 0}


def add_collection_item(collection_id: int, user: dict, file_id: int) -> dict:
    with db() as connection:
        collection = connection.execute(
            "SELECT * FROM collections WHERE id = ?", (int(collection_id),)
        ).fetchone()
    if collection is None or collection["owner_id"] != user["id"]:
        raise AccountError("Коллекция не найдена")
    record = get_file(file_id, user, public_only=True)
    with tx() as connection:
        connection.execute(
            "INSERT OR IGNORE INTO collection_items(collection_id,file_id,added_at) VALUES(?,?,?)",
            (int(collection_id), int(file_id), _now()),
        )
    return {"collection_id": int(collection_id), "file_id": record["id"]}


def remove_collection_item(collection_id: int, user: dict, file_id: int) -> None:
    with db() as connection:
        collection = connection.execute(
            "SELECT * FROM collections WHERE id = ?", (int(collection_id),)
        ).fetchone()
    if collection is None or collection["owner_id"] != user["id"]:
        raise AccountError("Коллекция не найдена")
    with tx() as connection:
        connection.execute(
            "DELETE FROM collection_items WHERE collection_id = ? AND file_id = ?",
            (int(collection_id), int(file_id)),
        )


def collection_files(collection_id: int, user: dict | None) -> list[dict]:
    with db() as connection:
        collection = connection.execute(
            "SELECT * FROM collections WHERE id = ?", (int(collection_id),)
        ).fetchone()
        if collection is None:
            raise AccountError("Коллекция не найдена")
        if not collection["is_public"] and (not user or collection["owner_id"] != user["id"]):
            raise AccountError("Коллекция закрыта")
        rows = connection.execute(
            "SELECT f.* FROM collection_items ci JOIN files f ON f.id = ci.file_id"
            " WHERE ci.collection_id = ? AND f.visibility = 'public' ORDER BY ci.added_at DESC",
            (int(collection_id),),
        ).fetchall()
    return [_file_payload(row) for row in rows]


# ------------------------------- учебный класс -------------------------------


def list_assessments(workspace_id: int) -> list[dict]:
    with db() as connection:
        rows = connection.execute(
            "SELECT * FROM assessments WHERE workspace_id = ? ORDER BY created_at DESC",
            (int(workspace_id),),
        ).fetchall()
    return [
        {
            "id": row["id"], "workspace_id": row["workspace_id"], "title": row["title"],
            "description": row["description"], "template_file_id": row["template_file_id"],
            "ground_truth": json.loads(row["ground_truth"] or "{}"),
            "tolerance_pct": row["tolerance_pct"], "deadline": row["deadline"],
            "created_at": row["created_at"],
        }
        for row in rows
    ]


def create_assessment(workspace_id: int, user: dict, title: str, description: str = "",
                      template_file_id: int | None = None, ground_truth: dict | None = None,
                      tolerance_pct: float = 5, deadline: str = "") -> dict:
    ctx = context(user["id"], "class", workspace_id)
    if "assessment.manage" not in ctx["capabilities"]:
        raise AccountError("Задания создаёт преподаватель")
    if len((title or "").strip()) < 2:
        raise AccountError("Название задания короче двух символов")
    with tx() as connection:
        cursor = connection.execute(
            "INSERT INTO assessments(workspace_id,title,description,template_file_id,ground_truth,"
            "tolerance_pct,deadline,created_at) VALUES(?,?,?,?,?,?,?,?)",
            (int(workspace_id), title.strip(), (description or "")[:4000], template_file_id,
             json.dumps(ground_truth or {}), float(tolerance_pct or 5), deadline or "", _now()),
        )
        assessment_id = cursor.lastrowid
    _audit(user["id"], "assessment.create", "assessment", str(assessment_id))
    return {"id": assessment_id, "title": title.strip()}


def _submission_for_file(file_id: int) -> sqlite3.Row | None:
    with db() as connection:
        return connection.execute(
            "SELECT * FROM submissions WHERE file_id = ? ORDER BY id DESC LIMIT 1", (int(file_id),)
        ).fetchone()


def student_assessments(user: dict, workspace_id: int | None = None) -> dict:
    init_db()
    where = "1=1"
    params: list = [user["id"]]
    if workspace_id:
        where = "a.workspace_id = ?"
        params = [int(workspace_id), user["id"]]
    with db() as connection:
        rows = connection.execute(
            "SELECT a.*, w.name AS workspace_name, s.id AS submission_id, s.status AS submission_status,"
            " s.grade, s.feedback, s.deviation, s.file_id AS submission_file_id"
            " FROM assessments a JOIN workspaces w ON w.id = a.workspace_id"
            " LEFT JOIN submissions s ON s.assessment_id = a.id AND s.student_id = ?"
            f" WHERE {where} ORDER BY a.created_at DESC",
            params,
        ).fetchall()
    return {
        "tasks": [
            {
                "id": row["id"], "workspace_id": row["workspace_id"], "workspace_name": row["workspace_name"],
                "title": row["title"], "description": row["description"],
                "template_file_id": row["template_file_id"], "ground_truth": json.loads(row["ground_truth"] or "{}"),
                "tolerance_pct": row["tolerance_pct"], "deadline": row["deadline"],
                "submission": None if row["submission_id"] is None else {
                    "id": row["submission_id"], "status": row["submission_status"], "grade": row["grade"],
                    "feedback": row["feedback"], "deviation": json.loads(row["deviation"] or "{}"),
                    "file_id": row["submission_file_id"],
                },
            }
            for row in rows
        ]
    }


def submit_work(assessment_id: int, user: dict, file_id: int, measurements: dict) -> dict:
    with db() as connection:
        assessment = connection.execute(
            "SELECT * FROM assessments WHERE id = ?", (int(assessment_id),)
        ).fetchone()
    if assessment is None:
        raise AccountError("Задание не найдено")
    ctx = context(user["id"], "class", assessment["workspace_id"])
    if ctx["role"] != "student":
        raise AccountError("Сдаёт работу студент")
    record = get_file(file_id, user)
    if record["workspace_kind"] != "class" or record["workspace_id"] != assessment["workspace_id"]:
        raise AccountError("Файл из другого класса")
    truth = json.loads(assessment["ground_truth"] or "{}")
    tolerance = float(assessment["tolerance_pct"] or 5)
    deviation = {}
    for key, expected in truth.items():
        try:
            actual = float(measurements.get(key))
            expected = float(expected)
        except (TypeError, ValueError):
            continue
        if expected == 0:
            continue
        delta = (actual - expected) / abs(expected) * 100
        deviation[key] = {"expected": expected, "actual": actual, "delta_pct": round(delta, 2),
                          "ok": abs(delta) <= tolerance}
    with tx() as connection:
        existing = connection.execute(
            "SELECT id FROM submissions WHERE assessment_id = ? AND student_id = ?",
            (int(assessment_id), user["id"]),
        ).fetchone()
        if existing:
            connection.execute(
                "UPDATE submissions SET file_id = ?, measurements = ?, deviation = ?, status = 'submitted',"
                " submitted_at = ?, reviewed_at = '', grade = NULL, feedback = '' WHERE id = ?",
                (int(file_id), json.dumps(measurements), json.dumps(deviation), _now(), existing["id"]),
            )
            submission_id = existing["id"]
        else:
            cursor = connection.execute(
                "INSERT INTO submissions(assessment_id,student_id,file_id,measurements,deviation,status,"
                "submitted_at) VALUES(?,?,?,?,?,'submitted',?)",
                (int(assessment_id), user["id"], int(file_id), json.dumps(measurements),
                 json.dumps(deviation), _now()),
            )
            submission_id = cursor.lastrowid
    return {"submission_id": submission_id, "deviation": deviation}


def review_submission(submission_id: int, user: dict, status: str, grade: float | None = None,
                      feedback: str = "") -> dict:
    with db() as connection:
        submission = connection.execute(
            "SELECT s.*, a.workspace_id FROM submissions s JOIN assessments a ON a.id = s.assessment_id"
            " WHERE s.id = ?", (int(submission_id),)
        ).fetchone()
    if submission is None:
        raise AccountError("Работа не найдена")
    ctx = context(user["id"], "class", submission["workspace_id"])
    if "assessment.grade" not in ctx["capabilities"]:
        raise AccountError("Проверяет преподаватель")
    if status not in ("accepted", "revision"):
        raise AccountError("Статус: accepted или revision")
    with tx() as connection:
        connection.execute(
            "UPDATE submissions SET status = ?, grade = ?, feedback = ?, reviewed_at = ? WHERE id = ?",
            (status, grade, (feedback or "")[:2000], _now(), int(submission_id)),
        )
    return {"status": status}


def submissions_for(workspace_id: int, user: dict) -> list[dict]:
    ctx = context(user["id"], "class", workspace_id)
    if "assessment.grade" not in ctx["capabilities"]:
        raise AccountError("Список работ видит преподаватель")
    with db() as connection:
        rows = connection.execute(
            "SELECT s.*, a.title, u.display_name FROM submissions s"
            " JOIN assessments a ON a.id = s.assessment_id LEFT JOIN users u ON u.id = s.student_id"
            " WHERE a.workspace_id = ? ORDER BY s.submitted_at DESC",
            (int(workspace_id),),
        ).fetchall()
    return [
        {
            "id": row["id"], "assessment_id": row["assessment_id"], "title": row["title"],
            "student_id": row["student_id"], "student_name": row["display_name"] or "",
            "file_id": row["file_id"], "status": row["status"], "grade": row["grade"],
            "feedback": row["feedback"], "deviation": json.loads(row["deviation"] or "{}"),
            "submitted_at": row["submitted_at"], "reviewed_at": row["reviewed_at"],
        }
        for row in rows
    ]


# ------------------------------- профиль -------------------------------


def public_researcher(user_id: str) -> dict:
    init_db()
    with db() as connection:
        row = connection.execute("SELECT * FROM users WHERE id = ?", (str(user_id),)).fetchone()
        if row is None:
            raise AccountError("Исследователь не найден")
        workspaces = connection.execute(
            "SELECT w.id, w.kind, w.name FROM workspaces w JOIN memberships m ON m.workspace_id = w.id"
            " WHERE m.user_id = ? AND w.deleted_at = '' AND w.is_public = 1",
            (str(user_id),),
        ).fetchall()
    data = _public_user(row)
    return {
        "id": data["id"], "display_name": data["display_name"], "orcid_id": data["orcid_id"],
        "institution": data["institution"], "is_verified_researcher": data["is_verified_researcher"],
        "bio": data["bio"], "workspaces": [dict(item) for item in workspaces],
        "files": public_files(query=data["display_name"]),
    }
