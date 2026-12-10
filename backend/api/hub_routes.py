"""Маршруты хаба: контексты, пространства, публикации, версии, коллекции.

Права проверяются на каждом запросе в два шага:

1. ``HubContextMiddleware`` читает токен и заголовок ``X-StarView-Context``
   (``personal``, ``lab:12``, ``class:12`` или ``public``), кладёт актора и
   контекст в ``request.state`` и пишет отказ в журнал. Middleware ничего не
   разрешает: она только разбирает запрос.
2. Маршрут вызывает ``hub.context(...)`` и ``hub.require_cap(role, capability)``.
   Возможность берётся из ``hub.ROLE_MATRIX``; область видимости файлов
   (свои/все) проверяют запросы в ``hub.list_files`` / ``hub.can_read_file``.
"""

from __future__ import annotations

import shutil
import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from starlette.middleware.base import BaseHTTPMiddleware

from backend.accounts import hub
from backend.accounts import store as accounts
from backend.accounts.store import AccountError
from backend.afm.service import document_thumb
from backend.api.account_routes import current_user, require_user
from backend.api.routes import store as documents
from backend.config import LIBRARY_DIR, MAX_LIBRARY_BYTES

router = APIRouter(prefix="/api/hub", tags=["hub"])

CONTEXT_HEADER = "X-StarView-Context"


def _fail(exc: Exception, status: int = 400) -> HTTPException:
    return HTTPException(status_code=status, detail=str(exc))


def _parse_context(value: str) -> tuple[str, int]:
    raw = (value or "personal").strip().lower()
    if ":" in raw:
        kind, _, workspace = raw.partition(":")
        try:
            return kind, int(workspace or 0)
        except ValueError:
            return raw, 0
    return raw, 0


class HubContextMiddleware(BaseHTTPMiddleware):
    """Разбор актора и контекста для каждого запроса к /api/hub."""

    async def dispatch(self, request: Request, call_next):
        request.state.actor = None
        request.state.context_kind = "guest"
        request.state.context_id = 0
        if request.url.path.startswith("/api/hub"):
            auth = request.headers.get("authorization", "")
            token = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
            if token:
                try:
                    request.state.actor = accounts.user_by_token(token)
                except Exception:
                    request.state.actor = None
            kind, workspace_id = _parse_context(request.headers.get(CONTEXT_HEADER, "personal"))
            request.state.context_kind = kind
            request.state.context_id = workspace_id
        return await call_next(request)


# -------------------------------- контексты --------------------------------


@router.get("/version")
def hub_version():
    return hub.version_info()


@router.get("/matrix")
def permission_matrix():
    """Матрица прав для интерфейса и документации."""
    return {
        "capabilities": list(hub.CAPABILITIES),
        "roles": {role: sorted(caps) for role, caps in hub.ROLE_MATRIX.items()},
        "titles": hub.ROLE_TITLES,
    }


@router.get("/contexts")
def list_contexts(user: dict = Depends(require_user)):
    data = hub.contexts(user)
    data["version"] = hub.version_info()
    return data


@router.get("/context/{kind}/{workspace_id}")
def read_context(kind: str, workspace_id: int = 0, user: dict | None = Depends(current_user)):
    try:
        return hub.context(user, kind, workspace_id)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


# ------------------------------- пространства -------------------------------


class WorkspaceIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    group_type: Literal["LAB", "CLASS"] = "LAB"
    subject: str = Field(default="", max_length=80)
    description: str = Field(default="", max_length=2000)
    join_policy: Literal["invite", "request", "code"] | None = None
    allow_member_fork: bool = True
    is_public: bool = False


@router.post("/workspaces")
def create_workspace(payload: WorkspaceIn, user: dict = Depends(require_user)):
    try:
        return hub.create_workspace(user, payload.model_dump())
    except AccountError as exc:
        raise _fail(exc) from exc


@router.get("/workspaces/{workspace_id}")
def workspace_detail(workspace_id: int, user: dict = Depends(require_user)):
    try:
        return hub.workspace_detail(workspace_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


class InviteIn(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    role: Literal["researcher", "viewer", "student"] = "researcher"
    days: int = Field(default=7, ge=1, le=60)
    max_uses: int = Field(default=1, ge=1, le=500)


@router.post("/workspaces/{workspace_id}/invites")
def invite(workspace_id: int, payload: InviteIn, user: dict = Depends(require_user)):
    try:
        return hub.invite_member(user, workspace_id, payload.email, payload.role, payload.days, payload.max_uses)
    except AccountError as exc:
        raise _fail(exc) from exc


class InviteAcceptIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)


@router.post("/invites/accept")
def accept_invite(payload: InviteAcceptIn, user: dict = Depends(require_user)):
    try:
        return hub.accept_invite(user, payload.token)
    except AccountError as exc:
        raise _fail(exc) from exc


class JoinIn(BaseModel):
    code: str = Field(min_length=4, max_length=12)


@router.post("/join")
def join_code(payload: JoinIn, user: dict = Depends(require_user)):
    try:
        return hub.join_by_code(user, payload.code)
    except AccountError as exc:
        raise _fail(exc) from exc


class RequestIn(BaseModel):
    message: str = Field(default="", max_length=500)


@router.post("/workspaces/{workspace_id}/requests")
def request_join(workspace_id: int, payload: RequestIn, user: dict = Depends(require_user)):
    try:
        return hub.request_join(user, workspace_id, payload.message)
    except AccountError as exc:
        raise _fail(exc) from exc


class DecisionIn(BaseModel):
    approve: bool


@router.post("/workspaces/{workspace_id}/requests/{request_id}/decide")
def decide_request(workspace_id: int, request_id: int, payload: DecisionIn, user: dict = Depends(require_user)):
    try:
        return hub.decide_request(user, workspace_id, request_id, payload.approve)
    except AccountError as exc:
        raise _fail(exc) from exc


class RoleIn(BaseModel):
    role: Literal["researcher", "viewer", "student"]


@router.patch("/workspaces/{workspace_id}/members/{member_id}")
def set_role(workspace_id: int, member_id: int, payload: RoleIn, user: dict = Depends(require_user)):
    try:
        return hub.set_member_role(user, workspace_id, member_id, payload.role)
    except AccountError as exc:
        raise _fail(exc) from exc


# ---------------------------------- файлы ----------------------------------


@router.get("/files")
def list_files(
    context: Literal["personal", "lab", "class", "public"] = "personal",
    workspace_id: int = 0,
    q: str = "",
    user: dict | None = Depends(current_user),
):
    try:
        return hub.list_files(user, context, workspace_id, q)
    except AccountError as exc:
        raise _fail(exc) from exc


class MoveIn(BaseModel):
    context: Literal["personal", "lab", "class"]
    workspace_id: int = 0


@router.post("/files/{library_id}/move")
def move_file(library_id: int, payload: MoveIn, user: dict = Depends(require_user)):
    try:
        return hub.move_file(user, library_id, payload.context, payload.workspace_id)
    except AccountError as exc:
        raise _fail(exc) from exc


class PassportIn(BaseModel):
    title: str = Field(default="", max_length=200)
    description: str = Field(default="", max_length=4000)
    material: str = Field(default="", max_length=200)
    medium: str = Field(default="", max_length=20)
    probe_type: str = Field(default="", max_length=200)
    license: str = Field(default="", max_length=40)
    allow_raw_download: bool = False
    allow_fork: bool = True
    allow_comments: bool = True


@router.post("/files/{library_id}/publish")
def publish_file(library_id: int, payload: PassportIn, user: dict = Depends(require_user)):
    data = payload.model_dump()
    missing = [key for key in hub.PASSPORT_REQUIRED if not str(data.get(key) or "").strip()]
    if missing:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "passport_required",
                "missing": missing,
                "message": "Публикация требует паспорт данных",
                "licenses": list(hub.LICENSES),
                "media": list(hub.MEDIA),
            },
        )
    try:
        return hub.publish(user, library_id, data)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/files/{library_id}/unpublish")
def unpublish_file(library_id: int, user: dict = Depends(require_user)):
    try:
        return hub.unpublish(user, library_id)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/files/{library_id}/fork")
def fork_file(library_id: int, user: dict = Depends(require_user)):
    try:
        return hub.fork_file(user, library_id)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.get("/files/{library_id}")
def file_card(library_id: int, user: dict | None = Depends(current_user)):
    if user is None:
        with accounts.db() as connection:
            row = connection.execute(
                "SELECT l.*, u.name AS owner_name, u.surname AS owner_surname,"
                " COALESCE(u.is_verified_researcher, 0) AS owner_verified, 0 AS favorite"
                " FROM library l JOIN users u ON u.id = l.owner_id"
                " WHERE l.id = ? AND l.visibility = 'public'",
                (int(library_id),),
            ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Файл не найден")
        hub.record_view(library_id)
        return hub._file_row(row, None)
    try:
        data = hub.get_file(user, library_id)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc
    if data["owner_id"] != user["id"]:
        hub.record_view(library_id)
    return data


class VersionIn(BaseModel):
    params: list | dict = Field(default_factory=list)
    note: str = Field(default="", max_length=300)


@router.get("/files/{library_id}/versions")
def versions(library_id: int, user: dict = Depends(require_user)):
    try:
        return hub.list_versions(user, library_id)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


@router.post("/files/{library_id}/versions")
def add_version(library_id: int, payload: VersionIn, user: dict = Depends(require_user)):
    try:
        return hub.add_version(user, library_id, payload.params, payload.note)
    except AccountError as exc:
        raise _fail(exc) from exc


# ------------------------------- репозиторий -------------------------------


@router.get("/public")
def public_showcase(
    q: str = "",
    material: str = "",
    medium: str = "",
    license: str = "",
    limit: int = 60,
    user: dict | None = Depends(current_user),
):
    items = hub.list_files(user, "public", 0, q, limit)
    if material:
        items = [item for item in items if material.lower() in (item["material"] or "").lower()]
    if medium:
        items = [item for item in items if (item["medium"] or "").lower() == medium.lower()]
    if license:
        items = [item for item in items if (item["license"] or "") == license]
    return {"items": items, "total": len(items), "media": list(hub.MEDIA), "licenses": list(hub.LICENSES)}


@router.get("/researchers/{user_id}")
def researcher_profile(user_id: int):
    try:
        return hub.public_profile(user_id)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


class AcademicIn(BaseModel):
    orcid: str = Field(default="", max_length=19)
    affiliation: str = Field(default="", max_length=160)
    research_interests: str = Field(default="", max_length=400)
    profile_public: bool = True


@router.patch("/profile")
def academic_profile(payload: AcademicIn, user: dict = Depends(require_user)):
    try:
        row = hub.update_academic_profile(
            int(user["id"]), payload.orcid, payload.affiliation, payload.research_interests, payload.profile_public
        )
    except AccountError as exc:
        raise _fail(exc) from exc
    return {
        "orcid": row.get("orcid") or "",
        "affiliation": row.get("affiliation") or "",
        "research_interests": row.get("research_interests") or "",
        "is_verified_researcher": bool(int(row.get("is_verified_researcher") or 0)),
        "profile_public": bool(int(row.get("profile_public") or 0)),
    }


class CollectionIn(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=1000)
    is_public: bool = True


@router.get("/collections")
def collections(owner_id: int = 0, user: dict | None = Depends(current_user)):
    if owner_id:
        return hub.list_collections(None, owner_id)
    if user is None:
        return hub.list_collections(None, None)
    return hub.list_collections(user)


@router.post("/collections")
def create_collection(payload: CollectionIn, user: dict = Depends(require_user)):
    try:
        return hub.create_collection(user, payload.title, payload.description, payload.is_public)
    except AccountError as exc:
        raise _fail(exc) from exc


class CollectionItemIn(BaseModel):
    library_id: int


@router.post("/collections/{collection_id}/items")
def add_collection_item(collection_id: int, payload: CollectionItemIn, user: dict = Depends(require_user)):
    try:
        return hub.add_collection_item(user, collection_id, payload.library_id)
    except AccountError as exc:
        raise _fail(exc) from exc


# ------------------------------ гость → аккаунт ------------------------------

class ClaimIn(BaseModel):
    session_id: str = Field(min_length=8, max_length=80)


@router.post("/guest/claim")
def claim_guest_session(payload: ClaimIn, user: dict = Depends(require_user)):
    """Сохранить открытый в гостевом режиме файл в личную библиотеку."""
    try:
        document = documents.get(payload.session_id)
    except Exception as exc:
        raise _fail(exc, status=404) from exc
    if document.size_bytes > MAX_LIBRARY_BYTES:
        raise HTTPException(status_code=413, detail="Файл слишком велик для библиотеки")
    LIBRARY_DIR.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}.spm"
    destination = LIBRARY_DIR / stored_name
    shutil.copyfile(document.path, destination)
    primary = document.get(None)
    try:
        thumb = document_thumb(document)
    except Exception:
        thumb = None
    try:
        record = accounts.add_library(
            owner=user,
            filename=document.filename,
            stored_name=stored_name,
            size_bytes=document.size_bytes,
            rows=int(primary.array.shape[0]),
            cols=int(primary.array.shape[1]),
            channel=primary.name,
            channels=document.channel_names,
            unit="",
            scale=float(primary.scale or 0),
            thumb=thumb,
            is_public=False,
            folder="",
        )
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    accounts._audit(int(user["id"]), "guest.claim", "library", int(record["id"]), {})
    return {"library": record, "session_id": payload.session_id}
