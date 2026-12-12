"""Маршруты системы аккаунтов: вход, пространства, файлы, публикации, классы."""

from __future__ import annotations

import shutil
import uuid
from typing import Literal
from urllib.parse import quote

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, Field

from backend.accounts import core
from backend.accounts.core import AccountError
from backend.afm import annotations as annotation_store
from backend.afm.channels import channel_unit
from backend.afm.reader import SpmError
from backend.afm.service import channel_payload, document_thumb, open_document
from backend.api.routes import store as documents
from backend.api.schemas import UploadResponse
from backend.config import LIBRARY_DIR, MAX_LIBRARY_BYTES

router = APIRouter(prefix="/api", tags=["accounts"])
REFRESH_COOKIE = "starview-refresh"


# ------------------------------- схемы -------------------------------


class RegisterIn(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    name: str = Field(min_length=1, max_length=80)
    surname: str = Field(default="", max_length=80)
    password: str = Field(min_length=6, max_length=200)
    institution: str = Field(default="", max_length=160)
    orcid_id: str = Field(default="", max_length=24)


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=1, max_length=200)


class ProfileIn(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=80)
    institution: str | None = Field(default=None, max_length=160)
    orcid_id: str | None = Field(default=None, max_length=24)
    bio: str | None = Field(default=None, max_length=1000)
    locale: Literal["ru", "be", "en"] | None = None


class PasswordIn(BaseModel):
    old_password: str = Field(default="", max_length=200)
    new_password: str = Field(min_length=6, max_length=200)


class WorkspaceIn(BaseModel):
    kind: Literal["LAB", "CLASS"]
    name: str = Field(min_length=2, max_length=80)
    is_public: bool = False


class WorkspacePatch(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    is_public: bool | None = None
    join_policy: Literal["invite", "code", "request", "open"] | None = None


class InviteIn(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    role: str = Field(default="researcher", max_length=20)


class TokenIn(BaseModel):
    token: str = Field(min_length=4, max_length=120)


class CodeIn(BaseModel):
    code: str = Field(min_length=3, max_length=12)


class CodeRotateIn(BaseModel):
    ttl_hours: int = Field(default=2, ge=1, le=720)
    limit: int = Field(default=0, ge=0, le=10000)


class RequestIn(BaseModel):
    message: str = Field(default="", max_length=500)


class DecideIn(BaseModel):
    approve: bool = True
    role: str = Field(default="researcher", max_length=20)


class RoleIn(BaseModel):
    role: str = Field(min_length=3, max_length=20)


class FileSaveIn(BaseModel):
    workspace_kind: Literal["personal", "lab", "class"] = "personal"
    workspace_id: int | None = None
    folder: str = Field(default="", max_length=300)
    processing: dict = Field(default_factory=dict)


class MoveIn(BaseModel):
    folder: str = Field(default="", max_length=300)


class PassportIn(BaseModel):
    title: str = Field(default="", max_length=200)
    description: str = Field(default="", max_length=4000)
    material: str = Field(default="", max_length=200)
    scan_mode: str = Field(default="", max_length=200)
    medium: str = Field(default="", max_length=40)
    probe: str = Field(default="", max_length=200)
    license: str = Field(default="", max_length=80)
    allow_raw_download: bool = True
    allow_fork: bool = True
    allow_comments: bool = True


class ForkIn(BaseModel):
    workspace_kind: Literal["personal", "lab", "class"] = "personal"
    workspace_id: int | None = None
    folder: str = Field(default="", max_length=300)


class VersionIn(BaseModel):
    label: str = Field(default="", max_length=80)
    pipeline: dict = Field(default_factory=dict)


class PinIn(BaseModel):
    x: float = 0
    y: float = 0
    z: float = 0
    title: str = Field(min_length=1, max_length=160)
    body: str = Field(default="", max_length=2000)
    version: int = 0
    camera: dict = Field(default_factory=dict)
    resolved: bool | None = None


class CollectionIn(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=1000)
    is_public: bool = False


class CollectionItemIn(BaseModel):
    file_id: int


# ----------------------------- зависимости -----------------------------


def _bearer(authorization: str | None) -> str | None:
    if not authorization:
        return None
    value = authorization.strip()
    if value.lower().startswith("bearer "):
        return value[7:].strip()
    return None


def current_user(authorization: str | None = Header(default=None)) -> dict | None:
    return core.user_by_token(_bearer(authorization))


def require_user(user: dict | None = Depends(current_user)) -> dict:
    if user is None:
        raise HTTPException(status_code=401, detail="Требуется вход в аккаунт")
    return user


def _fail(exc: Exception, status: int = 400) -> HTTPException:
    return HTTPException(status_code=status, detail=str(exc))


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        REFRESH_COOKIE, token, max_age=core.REFRESH_TTL_DAYS * 24 * 3600,
        path="/api/auth", httponly=True, secure=False, samesite="strict",
    )


def _issue(user: dict, response: Response, request: Request | None) -> dict:
    ua = request.headers.get("user-agent", "") if request else ""
    ip = request.client.host if request and request.client else ""
    access = core.create_session(user["id"], ua, ip)
    refresh = core.create_refresh_token(user["id"])
    _set_refresh_cookie(response, refresh)
    return {"token": access, "user": user}


# -------------------------------- аккаунт --------------------------------


@router.post("/auth/register")
def register(payload: RegisterIn, response: Response, request: Request = None):
    try:
        user = core.register(payload.email, payload.name, payload.password,
                             payload.surname, payload.institution, payload.orcid_id)
    except AccountError as exc:
        raise _fail(exc) from exc
    return _issue(user, response, request)


@router.post("/auth/login")
def login(payload: LoginIn, response: Response, request: Request = None):
    try:
        user = core.authenticate(payload.email, payload.password)
    except AccountError as exc:
        raise _fail(exc, status=401) from exc
    return _issue(user, response, request)


@router.post("/auth/refresh")
def refresh(response: Response, request: Request = None,
            starview_refresh: str | None = Cookie(default=None, alias=REFRESH_COOKIE)):
    rotated = core.rotate_refresh_token(starview_refresh)
    if rotated is None:
        raise HTTPException(status_code=401, detail="Сессия истекла. Войдите снова.")
    _set_refresh_cookie(response, rotated["refresh"])
    return {"token": rotated["access"], "user": rotated["user"]}


@router.post("/auth/logout")
def logout(response: Response, authorization: str | None = Header(default=None),
           starview_refresh: str | None = Cookie(default=None, alias=REFRESH_COOKIE)):
    core.delete_session(_bearer(authorization))
    core.revoke_refresh_token(starview_refresh)
    response.delete_cookie(REFRESH_COOKIE, path="/api/auth")
    return {"success": True}


@router.get("/auth/me")
def me(user: dict | None = Depends(current_user)):
    if user is None:
        return {"user": None, "contexts": core.contexts(None)}
    return {"user": user, "contexts": core.contexts(user)}


@router.patch("/auth/me")
def patch_me(payload: ProfileIn, user: dict = Depends(require_user)):
    try:
        return core.update_account(user["id"], **payload.model_dump(exclude_none=True))
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/auth/password")
def change_password(payload: PasswordIn, user: dict = Depends(require_user)):
    try:
        core.change_password(user["id"], payload.old_password, payload.new_password)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}


@router.get("/public/researchers/{user_id}")
def researcher(user_id: str):
    try:
        return core.public_researcher(user_id)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


# ------------------------------ пространства ------------------------------


@router.get("/workspaces")
def workspaces(user: dict = Depends(require_user)):
    return core.contexts(user)


@router.post("/workspaces")
def create_workspace(payload: WorkspaceIn, user: dict = Depends(require_user)):
    try:
        return core.create_workspace(user, payload.kind, payload.name, payload.is_public)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.get("/workspaces/{workspace_id}")
def workspace_detail(workspace_id: int, user: dict = Depends(require_user)):
    try:
        return core.workspace_detail(workspace_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


@router.patch("/workspaces/{workspace_id}")
def patch_workspace(workspace_id: int, payload: WorkspacePatch, user: dict = Depends(require_user)):
    try:
        return core.update_workspace(workspace_id, user, **payload.model_dump(exclude_none=True))
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/workspaces/{workspace_id}")
def remove_workspace(workspace_id: int, user: dict = Depends(require_user)):
    try:
        core.delete_workspace(workspace_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}


@router.post("/workspaces/{workspace_id}/invites")
def invite(workspace_id: int, payload: InviteIn, user: dict = Depends(require_user)):
    try:
        return core.invite_member(workspace_id, user, payload.email, payload.role)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/workspaces/accept-invite")
def accept_invite(payload: TokenIn, user: dict = Depends(require_user)):
    try:
        return core.accept_invite(payload.token, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/workspaces/join")
def join(payload: CodeIn, user: dict = Depends(require_user)):
    try:
        return core.join_by_code(payload.code, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/workspaces/{workspace_id}/requests")
def request_join(workspace_id: int, payload: RequestIn, user: dict = Depends(require_user)):
    try:
        return core.request_join(workspace_id, user, payload.message)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/workspaces/{workspace_id}/requests/{request_id}/decide")
def decide(workspace_id: int, request_id: int, payload: DecideIn, user: dict = Depends(require_user)):
    try:
        return core.decide_request(workspace_id, request_id, user, payload.approve, payload.role)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/workspaces/{workspace_id}/code")
def rotate_code(workspace_id: int, payload: CodeRotateIn, user: dict = Depends(require_user)):
    try:
        return core.rotate_code(workspace_id, user, payload.ttl_hours, payload.limit)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/workspaces/{workspace_id}/members/{member_id}/role")
def member_role(workspace_id: int, member_id: str, payload: RoleIn, user: dict = Depends(require_user)):
    try:
        return core.set_member_role(workspace_id, user, member_id, payload.role)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/workspaces/{workspace_id}/members/{member_id}")
def member_remove(workspace_id: int, member_id: str, user: dict = Depends(require_user)):
    try:
        core.remove_member(workspace_id, user, member_id)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}


# -------------------------------- файлы --------------------------------


def _kind(value: str) -> str:
    return {"LAB": "lab", "CLASS": "class"}.get(value.upper(), value.lower())


@router.get("/library")
def files(
    workspace_kind: str = "personal",
    workspace_id: int | None = None,
    folder: str | None = None,
    scope: Literal["all", "public", "forks"] = "all",
    query: str = "",
    user: dict = Depends(require_user),
):
    try:
        return {"files": core.list_files(user, _kind(workspace_kind), workspace_id, folder, scope, query)}
    except AccountError as exc:
        raise _fail(exc, status=403) from exc


@router.post("/library/from-session/{session_id}")
def save_session(session_id: str, payload: FileSaveIn = FileSaveIn(), user: dict = Depends(require_user)):
    try:
        document = documents.get(session_id)
    except SpmError as exc:
        raise _fail(exc, status=404) from exc
    if document.size_bytes > MAX_LIBRARY_BYTES:
        raise HTTPException(status_code=413, detail="Файл слишком велик для библиотеки")
    LIBRARY_DIR.mkdir(parents=True, exist_ok=True)
    stored = f"{uuid.uuid4().hex}.spm"
    destination = LIBRARY_DIR / stored
    shutil.copyfile(document.path, destination)
    primary = document.get(None)
    try:
        thumb = document_thumb(document)
    except Exception:
        thumb = None
    try:
        record = core.add_library(
            user,
            filename=document.filename,
            stored_name=stored,
            size_bytes=document.size_bytes,
            rows=int(primary.array.shape[0]),
            cols=int(primary.array.shape[1]),
            channel=primary.name,
            channels=document.channel_names,
            unit=channel_unit(primary.name),
            scale=float(primary.scale or 0),
            thumb=thumb,
            workspace_kind=payload.workspace_kind,
            workspace_id=payload.workspace_id,
            folder=payload.folder,
            processing=payload.processing,
        )
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    return record


@router.get("/library/{file_id}")
def get_file(file_id: int, user: dict | None = Depends(current_user)):
    try:
        record = core.get_file(file_id, user)
        if record["visibility"] == "public":
            core.increment_views(file_id)
        record["pins"] = core.list_pins(file_id, user)
        record["versions"] = core.list_versions(file_id, user)
        return record
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


class FileOpenResponse(UploadResponse):
    library_id: int
    annotations: list[dict] = []
    library: dict | None = None
    versions: list[dict] = []


@router.get("/library/{file_id}/open", response_model=FileOpenResponse)
def open_file(file_id: int, user: dict | None = Depends(current_user)):
    try:
        record = core.get_file(file_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc
    path = LIBRARY_DIR / record["stored_name"]
    if not path.is_file():
        raise HTTPException(status_code=410, detail="Файл потерян на диске")
    raw = path.read_bytes()
    try:
        document = open_document(record["filename"], raw)
    except SpmError as exc:
        raise _fail(exc, status=422) from exc
    documents.add(document)
    summary = document.summary()
    try:
        pins = core.list_pins(file_id, user)
        versions = core.list_versions(file_id, user)
    except AccountError:
        pins, versions = [], []
    # Пометки, встроенные в сам .spm, показываем вместе с серверными.
    embedded = annotation_store.extract(raw) or {}
    for index, mark in enumerate(embedded.get("annotations") or []):
        if not isinstance(mark, dict):
            continue
        pins.append(
            {
                **mark,
                "id": f"embedded-{index}",
                "col": mark.get("col", mark.get("x", 0)),
                "row": mark.get("row", mark.get("y", 0)),
                "author_name": mark.get("author_name", "Из файла"),
                "embedded": True,
            }
        )
    if record["visibility"] == "public":
        core.increment_views(file_id)
    return FileOpenResponse(
        session_id=summary["session_id"],
        filename=summary["filename"],
        size_bytes=summary["size_bytes"],
        channels=summary["channels"],
        default_channel=summary["default_channel"],
        labels=summary["labels"],
        units=summary["units"],
        rows=summary["rows"],
        cols=summary["cols"],
        min=summary["min"],
        max=summary["max"],
        errors=summary["errors"],
        data=channel_payload(document.get(None)),
        library_id=file_id,
        annotations=pins,
        library=record,
        versions=versions,
    )


@router.post("/library/{file_id}/annotated")
def export_annotated(file_id: int, user: dict | None = Depends(current_user)):
    """Скачать .spm с пометками, встроенными в конец файла."""
    try:
        record = core.get_file(file_id, user)
        pins = core.list_pins(file_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc
    path = LIBRARY_DIR / record["stored_name"]
    if not path.is_file():
        raise HTTPException(status_code=410, detail="Файл потерян на диске")
    raw = path.read_bytes()
    # Пометки, уже лежащие в файле, сохраняем вместе с серверными.
    existing = (annotation_store.extract(raw) or {}).get("annotations") or []
    payload = {
        "format": "starview-annotations-v1",
        "file": record["filename"],
        "annotations": [
            *existing,
            *[
                {key: pin.get(key) for key in ("x", "y", "z", "width", "height", "title", "body", "author_name", "created_at")}
                for pin in pins
            ],
        ],
    }
    data = annotation_store.embed(raw, payload)
    name = record["filename"]
    if name.lower().endswith(".spm"):
        name = name[:-4]
    header_name = f"annotated-{name}.spm"
    return Response(
        content=data,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(header_name)}"},
    )


@router.patch("/library/{file_id}/folder")
def move_file(file_id: int, payload: MoveIn, user: dict = Depends(require_user)):
    try:
        return core.move_file(file_id, user, payload.folder)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/library/{file_id}")
def delete_file(file_id: int, user: dict = Depends(require_user)):
    try:
        stored = core.delete_file(file_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc
    (LIBRARY_DIR / stored).unlink(missing_ok=True)
    return {"success": True}


@router.post("/library/{file_id}/publish")
def publish(file_id: int, payload: PassportIn, user: dict = Depends(require_user)):
    try:
        return core.publish_file(
            file_id, user, payload.model_dump(exclude={"allow_raw_download", "allow_fork", "allow_comments"}),
            payload.allow_raw_download, payload.allow_fork, payload.allow_comments,
        )
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/library/{file_id}/unpublish")
def unpublish(file_id: int, user: dict = Depends(require_user)):
    try:
        return core.unpublish_file(file_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/library/{file_id}/fork")
def fork(file_id: int, payload: ForkIn = ForkIn(), user: dict = Depends(require_user)):
    try:
        return core.fork_file(file_id, user, payload.workspace_kind, payload.workspace_id, payload.folder)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.get("/library/{file_id}/versions")
def versions(file_id: int, user: dict | None = Depends(current_user)):
    try:
        return {"versions": core.list_versions(file_id, user)}
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


@router.post("/library/{file_id}/versions")
def add_version(file_id: int, payload: VersionIn, user: dict = Depends(require_user)):
    try:
        return core.add_version(file_id, user, payload.label, payload.pipeline)
    except AccountError as exc:
        raise _fail(exc) from exc


# --------------------------------- пины ---------------------------------


@router.get("/library/{file_id}/pins")
def pins(file_id: int, user: dict | None = Depends(current_user)):
    try:
        return {"pins": core.list_pins(file_id, user)}
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


@router.post("/library/{file_id}/pins")
def add_pin(file_id: int, payload: PinIn, user: dict = Depends(require_user)):
    try:
        return core.add_pin(file_id, user, payload.x, payload.y, payload.z, payload.title,
                            payload.body, payload.version, payload.camera)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.patch("/pins/{pin_id}")
def patch_pin(pin_id: int, payload: PinIn, user: dict = Depends(require_user)):
    try:
        return core.update_pin(pin_id, user, title=payload.title, body=payload.body,
                               resolved=payload.resolved)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/pins/{pin_id}")
def delete_pin(pin_id: int, user: dict = Depends(require_user)):
    try:
        core.delete_pin(pin_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}


# ---------------------------- публичный каталог ----------------------------


@router.get("/public/files")
def public_files(query: str = "", medium: str = "", verified: bool = False,
                 raw_only: bool = False, scan_mode: str = ""):
    files = core.public_files(query, medium, verified, raw_only, scan_mode)
    # Превью тяжёлое (base64 float-карта на файл). В списке оно не нужно:
    # карточки догружают миниатюру отдельным запросом и показывают кэш.
    for item in files:
        item["thumb"] = ""
    return {"files": files}


@router.get("/public/thumb/{file_id}")
def public_thumb(file_id: int):
    try:
        record = core.get_file(file_id, None, public_only=True)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc
    return {"thumb": record.get("thumb") or ""}


@router.get("/public/files/{file_id}")
def public_file(file_id: int):
    try:
        record = core.get_file(file_id, None, public_only=True)
        record["pins"] = core.list_pins(file_id, None)
        record["versions"] = core.list_versions(file_id, None)
        core.increment_views(file_id)
        return record
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


# ------------------------------- коллекции -------------------------------


@router.get("/collections")
def collections(public: bool = False, user: dict | None = Depends(current_user)):
    # Публичная вкладка показывает коллекции всех авторов, даже если
    # пользователь вошёл в аккаунт. Иначе ему были бы видны только свои.
    return {"collections": core.list_collections(user, public)}


@router.post("/collections")
def create_collection(payload: CollectionIn, user: dict = Depends(require_user)):
    try:
        return core.create_collection(user, payload.title, payload.description, payload.is_public)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/collections/{collection_id}")
def delete_collection(collection_id: int, user: dict = Depends(require_user)):
    try:
        core.delete_collection(collection_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc
    return {"success": True}


@router.get("/collections/{collection_id}")
def collection_files(collection_id: int, user: dict | None = Depends(current_user)):
    try:
        return {"files": core.collection_files(collection_id, user)}
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


@router.post("/collections/{collection_id}/items")
def add_item(collection_id: int, payload: CollectionItemIn, user: dict = Depends(require_user)):
    try:
        return core.add_collection_item(collection_id, user, payload.file_id)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/collections/{collection_id}/items/{file_id}")
def remove_item(collection_id: int, file_id: int, user: dict = Depends(require_user)):
    try:
        core.remove_collection_item(collection_id, user, file_id)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}


# ------------------------------ учебный класс ------------------------------


@router.get("/health/accounts")
def health():
    return {"status": "ok", "db": str(core.DB_FILE)}
