"""Маршруты аккаунтов, классов, библиотеки и пометок."""

from __future__ import annotations

import csv
import io
import shutil
import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

from backend.accounts import store as accounts
from backend.accounts.store import AccountError
from backend.afm.reader import SpmError
from backend.afm.service import channel_payload, document_thumb, open_document
from backend.api.routes import store as documents
from backend.api.schemas import UploadResponse
from backend.config import LIBRARY_DIR, MAX_LIBRARY_BYTES

router = APIRouter(prefix="/api", tags=["accounts"])


# ------------------------------- схемы -------------------------------


class RegisterIn(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    name: str = Field(min_length=2, max_length=60)
    password: str = Field(min_length=6, max_length=200)
    role: Literal["student", "assistant", "teacher", "observer", "admin"] = "student"


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=1, max_length=200)
    totp_code: str = Field(default="", max_length=12)


class ProfileIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=60)
    role: Literal["student", "assistant", "teacher", "observer", "admin"] | None = None
    bio: str | None = Field(default=None, max_length=500)
    group_name: str | None = Field(default=None, max_length=80)
    avatar_color: str | None = Field(default=None, max_length=20)
    locale: Literal["ru", "be", "en"] | None = None
    status: Literal["active", "disabled"] | None = None


class ClassIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    subject: str = Field(default="", max_length=80)
    description: str = Field(default="", max_length=2000)
    semester: str = Field(default="", max_length=80)
    group_name: str = Field(default="", max_length=80)
    color: str = Field(default="", max_length=20)
    starts_at: str = Field(default="", max_length=40)
    ends_at: str = Field(default="", max_length=40)
    allow_student_files: bool = False
    default_deadline_days: int = Field(default=7, ge=1, le=60)
    kind: Literal["educational", "research"] = "educational"


class ClassUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    subject: str | None = Field(default=None, max_length=80)
    description: str | None = Field(default=None, max_length=2000)
    semester: str | None = Field(default=None, max_length=80)
    group_name: str | None = Field(default=None, max_length=80)
    status: Literal["active", "archived"] | None = None
    color: str | None = Field(default=None, max_length=20)
    starts_at: str | None = Field(default=None, max_length=40)
    ends_at: str | None = Field(default=None, max_length=40)
    allow_student_files: bool | None = None
    default_deadline_days: int | None = Field(default=None, ge=1, le=60)


class JoinIn(BaseModel):
    code: str = Field(min_length=4, max_length=12)


class ClassFileIn(BaseModel):
    library_id: int


class LibrarySaveIn(BaseModel):
    is_public: bool = False


class PublicIn(BaseModel):
    is_public: bool


class AnnotationIn(BaseModel):
    col: float = Field(ge=0)
    row: float = Field(ge=0)
    title: str = Field(min_length=1, max_length=160)
    body: str = Field(default="", max_length=2000)
    channel: str = Field(default="", max_length=80)
    class_id: int | None = None
    status: Literal["open", "resolved"] | None = None
    priority: Literal["low", "normal", "high"] | None = None


class LibraryOpenResponse(UploadResponse):
    library_id: int
    annotations: list[dict] = []
    library: dict | None = None


class StaffIn(BaseModel):
    user_id: int
    role: Literal["co_teacher", "assistant", "observer"] = "co_teacher"


class GroupIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)


class GroupMemberIn(BaseModel):
    user_id: int


class AssignmentIn(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=4000)
    instructions: str = Field(default="", max_length=8000)
    kind: Literal["report", "measurement", "annotation", "file", "quiz"] = "report"
    deadline: str = Field(default="", max_length=40)
    max_points: int = Field(default=100, ge=1, le=1000)
    rubric: list[dict] = Field(default_factory=list)
    target: Literal["all", "group", "selected"] = "all"
    target_group_id: int | None = None
    target_user_ids: list[int] = Field(default_factory=list)
    materials: list[int] = Field(default_factory=list)
    status: Literal["draft", "published", "closed"] | None = None


class AssignmentUpdateIn(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    instructions: str | None = Field(default=None, max_length=8000)
    kind: Literal["report", "measurement", "annotation", "file", "quiz"] | None = None
    deadline: str | None = Field(default=None, max_length=40)
    max_points: int | None = Field(default=None, ge=1, le=1000)
    rubric: list[dict] | None = None
    target: Literal["all", "group", "selected"] | None = None
    target_group_id: int | None = None
    target_user_ids: list[int] | None = None
    materials: list[int] | None = None
    status: Literal["draft", "published", "closed"] | None = None


class SubmissionIn(BaseModel):
    content: dict = Field(default_factory=dict)
    file_library_id: int | None = None
    as_draft: bool = False


class GradeIn(BaseModel):
    grade: float | None = None
    feedback: str = Field(default="", max_length=4000)
    status: Literal["graded", "returned"] = "graded"


class CommentIn(BaseModel):
    body: str = Field(min_length=1, max_length=4000)


class AnnouncementIn(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    body: str = Field(default="", max_length=8000)
    pinned: bool = False
    target: Literal["all", "students", "staff"] = "all"


# ----------------------------- зависимости -----------------------------


def _bearer(authorization: str | None) -> str | None:
    if not authorization:
        return None
    value = authorization.strip()
    if value.lower().startswith("bearer "):
        return value[7:].strip()
    return None


def current_user(authorization: str | None = Header(default=None)) -> dict | None:
    return accounts.user_by_token(_bearer(authorization))


def require_user(user: dict | None = Depends(current_user)) -> dict:
    if user is None:
        raise HTTPException(status_code=401, detail="Требуется вход в аккаунт")
    return user


def _fail(exc: Exception, status: int = 400) -> HTTPException:
    return HTTPException(status_code=status, detail=str(exc))


# -------------------------------- аккаунт --------------------------------


@router.post("/auth/register")
def register(payload: RegisterIn, request: Request = None):
    try:
        user = accounts.register(payload.email, payload.name, payload.password, payload.role)
    except AccountError as exc:
        raise _fail(exc) from exc
    ua = request.headers.get("user-agent", "") if request else ""
    ip = request.client.host if request and request.client else ""
    token = accounts.create_session(user["id"], ua, ip)
    return {"token": token, "user": user}


@router.post("/auth/login")
def login(payload: LoginIn, request: Request = None):
    try:
        user = accounts.authenticate(payload.email, payload.password, payload.totp_code)
    except AccountError as exc:
        raise _fail(exc, status=401) from exc
    ua = request.headers.get("user-agent", "") if request else ""
    ip = request.client.host if request and request.client else ""
    token = accounts.create_session(user["id"], ua, ip)
    return {"token": token, "user": user}


@router.delete("/auth/me")
def delete_me(payload: PasswordIn, user: dict = Depends(require_user), authorization: str | None = Header(default=None)):
    try:
        accounts.delete_account(user, payload.password)
    except AccountError as exc:
        raise _fail(exc) from exc
    accounts.delete_session(_bearer(authorization))
    return {"success": True}


@router.post("/auth/password")
def change_password(payload: PasswordChangeIn, user: dict = Depends(require_user)):
    try:
        accounts.change_password(user, payload.old_password, payload.new_password)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}


@router.post("/auth/logout")
def logout(authorization: str | None = Header(default=None)):
    accounts.delete_session(_bearer(authorization))
    return {"success": True}


@router.get("/auth/sessions")
def list_sessions(user: dict = Depends(require_user), authorization: str | None = Header(default=None)):
    return {"sessions": accounts.list_sessions(user, _bearer(authorization))}


@router.delete("/auth/sessions/{token_hash}")
def revoke_session(token_hash: str, user: dict = Depends(require_user)):
    accounts.revoke_session(user, token_hash)
    return {"success": True}


@router.post("/auth/sessions/revoke-others")
def revoke_other_sessions(user: dict = Depends(require_user), authorization: str | None = Header(default=None)):
    n = accounts.revoke_other_sessions(user, _bearer(authorization))
    return {"revoked": n}


class TwoFactorIn(BaseModel):
    code: str = Field(default="", max_length=12)
    password: str = Field(default="", max_length=200)


class PasswordIn(BaseModel):
    password: str = Field(default="", max_length=200)


class PasswordChangeIn(BaseModel):
    old_password: str = Field(default="", max_length=200)
    new_password: str = Field(min_length=6, max_length=200)


@router.post("/auth/2fa/setup")
def two_factor_setup(user: dict = Depends(require_user)):
    try:
        return accounts.setup_2fa(user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/auth/2fa/verify")
def two_factor_verify(payload: TwoFactorIn, user: dict = Depends(require_user)):
    try:
        result = accounts.verify_2fa(user, payload.code)
        return {"user": result["user"], "recovery_codes": result.get("recovery_codes", [])}
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/auth/2fa/disable")
def two_factor_disable(payload: TwoFactorIn, user: dict = Depends(require_user)):
    try:
        return {"user": accounts.disable_2fa(user, payload.password)}
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/auth/2fa/recovery/regenerate")
def recovery_regenerate(payload: TwoFactorIn, user: dict = Depends(require_user)):
    try:
        codes = accounts.regenerate_recovery_codes(user, payload.password)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"recovery_codes": codes}


@router.get("/auth/me")
def me(user: dict | None = Depends(current_user)):
    if user is None:
        return {"user": None, "classes": [], "counts": {"library": 0, "favorites": 0}}
    try:
        accounts.touch_last_seen(user["id"])
    except Exception:
        pass
    classes = accounts.list_classes(user)
    library = accounts.list_library(user, "mine")
    favorites = accounts.list_library(user, "favorites")
    notifications = accounts.list_notifications(user, unread_only=True, limit=5)
    return {
        "user": user,
        "classes": classes,
        "counts": {
            "library": len(library),
            "favorites": len(favorites),
            "classes": len(classes),
            "notifications": len(notifications),
        },
    }


@router.patch("/auth/me")
def patch_me(payload: ProfileIn, user: dict = Depends(require_user)):
    try:
        return accounts.update_profile(
            user["id"],
            name=payload.name,
            role=payload.role,
            bio=payload.bio,
            group_name=payload.group_name,
            avatar_color=payload.avatar_color,
            locale=payload.locale,
            status=payload.status,
        )
    except AccountError as exc:
        raise _fail(exc) from exc


# -------------------------------- уведомления --------------------------------


@router.get("/notifications")
def list_notifications(unread: bool = False, user: dict = Depends(require_user)):
    return accounts.list_notifications(user, unread_only=unread)


@router.post("/notifications/{notification_id}/read")
def read_notification(notification_id: int, user: dict = Depends(require_user)):
    accounts.mark_notification_read(notification_id, user)
    return {"success": True}


@router.post("/notifications/read-all")
def read_all_notifications(user: dict = Depends(require_user)):
    accounts.mark_all_notifications_read(user)
    return {"success": True}


# -------------------------------- классы --------------------------------


@router.get("/classes")
def list_classes(user: dict = Depends(require_user)):
    return accounts.list_classes(user)


@router.post("/classes")
def create_class(payload: ClassIn, user: dict = Depends(require_user)):
    try:
        return accounts.create_class(
            user,
            payload.name,
            payload.subject,
            payload.description,
            payload.semester,
            payload.group_name,
            payload.color,
            payload.starts_at,
            payload.ends_at,
            payload.allow_student_files,
            payload.default_deadline_days,
            payload.kind,
        )
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/classes/join")
def join_class(payload: JoinIn, user: dict = Depends(require_user)):
    try:
        return accounts.join_class(user, payload.code)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.get("/classes/{class_id}")
def class_detail(class_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.class_detail(class_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


@router.patch("/classes/{class_id}")
def update_class(class_id: int, payload: ClassUpdateIn, user: dict = Depends(require_user)):
    try:
        fields = payload.model_dump(exclude_none=True)
        return accounts.update_class(class_id, user, **fields)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/classes/{class_id}/archive")
def archive_class(class_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.archive_class(class_id, user, True)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/classes/{class_id}/unarchive")
def unarchive_class(class_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.archive_class(class_id, user, False)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/classes/{class_id}/regenerate-code")
def regenerate_code(class_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.regenerate_code(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/classes/{class_id}/invite-expiry")
def set_invite_expiry(class_id: int, expires_at: str = "", user: dict = Depends(require_user)):
    try:
        return accounts.set_invite_expiry(class_id, user, expires_at)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/classes/{class_id}")
def delete_class(class_id: int, user: dict = Depends(require_user)):
    try:
        accounts.delete_class(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}


# staff
@router.post("/classes/{class_id}/staff")
def add_staff(class_id: int, payload: StaffIn, user: dict = Depends(require_user)):
    try:
        accounts.add_staff(class_id, user, payload.user_id, payload.role)
        return accounts.class_detail(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/classes/{class_id}/staff/{member_id}")
def remove_staff(class_id: int, member_id: int, user: dict = Depends(require_user)):
    try:
        accounts.remove_staff(class_id, user, member_id)
        return accounts.class_detail(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


# groups
@router.post("/classes/{class_id}/groups")
def create_group(class_id: int, payload: GroupIn, user: dict = Depends(require_user)):
    try:
        result = accounts.create_group(class_id, user, payload.name)
        return result
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/classes/{class_id}/groups/{group_id}")
def delete_group(class_id: int, group_id: int, user: dict = Depends(require_user)):
    try:
        accounts.delete_group(class_id, group_id, user)
        return {"success": True}
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/classes/{class_id}/groups/{group_id}/members")
def add_group_member(class_id: int, group_id: int, payload: GroupMemberIn, user: dict = Depends(require_user)):
    try:
        accounts.add_group_member(group_id, payload.user_id, user)
        return {"success": True}
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/classes/{class_id}/groups/{group_id}/members/{user_id}")
def remove_group_member(class_id: int, group_id: int, user_id: int, user: dict = Depends(require_user)):
    try:
        accounts.remove_group_member(group_id, user_id, user)
        return {"success": True}
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/classes/{class_id}/files")
def share_file(class_id: int, payload: ClassFileIn, user: dict = Depends(require_user)):
    try:
        accounts.add_class_file(class_id, payload.library_id, user)
        return accounts.class_detail(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/classes/{class_id}/files/{library_id}")
def unshare_file(class_id: int, library_id: int, user: dict = Depends(require_user)):
    try:
        accounts.remove_class_file(class_id, library_id, user)
        return accounts.class_detail(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/classes/{class_id}/members/{member_id}")
def remove_member(class_id: int, member_id: int, user: dict = Depends(require_user)):
    try:
        accounts.remove_member(class_id, member_id, user)
        return accounts.class_detail(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


# ------------------------------ задания ------------------------------


@router.get("/classes/{class_id}/assignments")
def list_assignments(class_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.list_assignments(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/classes/{class_id}/assignments")
def create_assignment(class_id: int, payload: AssignmentIn, user: dict = Depends(require_user)):
    try:
        fields = payload.model_dump()
        return accounts.create_assignment(class_id, user, **fields)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.get("/assignments/{assignment_id}")
def get_assignment(assignment_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.get_assignment(assignment_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


@router.patch("/assignments/{assignment_id}")
def update_assignment(assignment_id: int, payload: AssignmentUpdateIn, user: dict = Depends(require_user)):
    try:
        fields = payload.model_dump(exclude_none=True)
        return accounts.update_assignment(assignment_id, user, **fields)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/assignments/{assignment_id}")
def delete_assignment(assignment_id: int, user: dict = Depends(require_user)):
    try:
        accounts.delete_assignment(assignment_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}


@router.post("/assignments/{assignment_id}/submit")
def submit_assignment(assignment_id: int, payload: SubmissionIn, user: dict = Depends(require_user)):
    try:
        return accounts.submit_assignment(
            assignment_id,
            user,
            content=payload.content,
            file_library_id=payload.file_library_id,
            as_draft=payload.as_draft,
        )
    except AccountError as exc:
        raise _fail(exc) from exc


@router.get("/submissions/{submission_id}")
def get_submission(submission_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.get_submission(submission_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


@router.post("/submissions/{submission_id}/grade")
def grade_submission(submission_id: int, payload: GradeIn, user: dict = Depends(require_user)):
    try:
        return accounts.grade_submission(submission_id, user, payload.grade, payload.feedback, payload.status)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/submissions/{submission_id}/comments")
def add_comment(submission_id: int, payload: CommentIn, user: dict = Depends(require_user)):
    try:
        return accounts.add_submission_comment(submission_id, user, payload.body)
    except AccountError as exc:
        raise _fail(exc) from exc


# ------------------------------ объявления ------------------------------


@router.get("/classes/{class_id}/announcements")
def list_announcements(class_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.list_announcements(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/classes/{class_id}/announcements")
def create_announcement(class_id: int, payload: AnnouncementIn, user: dict = Depends(require_user)):
    try:
        return accounts.create_announcement(class_id, user, payload.title, payload.body, payload.pinned, payload.target)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/announcements/{announcement_id}")
def delete_announcement(announcement_id: int, user: dict = Depends(require_user)):
    try:
        accounts.delete_announcement(announcement_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}


@router.post("/announcements/{announcement_id}/read")
def read_announcement(announcement_id: int, user: dict = Depends(require_user)):
    try:
        accounts.mark_announcement_read(announcement_id, user)
    except Exception:
        pass
    return {"success": True}


# ------------------------------ прогресс ------------------------------


@router.get("/progress/me")
def my_progress(class_id: int | None = None, user: dict = Depends(require_user)):
    try:
        return accounts.student_progress(user, class_id)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.get("/classes/{class_id}/progress")
def class_progress(class_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.class_progress(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.get("/classes/{class_id}/export.csv")
def export_csv(class_id: int, user: dict = Depends(require_user)):
    try:
        csv_text = accounts.export_class_csv(class_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc
    return PlainTextResponse(csv_text, media_type="text/csv; charset=utf-8")


# ------------------------------ аудит ------------------------------


@router.get("/audit")
def list_audit(target_type: str = "", target_id: int | None = None, limit: int = 100, user: dict = Depends(require_user)):
    try:
        return accounts.list_audit(user, target_type, target_id, limit)
    except AccountError as exc:
        raise _fail(exc) from exc


# ------------------------------ библиотека ------------------------------


@router.get("/library")
def list_library(
    scope: Literal["mine", "favorites", "public", "class"] = "mine",
    class_id: int | None = None,
    user: dict = Depends(require_user),
):
    try:
        return accounts.list_library(user, scope, class_id)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.post("/library/from-session/{session_id}")
def save_session(
    session_id: str,
    payload: LibrarySaveIn | None = None,
    user: dict = Depends(require_user),
):
    try:
        document = documents.get(session_id)
    except SpmError as exc:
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
        return accounts.add_library(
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
        )
    except Exception:
        destination.unlink(missing_ok=True)
        raise


@router.get("/library/{library_id}/open", response_model=LibraryOpenResponse)
def open_library(library_id: int, user: dict = Depends(require_user)):
    try:
        record = accounts.get_library(library_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc

    path = LIBRARY_DIR / record["stored_name"]
    if not path.is_file():
        raise HTTPException(status_code=410, detail="Файл библиотеки потерян на диске")

    try:
        document = open_document(record["filename"], path.read_bytes())
    except SpmError as exc:
        raise _fail(exc, status=422) from exc

    documents.add(document)
    summary = document.summary()
    annotations = accounts.list_annotations(library_id, user)
    try:
        accounts.touch_last_seen(user["id"])
    except Exception:
        pass
    return LibraryOpenResponse(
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
        library_id=library_id,
        annotations=annotations,
        library=record,
    )


@router.post("/library/{library_id}/favorite")
def favorite(library_id: int, user: dict = Depends(require_user)):
    try:
        value = accounts.toggle_favorite(library_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc
    return {"favorite": value}


@router.patch("/library/{library_id}")
def patch_library(library_id: int, payload: PublicIn, user: dict = Depends(require_user)):
    try:
        return accounts.set_public(library_id, user, payload.is_public)
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/library/{library_id}")
def delete_library(library_id: int, user: dict = Depends(require_user)):
    try:
        stored_name = accounts.delete_library(library_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc
    (LIBRARY_DIR / stored_name).unlink(missing_ok=True)
    return {"success": True}


# -------------------------------- пометки --------------------------------


@router.get("/library/{library_id}/annotations")
def list_annotations(library_id: int, user: dict = Depends(require_user)):
    try:
        return accounts.list_annotations(library_id, user)
    except AccountError as exc:
        raise _fail(exc, status=404) from exc


@router.post("/library/{library_id}/annotations")
def add_annotation(library_id: int, payload: AnnotationIn, user: dict = Depends(require_user)):
    try:
        return accounts.add_annotation(
            library_id,
            user,
            payload.col,
            payload.row,
            payload.title,
            payload.body,
            payload.channel,
            payload.class_id,
        )
    except AccountError as exc:
        raise _fail(exc) from exc


@router.patch("/annotations/{annotation_id}")
def patch_annotation(annotation_id: int, payload: AnnotationIn, user: dict = Depends(require_user)):
    # обновление статуса/приоритета
    try:
        with accounts.db() as connection:
            row = connection.execute("SELECT * FROM annotations WHERE id = ?", (annotation_id,)).fetchone()
            if row is None:
                raise AccountError("Пометка не найдена")
            fields = []
            values = []
            if payload.status is not None:
                fields.append("status = ?")
                values.append(payload.status)
            if payload.priority is not None:
                fields.append("priority = ?")
                values.append(payload.priority)
            if payload.title:
                fields.append("title = ?")
                values.append(payload.title[:160])
            if payload.body is not None:
                fields.append("body = ?")
                values.append(payload.body[:2000])
            if fields:
                fields.append("updated_at = ?")
                values.append(accounts._now())
                values.append(annotation_id)
                connection.execute(f"UPDATE annotations SET {', '.join(fields)} WHERE id = ?", values)
        return {"success": True}
    except AccountError as exc:
        raise _fail(exc) from exc


@router.delete("/annotations/{annotation_id}")
def delete_annotation(annotation_id: int, user: dict = Depends(require_user)):
    try:
        accounts.delete_annotation(annotation_id, user)
    except AccountError as exc:
        raise _fail(exc) from exc
    return {"success": True}
