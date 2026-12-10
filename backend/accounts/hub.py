"""Научно-образовательный хаб: пространства, контекстные права, версии, публикации.

Модель в одном месте:

* **Аккаунт** — глобальный. Глобальная роль ``users.role`` больше ничего не
  разрешает: она осталась только для старых панелей. Права считаются от
  контекста (``personal`` / ``lab`` / ``class`` / ``public`` / ``guest``).
* **Пространство** — строка таблицы ``classes`` с ``group_type``: ``LAB``
  (лаборатория) или ``CLASS`` (учебный класс). Личное пространство не хранится
  в базе: это файлы с ``workspace_kind = 'personal'``.
* **Файл** — строка ``library`` с ``workspace_kind`` / ``workspace_id`` и
  ``visibility`` (``private`` / ``workspace`` / ``public``). Исходник неизменяем,
  обработка хранится слоями в ``file_versions``.
* **Публикация** — переход ``visibility = 'public'`` только с паспортом данных
  и тремя флагами приватности.

Таблицы и колонки добавляются в существующую SQLite-базу: данные прошлой версии
не теряются, старые файлы получают ``personal`` / ``private``.
"""

from __future__ import annotations

import json
import re
import secrets
import shutil
import sqlite3
import threading
import uuid
from datetime import datetime, timedelta, timezone

from backend.accounts.store import (
    AccountError,
    LIBRARY_DIR,
    _audit,
    _hash_token,
    _library_row,
    _now,
    db,
    notify,
)
from backend.config import APP_VERSION

# ------------------------------- константы -------------------------------

CONTEXTS = ("guest", "personal", "lab", "class", "public")
WORKSPACE_KINDS = ("LAB", "CLASS")
VISIBILITIES = ("private", "workspace", "public")
MEDIA = ("air", "liquid", "vacuum")
LICENSES = ("CC BY 4.0", "CC BY-NC 4.0", "CC BY-SA 4.0", "CC0 1.0", "all-rights-reserved")

CAPABILITIES = (
    "file.read",
    "file.upload",
    "file.update",
    "file.delete",
    "file.move",
    "file.publish",
    "file.fork",
    "file.download_raw",
    "version.read",
    "version.write",
    "member.read",
    "member.invite",
    "member.remove",
    "member.role",
    "workspace.settings",
    "workspace.delete",
    "workspace.archive",
    "workspace.audit",
    "assessment.manage",
    "assessment.submit",
    "assessment.grade",
    "comment.read",
    "comment.write",
    "collection.create",
)

_PERSONAL = {
    "file.read",
    "file.upload",
    "file.update",
    "file.delete",
    "file.move",
    "file.publish",
    "file.fork",
    "file.download_raw",
    "version.read",
    "version.write",
    "comment.read",
    "comment.write",
    "collection.create",
}

# Матрица «роль в пространстве → возможности». Проверка идёт по ней, а не по
# глобальной роли аккаунта. Область видимости файлов (свои/все) проверяется
# отдельно в запросах: у студента CLASS нет чужой строки в списке.
ROLE_MATRIX: dict[str, set[str]] = {
    "owner": _PERSONAL | {
        "member.read",
        "member.invite",
        "member.remove",
        "member.role",
        "workspace.settings",
        "workspace.delete",
        "workspace.archive",
        "workspace.audit",
        "comment.read",
        "comment.write",
    },
    "researcher": _PERSONAL | {"member.read", "comment.read", "comment.write"},
    "viewer": {"file.read", "file.download_raw", "version.read", "member.read", "comment.read"},
    "instructor": _PERSONAL | {
        "member.read",
        "member.invite",
        "member.remove",
        "member.role",
        "workspace.settings",
        "workspace.archive",
        "workspace.audit",
        "assessment.manage",
        "assessment.grade",
        "comment.read",
        "comment.write",
    },
    "student": {
        "file.read",
        "file.upload",
        "file.update",
        "file.delete",
        "file.move",
        "file.fork",
        "file.download_raw",
        "version.read",
        "version.write",
        "assessment.submit",
        "comment.read",
        "comment.write",
        "collection.create",
    },
    "guest": {"file.read", "comment.read"},
    "public": {"file.read", "comment.read", "file.download_raw", "file.fork", "collection.create"},
}

ROLE_TITLES = {
    "owner": "Владелец",
    "researcher": "Исследователь",
    "viewer": "Наблюдатель",
    "instructor": "Преподаватель",
    "student": "Студент",
    "guest": "Гость",
    "public": "Публичный доступ",
}

ORCID_RE = re.compile(r"^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")
ACADEMIC_DOMAINS = (".edu", ".ac.", ".uni-", ".univers", ".institute", ".science", ".ras.ru")

_init_lock = threading.Lock()
_initialized = False

SCHEMA = """
CREATE TABLE IF NOT EXISTS file_versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    library_id INTEGER NOT NULL REFERENCES library(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    params TEXT NOT NULL DEFAULT '{}',
    note TEXT DEFAULT '',
    author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    UNIQUE (library_id, version)
);

CREATE TABLE IF NOT EXISTS workspace_invites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'researcher',
    token_hash TEXT NOT NULL UNIQUE,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    max_uses INTEGER NOT NULL DEFAULT 1,
    uses INTEGER NOT NULL DEFAULT 0,
    revoked_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS join_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL,
    decided_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    decided_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    is_public INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS collection_items (
    collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    library_id INTEGER NOT NULL REFERENCES library(id) ON DELETE CASCADE,
    position INTEGER NOT NULL DEFAULT 0,
    added_at TEXT NOT NULL,
    PRIMARY KEY (collection_id, library_id)
);

CREATE INDEX IF NOT EXISTS idx_versions_library ON file_versions(library_id, version);
CREATE INDEX IF NOT EXISTS idx_invites_class ON workspace_invites(class_id);
CREATE INDEX IF NOT EXISTS idx_invites_token ON workspace_invites(token_hash);
CREATE INDEX IF NOT EXISTS idx_requests_class ON join_requests(class_id, status);
CREATE INDEX IF NOT EXISTS idx_collections_owner ON collections(owner_id);
CREATE INDEX IF NOT EXISTS idx_collection_items ON collection_items(library_id);
"""

USER_COLUMNS = (
    ("orcid", "TEXT DEFAULT ''"),
    ("orcid_verified", "INTEGER NOT NULL DEFAULT 0"),
    ("affiliation", "TEXT DEFAULT ''"),
    ("research_interests", "TEXT DEFAULT ''"),
    ("is_verified_researcher", "INTEGER NOT NULL DEFAULT 0"),
    ("profile_public", "INTEGER NOT NULL DEFAULT 1"),
)

CLASS_COLUMNS = (
    ("group_type", "TEXT DEFAULT 'CLASS'"),
    ("join_policy", "TEXT DEFAULT 'code'"),
    ("student_isolation", "INTEGER NOT NULL DEFAULT 1"),
    ("allow_member_fork", "INTEGER NOT NULL DEFAULT 1"),
    ("is_public", "INTEGER NOT NULL DEFAULT 0"),
)

LIBRARY_COLUMNS = (
    ("workspace_kind", "TEXT DEFAULT 'personal'"),
    ("workspace_id", "INTEGER NOT NULL DEFAULT 0"),
    ("visibility", "TEXT DEFAULT 'private'"),
    ("public_title", "TEXT DEFAULT ''"),
    ("public_description", "TEXT DEFAULT ''"),
    ("material", "TEXT DEFAULT ''"),
    ("medium", "TEXT DEFAULT ''"),
    ("probe_type", "TEXT DEFAULT ''"),
    ("license", "TEXT DEFAULT ''"),
    ("allow_raw_download", "INTEGER NOT NULL DEFAULT 0"),
    ("allow_fork", "INTEGER NOT NULL DEFAULT 1"),
    ("allow_comments", "INTEGER NOT NULL DEFAULT 1"),
    ("forked_from", "INTEGER"),
    ("published_at", "TEXT DEFAULT ''"),
    ("views", "INTEGER NOT NULL DEFAULT 0"),
    ("forks", "INTEGER NOT NULL DEFAULT 0"),
    ("processing", "TEXT DEFAULT '[]'"),
)

ANNOTATION_COLUMNS = (
    ("z", "REAL"),
    ("xyz_unit", "TEXT DEFAULT ''"),
    ("visibility", "TEXT DEFAULT 'workspace'"),
)


def _add_columns(connection: sqlite3.Connection, table: str, columns) -> None:
    for name, decl in columns:
        try:
            connection.execute(f"ALTER TABLE {table} ADD COLUMN {name} {decl}")
        except sqlite3.OperationalError:
            pass  # колонка уже есть


def ensure_schema() -> None:
    global _initialized
    with _init_lock:
        if _initialized:
            return
        with db() as connection:
            connection.executescript(SCHEMA)
            _add_columns(connection, "users", USER_COLUMNS)
            _add_columns(connection, "classes", CLASS_COLUMNS)
            _add_columns(connection, "library", LIBRARY_COLUMNS)
            _add_columns(connection, "annotations", ANNOTATION_COLUMNS)
            # Старые данные: публичные файлы уже были видны всем.
            connection.execute(
                "UPDATE library SET visibility = 'public' WHERE is_public = 1 AND visibility = 'private'"
            )
            # Тип группы выводим из прежнего kind класса.
            connection.execute(
                "UPDATE classes SET group_type = 'LAB' WHERE kind = 'research' AND group_type = 'CLASS'"
            )
        _initialized = True


ensure_schema()


# ------------------------------- помощники -------------------------------


def _row_get(row, key, default=None):
    try:
        return row[key]
    except (KeyError, IndexError, TypeError):
        return default


def _clean(value, limit: int = 200) -> str:
    return (value or "").strip()[:limit]


def is_verified_email(email: str) -> bool:
    email = (email or "").lower()
    return any(marker in email for marker in ACADEMIC_DOMAINS)


def refresh_verification(user_id: int) -> bool:
    """Флаг подтверждённого исследователя: ORCID или академический домен."""
    with db() as connection:
        row = connection.execute(
            "SELECT email, orcid, orcid_verified FROM users WHERE id = ?", (int(user_id),)
        ).fetchone()
        if row is None:
            return False
        verified = bool(int(_row_get(row, "orcid_verified", 0) or 0)) or is_verified_email(row["email"])
        connection.execute(
            "UPDATE users SET is_verified_researcher = ? WHERE id = ?",
            (1 if verified else 0, int(user_id)),
        )
    return verified


def class_row(class_id: int) -> dict | None:
    with db() as connection:
        row = connection.execute("SELECT * FROM classes WHERE id = ?", (int(class_id),)).fetchone()
    return dict(row) if row else None


def role_in_workspace(class_id: int, user: dict) -> str:
    """Роль в пространстве. Пустая строка — пользователь не участник."""
    row = class_row(class_id)
    if row is None:
        return ""
    kind = (row.get("group_type") or "CLASS").upper()
    if int(row["owner_id"]) == int(user["id"]):
        return "owner" if kind == "LAB" else "instructor"
    with db() as connection:
        staff = connection.execute(
            "SELECT role FROM class_staff WHERE class_id = ? AND user_id = ?",
            (int(class_id), int(user["id"])),
        ).fetchone()
        member = connection.execute(
            "SELECT role_in_class FROM memberships WHERE class_id = ? AND user_id = ?",
            (int(class_id), int(user["id"])),
        ).fetchone()
    staff_role = (staff["role"] if staff else "") or ""
    if kind == "LAB":
        if staff_role in ("owner", "co_teacher"):
            return "researcher"
        if staff_role == "observer":
            return "viewer"
        if member is not None:
            role = (member["role_in_class"] or "") or ""
            if role in ("researcher", "viewer"):
                return role
            return "researcher"
        return ""
    if staff_role in ("owner", "co_teacher", "assistant"):
        return "instructor"
    if staff_role == "observer":
        return "viewer"
    return "student" if member is not None else ""


def caps_for(role: str) -> set[str]:
    return set(ROLE_MATRIX.get(role, set()))


def require_cap(role: str, capability: str) -> None:
    if capability not in CAPABILITIES:
        raise AccountError("Неизвестная возможность")
    if capability not in caps_for(role):
        raise AccountError("Недостаточно прав в этом пространстве")


def context(user: dict | None, kind: str, workspace_id: int = 0) -> dict:
    """Разобрать контекст запроса: роль, возможности, изоляция файлов."""
    kind = (kind or "personal").lower()
    if kind == "guest":
        return {"kind": "guest", "id": 0, "role": "guest", "caps": sorted(caps_for("guest")), "name": "Гость"}
    if kind == "public":
        role = "public" if user else "guest"
        return {
            "kind": "public",
            "id": 0,
            "role": role,
            "caps": sorted(caps_for(role)),
            "name": "Публичный репозиторий",
        }
    if not user:
        raise AccountError("Нужен вход в аккаунт")
    if kind == "personal":
        return {
            "kind": "personal",
            "id": 0,
            "role": "owner",
            "caps": sorted(_PERSONAL),
            "name": "Личная библиотека",
            "isolation": True,
        }
    if kind not in ("lab", "class"):
        raise AccountError("Неизвестный контекст")
    row = class_row(int(workspace_id or 0))
    if row is None:
        raise AccountError("Пространство не найдено")
    expected = "LAB" if kind == "lab" else "CLASS"
    if (row.get("group_type") or "CLASS").upper() != expected:
        raise AccountError("Тип пространства не совпадает")
    role = role_in_workspace(int(workspace_id), user)
    if not role:
        raise AccountError("Нет доступа к пространству")
    return {
        "kind": kind,
        "id": int(workspace_id),
        "role": role,
        "role_title": ROLE_TITLES.get(role, role),
        "caps": sorted(caps_for(role)),
        "name": row["name"],
        "group_type": expected,
        "isolation": bool(int(row.get("student_isolation", 1) or 0)) if expected == "CLASS" else False,
        "allow_member_fork": bool(int(row.get("allow_member_fork", 1) or 0)),
        "join_policy": row.get("join_policy") or "code",
        "status": row.get("status") or "active",
    }


def contexts(user: dict) -> dict:
    """Все пространства аккаунта для переключателя контекста."""
    with db() as connection:
        rows = connection.execute(
            "SELECT c.* FROM classes c JOIN memberships m ON m.class_id = c.id"
            " WHERE m.user_id = ? ORDER BY c.created_at DESC",
            (int(user["id"]),),
        ).fetchall()
    labs, classes = [], []
    for row in rows:
        item = dict(row)
        role = role_in_workspace(int(item["id"]), user)
        if not role:
            continue
        entry = {
            "id": int(item["id"]),
            "name": item["name"],
            "kind": "lab" if (item.get("group_type") or "").upper() == "LAB" else "class",
            "group_type": (item.get("group_type") or "CLASS").upper(),
            "role": role,
            "role_title": ROLE_TITLES.get(role, role),
            "status": item.get("status") or "active",
            "members": 0,
        }
        (labs if entry["kind"] == "lab" else classes).append(entry)
    with db() as connection:
        public_files = connection.execute(
            "SELECT COUNT(*) AS c FROM library WHERE visibility = 'public'"
        ).fetchone()["c"]
    return {
        "contexts": [
            {"kind": "personal", "id": 0, "name": user.get("name") or "", "role": "owner", "role_title": "Владелец"},
            *labs,
            *classes,
            {"kind": "public", "id": 0, "name": "Публичный репозиторий", "role": "public", "files": int(public_files)},
        ],
        "personal": {"kind": "personal", "id": 0, "name": user.get("name") or ""},
        "labs": labs,
        "classes": classes,
        "public": {"kind": "public", "id": 0, "name": "Публичный репозиторий", "files": int(public_files)},
    }


# ------------------------------ пространства ------------------------------


def create_workspace(user: dict, payload: dict) -> dict:
    kind = (payload.get("group_type") or "LAB").upper()
    if kind not in WORKSPACE_KINDS:
        raise AccountError("Тип группы: LAB или CLASS")
    name = _clean(payload.get("name"), 80)
    if len(name) < 2:
        raise AccountError("Название слишком короткое")
    join_policy = payload.get("join_policy") or ("invite" if kind == "LAB" else "code")
    if join_policy not in ("invite", "request", "code"):
        raise AccountError("Неизвестная политика входа")
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    with db() as connection:
        code = ""
        for _ in range(20):
            candidate = "".join(secrets.choice(alphabet) for _ in range(6))
            if connection.execute("SELECT 1 FROM classes WHERE code = ?", (candidate,)).fetchone() is None:
                code = candidate
                break
        if not code:
            raise AccountError("Не удалось создать код, попробуйте ещё раз")
        cursor = connection.execute(
            "INSERT INTO classes (code, name, subject, description, owner_id, created_at, status,"
            " kind, group_type, join_policy, student_isolation, allow_member_fork, is_public)"
            " VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)",
            (
                code,
                name,
                _clean(payload.get("subject"), 80),
                _clean(payload.get("description"), 2000),
                int(user["id"]),
                _now(),
                "research" if kind == "LAB" else "educational",
                kind,
                join_policy,
                1 if kind == "CLASS" else 0,
                1 if payload.get("allow_member_fork", True) else 0,
                1 if payload.get("is_public") else 0,
            ),
        )
        class_id = int(cursor.lastrowid)
        connection.execute(
            "INSERT INTO memberships (class_id, user_id, joined_at, status, role_in_class)"
            " VALUES (?, ?, ?, 'active', ?)",
            (class_id, int(user["id"]), _now(), "researcher" if kind == "LAB" else "student"),
        )
        connection.execute(
            "INSERT OR REPLACE INTO class_staff (class_id, user_id, role, added_at) VALUES (?, ?, 'owner', ?)",
            (class_id, int(user["id"]), _now()),
        )
    _audit(user["id"], "workspace.create", "class", class_id, {"group_type": kind, "name": name})
    return workspace_detail(class_id, user)


def workspace_detail(class_id: int, user: dict) -> dict:
    ctx = context(user, "lab" if (class_row(class_id) or {}).get("group_type") == "LAB" else "class", class_id)
    row = class_row(class_id) or {}
    with db() as connection:
        members = connection.execute(
            "SELECT u.id, u.name, u.surname, u.email, c.role_in_class AS role,"
            " c.status AS status, c.joined_at"
            " FROM memberships c JOIN users u ON u.id = c.user_id WHERE c.class_id = ?",
            (class_id,),
        ).fetchall()
        pending = connection.execute(
            "SELECT r.id, r.user_id, r.message, r.created_at, u.name, u.email"
            " FROM join_requests r JOIN users u ON u.id = r.user_id"
            " WHERE r.class_id = ? AND r.status = 'pending' ORDER BY r.created_at",
            (class_id,),
        ).fetchall()
        invites = connection.execute(
            "SELECT id, email, role, expires_at, max_uses, uses, created_at"
            " FROM workspace_invites WHERE class_id = ? AND revoked_at = ''"
            " ORDER BY created_at DESC",
            (class_id,),
        ).fetchall()
    return {
        "id": int(class_id),
        "name": row.get("name") or "",
        "code": row.get("code") or "",
        "group_type": (row.get("group_type") or "CLASS").upper(),
        "join_policy": row.get("join_policy") or "code",
        "student_isolation": bool(int(row.get("student_isolation", 1) or 0)),
        "allow_member_fork": bool(int(row.get("allow_member_fork", 1) or 0)),
        "is_public": bool(int(row.get("is_public", 0) or 0)),
        "role": ctx["role"],
        "caps": ctx["caps"],
        "role_title": ctx.get("role_title", ""),
        "members": [
            {
                "id": int(m["id"]),
                "name": " ".join(part for part in (m["name"], m["surname"] or "") if part),
                "email": m["email"],
                "role": m["role"] or ("researcher" if ctx["kind"] == "lab" else "student"),
                "status": m["status"] or "active",
                "joined_at": m["joined_at"],
            }
            for m in members
        ],
        "pending_requests": [
            {
                "id": int(r["id"]),
                "user_id": int(r["user_id"]),
                "name": r["name"],
                "email": r["email"],
                "message": r["message"] or "",
                "created_at": r["created_at"],
            }
            for r in pending
        ]
        if "member.invite" in ctx["caps"]
        else [],
        "invites": [
            {
                "id": int(i["id"]),
                "email": i["email"],
                "role": i["role"],
                "expires_at": i["expires_at"],
                "uses": int(i["uses"]),
                "max_uses": int(i["max_uses"]),
            }
            for i in invites
        ]
        if "member.invite" in ctx["caps"]
        else [],
    }


def set_member_role(actor: dict, class_id: int, member_id: int, role: str) -> dict:
    ctx = context(actor, "lab" if (class_row(class_id) or {}).get("group_type") == "LAB" else "class", class_id)
    require_cap(ctx["role"], "member.role")
    allowed = ("researcher", "viewer") if ctx["kind"] == "lab" else ("student", "viewer")
    if role not in allowed:
        raise AccountError("Недопустимая роль для этого пространства")
    if int(member_id) == int(actor["id"]):
        raise AccountError("Нельзя изменить свою роль")
    with db() as connection:
        connection.execute(
            "UPDATE memberships SET role_in_class = ? WHERE class_id = ? AND user_id = ?",
            (role, int(class_id), int(member_id)),
        )
    _audit(actor["id"], "member.role", "class", class_id, {"member_id": member_id, "role": role})
    return workspace_detail(class_id, actor)


# -------------------------------- приглашения --------------------------------


def invite_member(actor: dict, class_id: int, email: str, role: str = "", days: int = 7, max_uses: int = 1) -> dict:
    kind = (class_row(class_id) or {}).get("group_type") or "CLASS"
    ctx = context(actor, "lab" if kind == "LAB" else "class", class_id)
    require_cap(ctx["role"], "member.invite")
    email = _clean(email, 160).lower()
    if not EMAIL_RE.match(email):
        raise AccountError("Введите корректный адрес почты")
    default_role = "researcher" if kind == "LAB" else "student"
    role = role or default_role
    allowed = ("researcher", "viewer") if kind == "LAB" else ("student", "viewer")
    if role not in allowed:
        raise AccountError("Недопустимая роль приглашения")
    token = secrets.token_urlsafe(24)
    expires = datetime.now(timezone.utc) + timedelta(days=max(1, min(int(days or 7), 60)))
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO workspace_invites (class_id, email, role, token_hash, created_by,"
            " created_at, expires_at, max_uses) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                int(class_id),
                email,
                role,
                _hash_token(token),
                int(actor["id"]),
                _now(),
                expires.isoformat(timespec="seconds"),
                max(1, min(int(max_uses or 1), 500)),
            ),
        )
        invite_id = int(cursor.lastrowid)
    _audit(actor["id"], "member.invite", "class", class_id, {"email": email, "role": role})
    return {"id": invite_id, "token": token, "email": email, "role": role, "expires_at": expires.isoformat(timespec="seconds")}


def accept_invite(user: dict, token: str) -> dict:
    token_hash = _hash_token((token or "").strip())
    with db() as connection:
        row = connection.execute(
            "SELECT * FROM workspace_invites WHERE token_hash = ?", (token_hash,)
        ).fetchone()
        if row is None or row["revoked_at"]:
            raise AccountError("Приглашение не найдено")
        if row["expires_at"] <= _now():
            raise AccountError("Срок приглашения истёк")
        if int(row["uses"]) >= int(row["max_uses"]):
            raise AccountError("Приглашение уже использовано")
        email = (row["email"] or "").lower()
        if email and email != (user.get("email") or "").lower():
            raise AccountError("Приглашение выдано на другую почту")
        class_id = int(row["class_id"])
        connection.execute(
            "INSERT OR IGNORE INTO memberships (class_id, user_id, joined_at, status, role_in_class)"
            " VALUES (?, ?, ?, 'active', ?)",
            (class_id, int(user["id"]), _now(), row["role"]),
        )
        connection.execute(
            "UPDATE memberships SET role_in_class = ?, status = 'active' WHERE class_id = ? AND user_id = ?",
            (row["role"], class_id, int(user["id"])),
        )
        connection.execute("UPDATE workspace_invites SET uses = uses + 1 WHERE id = ?", (int(row["id"]),))
    _audit(user["id"], "member.join", "class", class_id, {"via": "invite"})
    return workspace_detail(class_id, user)


def request_join(user: dict, class_id: int, message: str = "") -> dict:
    kind = (class_row(class_id) or {}).get("group_type") or "CLASS"
    if kind != "LAB":
        raise AccountError("Заявка нужна только в лабораторию")
    with db() as connection:
        exists = connection.execute(
            "SELECT 1 FROM memberships WHERE class_id = ? AND user_id = ?",
            (int(class_id), int(user["id"])),
        ).fetchone()
        if exists:
            raise AccountError("Вы уже участник")
        duplicate = connection.execute(
            "SELECT 1 FROM join_requests WHERE class_id = ? AND user_id = ? AND status = 'pending'",
            (int(class_id), int(user["id"])),
        ).fetchone()
        if duplicate:
            raise AccountError("Заявка уже отправлена")
        cursor = connection.execute(
            "INSERT INTO join_requests (class_id, user_id, message, status, created_at)"
            " VALUES (?, ?, ?, 'pending', ?)",
            (int(class_id), int(user["id"]), _clean(message, 500), _now()),
        )
        request_id = int(cursor.lastrowid)
        owner = connection.execute("SELECT owner_id FROM classes WHERE id = ?", (int(class_id),)).fetchone()
    if owner:
        notify(
            int(owner["owner_id"]),
            "workspace.request",
            "Заявка в лабораторию",
            f"{user.get('name') or user.get('email')} просится в группу",
            f"/?hub=request:{request_id}",
        )
    return {"id": request_id, "status": "pending"}


def decide_request(actor: dict, class_id: int, request_id: int, approve: bool) -> dict:
    ctx = context(actor, "lab", class_id)
    require_cap(ctx["role"], "member.invite")
    with db() as connection:
        row = connection.execute(
            "SELECT * FROM join_requests WHERE id = ? AND class_id = ?", (int(request_id), int(class_id))
        ).fetchone()
        if row is None:
            raise AccountError("Заявка не найдена")
        if row["status"] != "pending":
            raise AccountError("Заявка уже рассмотрена")
        status = "approved" if approve else "rejected"
        connection.execute(
            "UPDATE join_requests SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?",
            (status, int(actor["id"]), _now(), int(request_id)),
        )
        if approve:
            connection.execute(
                "INSERT OR IGNORE INTO memberships (class_id, user_id, joined_at, status, role_in_class)"
                " VALUES (?, ?, ?, 'active', 'researcher')",
                (int(class_id), int(row["user_id"]), _now()),
            )
    notify(
        int(row["user_id"]),
        "workspace.request",
        "Заявка одобрена" if approve else "Заявка отклонена",
        (class_row(class_id) or {}).get("name") or "",
        "/",
    )
    _audit(actor["id"], "member.request_decide", "class", class_id, {"request": request_id, "approve": approve})
    return workspace_detail(class_id, actor)


def join_by_code(user: dict, code: str) -> dict:
    code = (code or "").strip().upper()
    if not code:
        raise AccountError("Введите код доступа")
    with db() as connection:
        row = connection.execute("SELECT * FROM classes WHERE code = ?", (code,)).fetchone()
    if row is None:
        raise AccountError("Группа с таким кодом не найдена")
    class_id = int(row["id"])
    if (row["group_type"] or "CLASS").upper() == "LAB" and (row["join_policy"] or "invite") != "code":
        raise AccountError("В эту лабораторию вход по приглашению или заявке")
    with db() as connection:
        connection.execute(
            "INSERT OR IGNORE INTO memberships (class_id, user_id, joined_at, status, role_in_class)"
            " VALUES (?, ?, ?, 'active', ?)",
            (class_id, int(user["id"]), _now(), "researcher" if (row["group_type"] or "") == "LAB" else "student"),
        )
    _audit(user["id"], "member.join", "class", class_id, {"via": "code"})
    return workspace_detail(class_id, user)


# ---------------------------------- файлы ----------------------------------


def _file_row(row, user: dict) -> dict:
    item = _library_row(row)
    item.update(
        {
            "workspace_kind": _row_get(row, "workspace_kind", "personal") or "personal",
            "workspace_id": int(_row_get(row, "workspace_id", 0) or 0),
            "visibility": _row_get(row, "visibility", "private") or "private",
            "public_title": _row_get(row, "public_title", "") or "",
            "public_description": _row_get(row, "public_description", "") or "",
            "material": _row_get(row, "material", "") or "",
            "medium": _row_get(row, "medium", "") or "",
            "probe_type": _row_get(row, "probe_type", "") or "",
            "license": _row_get(row, "license", "") or "",
            "allow_raw_download": bool(int(_row_get(row, "allow_raw_download", 0) or 0)),
            "allow_fork": bool(int(_row_get(row, "allow_fork", 1) or 0)),
            "allow_comments": bool(int(_row_get(row, "allow_comments", 1) or 0)),
            "forked_from": _row_get(row, "forked_from", None),
            "published_at": _row_get(row, "published_at", "") or "",
            "views": int(_row_get(row, "views", 0) or 0),
            "forks": int(_row_get(row, "forks", 0) or 0),
            "owner_is_verified": bool(int(_row_get(row, "owner_verified", 0) or 0)),
        }
    )
    return item


LIBRARY_JOIN = (
    "SELECT l.*, u.name AS owner_name, u.surname AS owner_surname,"
    " COALESCE(u.is_verified_researcher, 0) AS owner_verified,"
    " EXISTS(SELECT 1 FROM favorites f WHERE f.library_id = l.id AND f.user_id = :uid) AS favorite"
    " FROM library l JOIN users u ON u.id = l.owner_id"
)


def can_read_file(user: dict | None, row) -> bool:
    if row is None:
        return False
    if user is None:
        return (_row_get(row, "visibility", "private") or "private") == "public"
    if int(row["owner_id"]) == int(user["id"]) or user.get("is_admin"):
        return True
    visibility = _row_get(row, "visibility", "private") or "private"
    if visibility == "public":
        return True
    kind = (_row_get(row, "workspace_kind", "personal") or "personal").lower()
    workspace_id = int(_row_get(row, "workspace_id", 0) or 0)
    if kind in ("lab", "class") and workspace_id:
        role = role_in_workspace(workspace_id, user)
        if not role:
            return False
        if kind == "class" and role in ("student",):
            return False  # студент видит только свои файлы
        return True
    return False


def get_file(user: dict, library_id: int) -> dict:
    with db() as connection:
        row = connection.execute(LIBRARY_JOIN + " WHERE l.id = :id", {"uid": int(user["id"]), "id": int(library_id)}).fetchone()
    if row is None or not can_read_file(user, row):
        raise AccountError("Файл не найден")
    return _file_row(row, user)


def list_files(user: dict | None, kind: str = "personal", workspace_id: int = 0, query: str = "", limit: int = 200) -> list[dict]:
    kind = (kind or "personal").lower()
    params: dict[str, object] = {"uid": int(user["id"]) if user else 0, "limit": int(limit)}
    where: list[str] = []
    if kind == "personal":
        if user is None:
            return []
        where.append("l.owner_id = :uid")
        where.append("COALESCE(l.workspace_kind, 'personal') = 'personal'")
    elif kind in ("lab", "class"):
        ctx = context(user, kind, int(workspace_id))
        where.append("COALESCE(l.workspace_kind, 'personal') = :kind")
        where.append("l.workspace_id = :wid")
        params["kind"] = kind
        params["wid"] = int(workspace_id)
        if kind == "class" and ctx["role"] == "student":
            where.append("l.owner_id = :uid")
    elif kind == "public":
        where.append("COALESCE(l.visibility, 'private') = 'public'")
    else:
        raise AccountError("Неизвестный контекст")
    query = _clean(query, 120)
    if query:
        where.append("(l.filename LIKE :q OR l.public_title LIKE :q OR l.tags LIKE :q)")
        params["q"] = f"%{query}%"
    sql = LIBRARY_JOIN + " WHERE " + " AND ".join(where) + " ORDER BY l.created_at DESC LIMIT :limit"
    with db() as connection:
        rows = connection.execute(sql, params).fetchall()
    return [_file_row(row, user) for row in rows]


def move_file(user: dict, library_id: int, kind: str, workspace_id: int = 0) -> dict:
    with db() as connection:
        row = connection.execute("SELECT * FROM library WHERE id = ?", (int(library_id),)).fetchone()
    if row is None or int(row["owner_id"]) != int(user["id"]):
        raise AccountError("Переносить можно только свои файлы")
    kind = (kind or "personal").lower()
    if kind == "personal":
        target_role = "owner"
        visibility = "private"
        wid = 0
    elif kind in ("lab", "class"):
        ctx = context(user, kind, int(workspace_id))
        require_cap(ctx["role"], "file.upload")
        target_role = ctx["role"]
        visibility = "workspace"
        wid = int(workspace_id)
    else:
        raise AccountError("Неизвестный контекст")
    with db() as connection:
        connection.execute(
            "UPDATE library SET workspace_kind = ?, workspace_id = ?, visibility = ? WHERE id = ?",
            (kind, wid, visibility, int(library_id)),
        )
        if kind == "class":
            connection.execute(
                "INSERT OR IGNORE INTO class_files (class_id, library_id, added_at) VALUES (?, ?, ?)",
                (wid, int(library_id), _now()),
            )
    _audit(user["id"], "file.move", "library", int(library_id), {"to": kind, "workspace": wid, "role": target_role})
    return get_file(user, int(library_id))


# ------------------------------- публикация -------------------------------

PASSPORT_REQUIRED = ("title", "description", "material", "medium", "probe_type", "license")


def publish(user: dict, library_id: int, passport: dict) -> dict:
    """Перевод в публичный репозиторий. Только с полным паспортом данных."""
    with db() as connection:
        row = connection.execute("SELECT * FROM library WHERE id = ?", (int(library_id),)).fetchone()
    if row is None:
        raise AccountError("Файл не найден")
    if int(row["owner_id"]) != int(user["id"]) and not user.get("is_admin"):
        # Владелец лаборатории публикует файлы участников от имени группы.
        kind = _row_get(row, "workspace_kind", "personal")
        if kind == "lab":
            ctx = context(user, "lab", int(_row_get(row, "workspace_id", 0) or 0))
            require_cap(ctx["role"], "file.publish")
        else:
            raise AccountError("Публиковать может только владелец файла")
    values = {}
    for key in PASSPORT_REQUIRED:
        value = _clean(passport.get(key), 1000)
        if not value:
            raise AccountError("Заполните паспорт данных: не хватает поля «%s»" % key)
        values[key] = value
    medium = values["medium"].lower()
    if medium not in MEDIA:
        raise AccountError("Среда сканирования: air, liquid или vacuum")
    license_name = values["license"]
    if license_name not in LICENSES:
        raise AccountError("Выберите лицензию из списка")
    flags = {
        "allow_raw_download": 1 if passport.get("allow_raw_download") else 0,
        "allow_fork": 1 if passport.get("allow_fork") else 0,
        "allow_comments": 1 if passport.get("allow_comments") else 0,
    }
    with db() as connection:
        connection.execute(
            "UPDATE library SET visibility = 'public', is_public = 1, published_at = ?,"
            " public_title = ?, public_description = ?, material = ?, medium = ?,"
            " probe_type = ?, license = ?, allow_raw_download = ?, allow_fork = ?,"
            " allow_comments = ? WHERE id = ?",
            (
                _now(),
                values["title"],
                values["description"],
                values["material"],
                medium,
                values["probe_type"],
                license_name,
                flags["allow_raw_download"],
                flags["allow_fork"],
                flags["allow_comments"],
                int(library_id),
            ),
        )
    _audit(user["id"], "file.publish", "library", int(library_id), {"license": license_name})
    return get_file(user, int(library_id))


def unpublish(user: dict, library_id: int) -> dict:
    with db() as connection:
        row = connection.execute("SELECT owner_id FROM library WHERE id = ?", (int(library_id),)).fetchone()
        if row is None:
            raise AccountError("Файл не найден")
        if int(row["owner_id"]) != int(user["id"]) and not user.get("is_admin"):
            raise AccountError("Снять с публикации может только владелец")
        connection.execute(
            "UPDATE library SET visibility = 'private', is_public = 0, published_at = '' WHERE id = ?",
            (int(library_id),),
        )
    _audit(user["id"], "file.unpublish", "library", int(library_id), {})
    return get_file(user, int(library_id))


def record_view(library_id: int) -> None:
    with db() as connection:
        connection.execute("UPDATE library SET views = views + 1 WHERE id = ? AND visibility = 'public'", (int(library_id),))


# --------------------------------- форк ----------------------------------


def fork_file(user: dict, library_id: int) -> dict:
    with db() as connection:
        row = connection.execute("SELECT * FROM library WHERE id = ?", (int(library_id),)).fetchone()
        if row is None:
            raise AccountError("Файл не найден")
        is_owner = int(row["owner_id"]) == int(user["id"])
        visibility = _row_get(row, "visibility", "private") or "private"
        if not is_owner:
            if visibility != "public":
                raise AccountError("Клонировать можно только опубликованный файл")
            if not int(_row_get(row, "allow_fork", 1) or 0):
                raise AccountError("Автор запретил клонирование")
        source_name = row["stored_name"]
        source_path = LIBRARY_DIR / source_name
        if not source_path.is_file():
            raise AccountError("Исходный файл потерян на диске")
        stored_name = f"{uuid.uuid4().hex}.spm"
        shutil.copyfile(source_path, LIBRARY_DIR / stored_name)
        title = (_row_get(row, "public_title", "") or row["filename"]).strip()
        cursor = connection.execute(
            "INSERT INTO library (owner_id, filename, stored_name, size_bytes, rows, cols, channel,"
            " channels, unit, scale, thumb, is_public, folder, description, created_at,"
            " workspace_kind, workspace_id, visibility, public_title, public_description, material,"
            " medium, probe_type, license, allow_raw_download, allow_fork, allow_comments,"
            " forked_from, processing)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '', ?, ?, 'personal', 0, 'private', ?,"
            " ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                int(user["id"]),
                f"{title[:120]}.spm",
                stored_name,
                int(row["size_bytes"]),
                int(row["rows"]),
                int(row["cols"]),
                row["channel"] or "",
                row["channels"] or "[]",
                row["unit"] or "",
                float(row["scale"] or 0),
                row["thumb"] or "",
                f"Клон файла «{title}»",
                _now(),
                title,
                _row_get(row, "public_description", "") or "",
                _row_get(row, "material", "") or "",
                _row_get(row, "medium", "") or "",
                _row_get(row, "probe_type", "") or "",
                _row_get(row, "license", "") or "",
                0,
                1,
                1,
                int(library_id),
                _row_get(row, "processing", "[]") or "[]",
            ),
        )
        new_id = int(cursor.lastrowid)
        connection.execute("UPDATE library SET forks = forks + 1 WHERE id = ?", (int(library_id),))
        versions = connection.execute(
            "SELECT params, note FROM file_versions WHERE library_id = ? ORDER BY version", (int(library_id),)
        ).fetchall()
        for index, version in enumerate(versions, start=1):
            connection.execute(
                "INSERT INTO file_versions (library_id, version, params, note, author_id, created_at)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (new_id, index, version["params"], version["note"] or "", int(user["id"]), _now()),
            )
    _audit(user["id"], "file.fork", "library", new_id, {"source": int(library_id)})
    owner_notice = "Ваш файл склонировали"
    notify(int(row["owner_id"]), "file.fork", owner_notice, title, "/")
    return get_file(user, new_id)


# -------------------------------- версии --------------------------------


def list_versions(user: dict, library_id: int) -> list[dict]:
    get_file(user, library_id)  # проверка доступа
    with db() as connection:
        rows = connection.execute(
            "SELECT v.*, u.name AS author_name FROM file_versions v"
            " LEFT JOIN users u ON u.id = v.author_id WHERE v.library_id = ? ORDER BY v.version",
            (int(library_id),),
        ).fetchall()
    result = []
    for row in rows:
        try:
            params = json.loads(row["params"] or "[]")
        except ValueError:
            params = []
        result.append(
            {
                "version": int(row["version"]),
                "params": params,
                "note": row["note"] or "",
                "author": row["author_name"] or "",
                "created_at": row["created_at"],
            }
        )
    return result


def add_version(user: dict, library_id: int, params, note: str = "") -> dict:
    record = get_file(user, library_id)
    role = "owner" if int(record["owner_id"]) == int(user["id"]) else ""
    if not role and record["workspace_kind"] in ("lab", "class") and record["workspace_id"]:
        role = role_in_workspace(int(record["workspace_id"]), user)
    require_cap(role or "viewer", "version.write")
    if isinstance(params, str):
        try:
            params = json.loads(params)
        except ValueError:
            raise AccountError("Слои обработки должны быть JSON")
    if not isinstance(params, list):
        params = [params] if isinstance(params, dict) else []
    with db() as connection:
        last = connection.execute(
            "SELECT COALESCE(MAX(version), 0) AS v FROM file_versions WHERE library_id = ?",
            (int(library_id),),
        ).fetchone()["v"]
        version = int(last) + 1
        connection.execute(
            "INSERT INTO file_versions (library_id, version, params, note, author_id, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?)",
            (int(library_id), version, json.dumps(params, ensure_ascii=False), _clean(note, 300), int(user["id"]), _now()),
        )
        connection.execute(
            "UPDATE library SET processing = ? WHERE id = ?",
            (json.dumps(params, ensure_ascii=False), int(library_id)),
        )
    _audit(user["id"], "version.add", "library", int(library_id), {"version": version})
    return {"version": version, "params": params}


# ------------------------------- коллекции -------------------------------


def create_collection(user: dict, title: str, description: str = "", is_public: bool = True) -> dict:
    title = _clean(title, 120)
    if len(title) < 2:
        raise AccountError("Название коллекции слишком короткое")
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO collections (owner_id, title, description, is_public, created_at)"
            " VALUES (?, ?, ?, ?, ?)",
            (int(user["id"]), title, _clean(description, 1000), 1 if is_public else 0, _now()),
        )
        collection_id = int(cursor.lastrowid)
    return {"id": collection_id, "title": title, "description": description, "is_public": is_public, "items": []}


def list_collections(user: dict | None, owner_id: int | None = None) -> list[dict]:
    with db() as connection:
        if owner_id:
            rows = connection.execute(
                "SELECT * FROM collections WHERE owner_id = ? AND is_public = 1 ORDER BY created_at DESC",
                (int(owner_id),),
            ).fetchall()
        elif user:
            rows = connection.execute(
                "SELECT * FROM collections WHERE owner_id = ? ORDER BY created_at DESC", (int(user["id"]),)
            ).fetchall()
        else:
            rows = connection.execute(
                "SELECT * FROM collections WHERE is_public = 1 ORDER BY created_at DESC LIMIT 50"
            ).fetchall()
        result = []
        for row in rows:
            items = connection.execute(
                "SELECT l.id, l.filename, l.public_title, l.views, l.forks FROM collection_items ci"
                " JOIN library l ON l.id = ci.library_id WHERE ci.collection_id = ?"
                " ORDER BY ci.position, ci.added_at",
                (int(row["id"]),),
            ).fetchall()
            result.append(
                {
                    "id": int(row["id"]),
                    "owner_id": int(row["owner_id"]),
                    "title": row["title"],
                    "description": row["description"] or "",
                    "is_public": bool(row["is_public"]),
                    "items": [
                        {
                            "id": int(i["id"]),
                            "filename": i["filename"],
                            "title": i["public_title"] or i["filename"],
                            "views": int(i["views"]),
                            "forks": int(i["forks"]),
                        }
                        for i in items
                    ],
                }
            )
    return result


def add_collection_item(user: dict, collection_id: int, library_id: int) -> dict:
    with db() as connection:
        owner = connection.execute("SELECT * FROM collections WHERE id = ?", (int(collection_id),)).fetchone()
        if owner is None:
            raise AccountError("Коллекция не найдена")
        if int(owner["owner_id"]) != int(user["id"]):
            raise AccountError("Изменять коллекцию может только владелец")
        file_row = connection.execute("SELECT * FROM library WHERE id = ?", (int(library_id),)).fetchone()
        if file_row is None or (_row_get(file_row, "visibility", "private") or "private") != "public":
            raise AccountError("В коллекцию кладут только опубликованные файлы")
        position = connection.execute(
            "SELECT COALESCE(MAX(position), 0) AS p FROM collection_items WHERE collection_id = ?",
            (int(collection_id),),
        ).fetchone()["p"]
        connection.execute(
            "INSERT OR IGNORE INTO collection_items (collection_id, library_id, position, added_at)"
            " VALUES (?, ?, ?, ?)",
            (int(collection_id), int(library_id), int(position) + 1, _now()),
        )
    return {"ok": True}


# ------------------------------ профиль ------------------------------


def update_academic_profile(
    user_id: int,
    orcid: str = "",
    affiliation: str = "",
    research_interests: str = "",
    profile_public: bool = True,
) -> dict:
    orcid = (orcid or "").strip().upper()
    if orcid and not ORCID_RE.match(orcid):
        raise AccountError("ORCID должен быть в виде 0000-0000-0000-0000")
    with db() as connection:
        connection.execute(
            "UPDATE users SET orcid = ?, orcid_verified = ?, affiliation = ?, research_interests = ?,"
            " profile_public = ? WHERE id = ?",
            (
                orcid,
                1 if orcid else 0,
                _clean(affiliation, 160),
                _clean(research_interests, 400),
                1 if profile_public else 0,
                int(user_id),
            ),
        )
    refresh_verification(int(user_id))
    with db() as connection:
        row = connection.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
    return dict(row)


def public_profile(user_id: int) -> dict:
    with db() as connection:
        row = connection.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
        if row is None:
            raise AccountError("Профиль не найден")
        if not int(_row_get(row, "profile_public", 1) or 0):
            raise AccountError("Профиль скрыт автором")
        groups = connection.execute(
            "SELECT c.id, c.name, c.group_type FROM classes c JOIN memberships m ON m.class_id = c.id"
            " WHERE m.user_id = ? AND c.is_public = 1 AND COALESCE(c.status, 'active') = 'active'",
            (int(user_id),),
        ).fetchall()
        files = connection.execute(
            "SELECT l.*, u.name AS owner_name, u.surname AS owner_surname,"
            " COALESCE(u.is_verified_researcher, 0) AS owner_verified, 0 AS favorite"
            " FROM library l JOIN users u ON u.id = l.owner_id"
            " WHERE l.owner_id = ? AND l.visibility = 'public' ORDER BY l.published_at DESC LIMIT 100",
            (int(user_id),),
        ).fetchall()
    name = " ".join(part for part in (row["name"], _row_get(row, "surname", "")) if part).strip()
    return {
        "id": int(user_id),
        "name": name,
        "affiliation": _row_get(row, "affiliation", "") or "",
        "orcid": _row_get(row, "orcid", "") or "",
        "interests": _row_get(row, "research_interests", "") or "",
        "verified": bool(int(_row_get(row, "is_verified_researcher", 0) or 0)),
        "joined_at": row["created_at"],
        "groups": [
            {"id": int(g["id"]), "name": g["name"], "group_type": (g["group_type"] or "LAB").upper()}
            for g in groups
        ],
        "publications": [_file_row(f, None) for f in files],
        "collections": list_collections(None, int(user_id)),
        "stats": {
            "publications": len(files),
            "views": sum(int(f["views"] or 0) for f in files),
            "forks": sum(int(f["forks"] or 0) for f in files),
            "collections": len(list_collections(None, int(user_id))),
        },
    }


def version_info() -> dict:
    return {"app_version": APP_VERSION, "model": "research-education-hub", "contexts": list(CONTEXTS)}
