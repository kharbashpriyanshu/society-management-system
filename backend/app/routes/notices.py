from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
import shutil

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models, schemas
from ..core.security import get_current_user
from ..services.email_service import send_email, smtp_is_configured

router = APIRouter(prefix="/notices", tags=["Notice Board"])


def _parse_datetime(value: str | None) -> datetime | None:
    if value is None:
        return None

    cleaned = value.strip()
    if not cleaned:
        return None

    normalized = cleaned.replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid expiry_date format. Use ISO datetime.")

    if parsed.tzinfo is not None:
        parsed = parsed.astimezone(timezone.utc).replace(tzinfo=None)
    return parsed


def _save_pdf(attachment: UploadFile | None) -> str | None:
    if attachment is None:
        return None

    ext = Path(attachment.filename or "").suffix.lower()
    if ext != ".pdf":
        raise HTTPException(status_code=400, detail="Only PDF attachment is allowed")

    uploads_dir = Path("uploads/notices")
    uploads_dir.mkdir(parents=True, exist_ok=True)
    file_name = f"notice_{int(datetime.utcnow().timestamp())}_{uuid4().hex[:8]}.pdf"
    file_path = uploads_dir / file_name

    with open(file_path, "wb") as output_file:
        shutil.copyfileobj(attachment.file, output_file)

    return str(file_path)


def _remove_file(path: str | None):
    if not path:
        return
    try:
        file_path = Path(path)
        if file_path.exists():
            file_path.unlink()
    except OSError:
        return


def _can_manage_notices(current_user: models.User):
    if current_user.role not in ["admin", "society_manager"]:
        raise HTTPException(status_code=403, detail="Only admin or society manager can manage notices")


def _resolve_target_society_id(
    current_user: models.User,
    society_id: int | None
) -> int:
    if current_user.role == "society_manager":
        if not current_user.society_id:
            raise HTTPException(status_code=400, detail="Society manager account is not linked to a society")
        return current_user.society_id

    if current_user.role == "admin":
        if society_id:
            return society_id
        if current_user.society_id:
            return current_user.society_id
        raise HTTPException(status_code=400, detail="society_id is required for admin-created notices")

    raise HTTPException(status_code=403, detail="Not authorized")


def _check_notice_access(notice: models.Notice, current_user: models.User):
    if current_user.role == "admin":
        return

    if not current_user.society_id or notice.society_id != current_user.society_id:
        raise HTTPException(status_code=403, detail="Notice belongs to a different society")


def _attach_notice_read_metadata(
    notices: list[models.Notice],
    current_user: models.User,
    db: Session
):
    if not notices:
        return

    notice_ids = [notice.id for notice in notices]

    read_count_rows = db.query(
        models.NoticeRead.notice_id,
        func.count(models.NoticeRead.id)
    ).filter(
        models.NoticeRead.notice_id.in_(notice_ids)
    ).group_by(
        models.NoticeRead.notice_id
    ).all()
    read_count_map = {row[0]: int(row[1]) for row in read_count_rows}

    user_reads = db.query(models.NoticeRead).filter(
        models.NoticeRead.notice_id.in_(notice_ids),
        models.NoticeRead.user_id == current_user.id
    ).all()
    user_read_map = {read.notice_id: read for read in user_reads}

    for notice in notices:
        read_record = user_read_map.get(notice.id)
        notice.is_read = bool(read_record)
        notice.read_at = read_record.read_at if read_record else None
        notice.read_count = read_count_map.get(notice.id, 0)


def _dispatch_notice_email(notice: models.Notice, db: Session):
    if not smtp_is_configured():
        return

    recipients = db.query(models.User).filter(
        models.User.society_id == notice.society_id,
        models.User.role.in_(["resident", "guard", "society_manager"])
    ).all()

    subject = f"Society Notice: {notice.title}"
    body_lines = [
        f"Notice Title: {notice.title}",
        "",
        notice.content,
        "",
        f"Pinned: {'Yes' if notice.is_pinned else 'No'}",
        f"Expiry: {notice.expiry_date.isoformat() if notice.expiry_date else 'No expiry'}",
    ]
    body = "\n".join(body_lines)

    for recipient in recipients:
        send_email(
            to_email=recipient.email,
            subject=subject,
            body=body,
            attachment_path=notice.attachment_path
        )


@router.get("", response_model=list[schemas.NoticeResponse])
def list_notices(
    include_expired: bool = False,
    society_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    query = db.query(models.Notice)

    if current_user.role == "admin":
        if society_id:
            query = query.filter(models.Notice.society_id == society_id)
    else:
        if not current_user.society_id:
            return []
        query = query.filter(models.Notice.society_id == current_user.society_id)

    if not include_expired:
        now = datetime.utcnow()
        query = query.filter(
            or_(models.Notice.expiry_date.is_(None), models.Notice.expiry_date >= now)
        )

    notices = query.order_by(models.Notice.is_pinned.desc(), models.Notice.created_at.desc()).all()
    _attach_notice_read_metadata(notices, current_user, db)
    return notices


@router.post("", response_model=schemas.NoticeResponse)
def create_notice(
    title: str = Form(...),
    content: str = Form(...),
    expiry_date: str | None = Form(None),
    is_pinned: bool = Form(False),
    society_id: int | None = Form(None),
    send_email_notification: bool = Form(True),
    attachment: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    _can_manage_notices(current_user)

    target_society_id = _resolve_target_society_id(current_user, society_id)
    attachment_path = _save_pdf(attachment)
    parsed_expiry = _parse_datetime(expiry_date) if expiry_date is not None else None

    notice = models.Notice(
        title=title.strip(),
        content=content.strip(),
        expiry_date=parsed_expiry,
        is_pinned=is_pinned,
        attachment_path=attachment_path,
        created_by_user_id=current_user.id,
        society_id=target_society_id,
    )

    db.add(notice)
    db.commit()
    db.refresh(notice)

    # Creator is treated as read.
    creator_read = models.NoticeRead(
        notice_id=notice.id,
        user_id=current_user.id,
        read_at=datetime.utcnow()
    )
    db.add(creator_read)
    db.commit()

    if send_email_notification:
        _dispatch_notice_email(notice, db)

    notice.is_read = True
    notice.read_at = creator_read.read_at
    notice.read_count = 1
    return notice


@router.put("/{notice_id}", response_model=schemas.NoticeResponse)
def update_notice(
    notice_id: int,
    title: str | None = Form(None),
    content: str | None = Form(None),
    expiry_date: str | None = Form(None),
    is_pinned: bool | None = Form(None),
    remove_attachment: bool = Form(False),
    society_id: int | None = Form(None),
    send_email_notification: bool = Form(False),
    attachment: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    _can_manage_notices(current_user)

    notice = db.query(models.Notice).filter(models.Notice.id == notice_id).first()
    if not notice:
        raise HTTPException(status_code=404, detail="Notice not found")

    _check_notice_access(notice, current_user)

    if title is not None:
        notice.title = title.strip()
    if content is not None:
        notice.content = content.strip()
    if is_pinned is not None:
        notice.is_pinned = is_pinned
    if expiry_date is not None:
        notice.expiry_date = _parse_datetime(expiry_date)

    if current_user.role == "admin" and society_id is not None:
        notice.society_id = society_id

    if remove_attachment:
        _remove_file(notice.attachment_path)
        notice.attachment_path = None

    if attachment is not None:
        new_attachment_path = _save_pdf(attachment)
        _remove_file(notice.attachment_path)
        notice.attachment_path = new_attachment_path

    db.commit()
    db.refresh(notice)

    if send_email_notification:
        _dispatch_notice_email(notice, db)

    _attach_notice_read_metadata([notice], current_user, db)
    return notice


@router.delete("/{notice_id}")
def delete_notice(
    notice_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    _can_manage_notices(current_user)

    notice = db.query(models.Notice).filter(models.Notice.id == notice_id).first()
    if not notice:
        raise HTTPException(status_code=404, detail="Notice not found")

    _check_notice_access(notice, current_user)
    _remove_file(notice.attachment_path)
    db.delete(notice)
    db.commit()
    return {"message": "Notice deleted successfully"}


@router.post("/{notice_id}/mark-read", response_model=schemas.NoticeReadResponse)
def mark_notice_as_read(
    notice_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    notice = db.query(models.Notice).filter(models.Notice.id == notice_id).first()
    if not notice:
        raise HTTPException(status_code=404, detail="Notice not found")

    _check_notice_access(notice, current_user)

    read_row = db.query(models.NoticeRead).filter(
        models.NoticeRead.notice_id == notice_id,
        models.NoticeRead.user_id == current_user.id
    ).first()

    if not read_row:
        read_row = models.NoticeRead(
            notice_id=notice_id,
            user_id=current_user.id,
            read_at=datetime.utcnow()
        )
        db.add(read_row)
    else:
        read_row.read_at = datetime.utcnow()

    db.commit()
    db.refresh(read_row)

    return {
        "notice_id": read_row.notice_id,
        "user_id": read_row.user_id,
        "read_at": read_row.read_at
    }


@router.get("/{notice_id}/read-receipts")
def get_notice_read_receipts(
    notice_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    _can_manage_notices(current_user)

    notice = db.query(models.Notice).filter(models.Notice.id == notice_id).first()
    if not notice:
        raise HTTPException(status_code=404, detail="Notice not found")

    _check_notice_access(notice, current_user)

    rows = db.query(models.NoticeRead, models.User).join(
        models.User,
        models.User.id == models.NoticeRead.user_id
    ).filter(
        models.NoticeRead.notice_id == notice_id,
        models.User.role.in_(["resident", "guard"])
    ).order_by(models.NoticeRead.read_at.desc()).all()

    receipts = [
        {
            "user_id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "read_at": read.read_at
        }
        for read, user in rows
    ]

    return {"total": len(receipts), "receipts": receipts}


@router.post("/{notice_id}/send-email")
def send_notice_email_notification(
    notice_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    _can_manage_notices(current_user)

    notice = db.query(models.Notice).filter(models.Notice.id == notice_id).first()
    if not notice:
        raise HTTPException(status_code=404, detail="Notice not found")

    _check_notice_access(notice, current_user)

    if not smtp_is_configured():
        raise HTTPException(status_code=400, detail="Email provider is not configured")

    recipients = db.query(models.User).filter(
        models.User.society_id == notice.society_id,
        models.User.role.in_(["resident", "guard", "society_manager"])
    ).all()

    subject = f"Society Notice: {notice.title}"
    body = "\n".join([
        f"Notice Title: {notice.title}",
        "",
        notice.content,
        "",
        f"Pinned: {'Yes' if notice.is_pinned else 'No'}",
        f"Expiry: {notice.expiry_date.isoformat() if notice.expiry_date else 'No expiry'}",
    ])

    sent_count = 0
    failed = []
    for recipient in recipients:
        ok, err = send_email(
            to_email=recipient.email,
            subject=subject,
            body=body,
            attachment_path=notice.attachment_path
        )
        if ok:
            sent_count += 1
        else:
            failed.append({"email": recipient.email, "error": err})

    return {
        "message": "Notice email dispatch completed",
        "sent": sent_count,
        "failed": len(failed),
        "failed_recipients": failed
    }
