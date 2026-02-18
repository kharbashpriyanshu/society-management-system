from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
import random

from ..database import get_db
from .. import models, schemas
from ..core.security import (
    get_current_user,
    hash_password,
    verify_password,
    create_email_verification_token,
    verify_email_verification_token,
)
from ..services.alert_service import build_security_alerts
from ..services.email_service import send_email, smtp_is_configured

router = APIRouter(prefix="/manager", tags=["Society Manager"])


# ✅ Only society_manager and admin can access these
def check_manager(current_user: models.User = Depends(get_current_user)):
    if current_user.role not in ["admin", "society_manager"]:
        raise HTTPException(status_code=403, detail="Only managers can access this")
    return current_user


def _resolve_alert_scope_key(current_user: models.User, society_id: int | None) -> str:
    if current_user.role == "society_manager":
        if not current_user.society_id:
            raise HTTPException(status_code=400, detail="Society manager account is not linked to a society")
        return f"society:{current_user.society_id}"

    if society_id:
        return f"society:{society_id}"

    return "global"


# 👥 Get all users
@router.get("/users")
def get_all_users(
    society_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    query = db.query(models.User)

    # 🏢 Multi-tenancy: Society Managers only see their society's users
    if current_user.role == "society_manager":
        query = query.filter(models.User.society_id == current_user.society_id)
        # 🙈 Hide admins from society managers
        query = query.filter(models.User.role != "admin")
    # 🏢 Admin: Filter by specific society if provided
    elif current_user.role == "admin" and society_id:
        query = query.filter(models.User.society_id == society_id)

    users = query.all()
    return {
        "total": len(users),
        "users": [
            {
                "id": u.id,
                "name": u.name,
                "email": u.email,
                "role": u.role,
                "society_id": getattr(u, "society_id", None),
                "society_name": u.society.name if u.society else None
            }
            for u in users
        ]
    }


# 👥 Get all residents (Public - accessible to guards)
@router.get("/residents")
def get_all_residents(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get all residents - accessible to guards, managers, and admins"""
    if current_user.role == "resident":
        # Residents can only see themselves
        return {
            "total": 1,
            "residents": [
                {
                    "id": current_user.id,
                    "name": current_user.name,
                    "email": current_user.email,
                }
            ]
        }
    
    # Guards, managers, and admins can see all residents
    query = db.query(models.User).filter(models.User.role == "resident")

    # 🏢 Filter by Society (if user belongs to one)
    if hasattr(current_user, "society_id") and current_user.society_id:
        query = query.filter(models.User.society_id == current_user.society_id)

    residents = query.all()
    return {
        "total": len(residents),
        "residents": [
            {
                "id": r.id,
                "name": r.name,
                "email": r.email,
            }
            for r in residents
        ]
    }


@router.post("/users/send-otp")
def send_user_creation_otp(
    payload: schemas.EmailOtpSendRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    if db.query(models.User).filter(models.User.email == payload.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    if not smtp_is_configured():
        raise HTTPException(status_code=400, detail="Email provider is not configured")

    otp = str(random.randint(100000, 999999))
    expires_at = datetime.utcnow() + timedelta(minutes=10)

    subject = "Your OTP for user creation"
    body = (
        f"Hello,\n\n"
        f"Your OTP to verify this email for account creation is: {otp}\n"
        f"This OTP will expire in 10 minutes.\n\n"
        f"If you did not request this, please ignore this email."
    )

    ok, send_error = send_email(to_email=payload.email, subject=subject, body=body)
    if not ok:
        raise HTTPException(status_code=500, detail=f"Failed to send OTP email: {send_error}")

    previous_otps = db.query(models.EmailOTP).filter(
        models.EmailOTP.email == payload.email,
        models.EmailOTP.created_by_user_id == current_user.id,
        models.EmailOTP.scope == "user_create",
        models.EmailOTP.is_used == False  # noqa: E712
    ).all()
    for row in previous_otps:
        row.is_used = True
        row.used_at = datetime.utcnow()

    otp_row = models.EmailOTP(
        email=payload.email,
        otp_hash=hash_password(otp),
        expires_at=expires_at,
        created_by_user_id=current_user.id,
        scope="user_create",
    )
    db.add(otp_row)
    db.commit()

    return {"message": "OTP sent to email", "expires_in_minutes": 10}


@router.post("/users/verify-otp")
def verify_user_creation_otp(
    payload: schemas.EmailOtpVerifyRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    otp_row = db.query(models.EmailOTP).filter(
        models.EmailOTP.email == payload.email,
        models.EmailOTP.created_by_user_id == current_user.id,
        models.EmailOTP.scope == "user_create",
        models.EmailOTP.is_used == False  # noqa: E712
    ).order_by(models.EmailOTP.created_at.desc()).first()

    if not otp_row:
        raise HTTPException(status_code=400, detail="No active OTP found for this email")

    if otp_row.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new OTP")

    if not verify_password(payload.otp, otp_row.otp_hash):
        raise HTTPException(status_code=400, detail="Invalid OTP")

    otp_row.is_used = True
    otp_row.used_at = datetime.utcnow()
    db.commit()

    verification_token = create_email_verification_token(
        email=payload.email,
        created_by_user_id=current_user.id,
        expires_minutes=15
    )

    return {
        "message": "Email verified successfully",
        "verification_token": verification_token,
        "expires_in_minutes": 15
    }


# 👤 Create user (Manager)
@router.post("/users/create")
def create_user_by_manager(
    user: schemas.UserCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    if not user.otp_verification_token:
        raise HTTPException(status_code=400, detail="Email OTP verification required")

    if not verify_email_verification_token(
        token=user.otp_verification_token,
        email=user.email,
        created_by_user_id=current_user.id
    ):
        raise HTTPException(status_code=400, detail="Invalid or expired email verification token")

    # 🔐 Role-based creation permissions
    if current_user.role == "society_manager":
        # Society managers can only create guards and residents
        if user.role not in ["guard", "resident"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Society managers can only create 'guard' or 'resident' users, not '{user.role}'"
            )
    # Admins can create any role

    # Check if email already exists
    existing_user = db.query(models.User).filter(
        models.User.email == user.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

    try:
        hashed_password = hash_password(user.password)
        
        # 🏢 Determine Society ID
        society_id = None
        if current_user.role == "society_manager":
            society_id = current_user.society_id
        elif current_user.role == "admin": 
            # Admin must provide society_id for non-admin users
            if user.role != "admin":
                if not user.society_id:
                    raise HTTPException(status_code=400, detail="Society ID is required for this user role")
                society_id = user.society_id
            else:
                society_id = None # Admins don't need a society

        db_user = models.User(
            name=user.name,
            email=user.email,
            password=hashed_password,
            role=user.role,
            society_id=society_id
        )

        db.add(db_user)
        db.commit()
        db.refresh(db_user)

        return {
            "id": db_user.id,
            "name": db_user.name,
            "email": db_user.email,
            "role": db_user.role,
            "message": f"User {user.role} created successfully"
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error creating user: {str(e)}"
        )


# 🗑️ Delete user
@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # 🛡️ Security Check: Only admins can delete admins
    if user.role == "admin":
        if current_user.role != "admin":
            raise HTTPException(status_code=403, detail="Only admins can delete admin accounts")
            
        # Ensure at least one admin remains
        admin_count = db.query(models.User).filter(models.User.role == "admin").count()
        if admin_count <= 1:
            raise HTTPException(status_code=400, detail="Cannot delete the last admin account")

    # 🏢 Society Manager Restriction: Can only delete users in their society
    if current_user.role == "society_manager":
        if user.society_id != current_user.society_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only delete users in your society"
            )

    db.delete(user)
    db.commit()
    
    return {"message": f"User {user.email} deleted successfully"}


# 📊 Society statistics
@router.get("/statistics")
def get_statistics(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    user_query = db.query(models.User)
    visitor_query = db.query(models.Visitor)
    
    # Get society name
    society_name = None
    if current_user.role == "society_manager":
        if current_user.society_id:
            society = db.query(models.Society).filter(models.Society.id == current_user.society_id).first()
            society_name = society.name if society else None
    elif current_user.role == "admin":
        # For admin viewing all societies, set to None or a default
        society_name = "All Societies"

    # 🏢 Filter by Society for Manager
    if current_user.role == "society_manager":
        user_query = user_query.filter(models.User.society_id == current_user.society_id)
        # 🙈 Hide admins from society managers stats
        user_query = user_query.filter(models.User.role != "admin")
        visitor_query = visitor_query.filter(models.Visitor.society_id == current_user.society_id)

    total_users = user_query.count()
    total_visitors = visitor_query.count()
    
    user_breakdown = {}
    for role in ["admin", "guard", "resident", "society_manager"]:
        count = user_query.filter(models.User.role == role).count()
        user_breakdown[role] = count
    
    visitor_statuses = {}
    for status in ["pending", "approved", "rejected"]:
        count = visitor_query.filter(models.Visitor.status == status).count()
        visitor_statuses[status] = count
    
    return {
        "total_users": total_users,
        "total_visitors": total_visitors,
        "user_breakdown": user_breakdown,
        "visitor_statuses": visitor_statuses,
        "society_name": society_name,
        "society_id": current_user.society_id
    }


@router.get("/security-alerts")
def get_security_alerts(
    society_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    query = db.query(models.Visitor)

    if current_user.role == "society_manager":
        query = query.filter(models.Visitor.society_id == current_user.society_id)
    elif current_user.role == "admin" and society_id:
        query = query.filter(models.Visitor.society_id == society_id)

    visitors = query.all()
    alerts = build_security_alerts(visitors, now=datetime.utcnow())
    scope_key = _resolve_alert_scope_key(current_user, society_id)

    alert_keys = [alert.get("alert_key") for alert in alerts if alert.get("alert_key")]
    acked_keys = set()
    if alert_keys:
        acked_rows = db.query(models.AlertAcknowledgement).filter(
            models.AlertAcknowledgement.scope_key == scope_key,
            models.AlertAcknowledgement.alert_key.in_(alert_keys)
        ).all()
        acked_keys = {row.alert_key for row in acked_rows}

    active_alerts = [alert for alert in alerts if alert.get("alert_key") not in acked_keys]

    return {
        "total_alerts": len(active_alerts),
        "alerts": active_alerts
    }


@router.post("/security-alerts/acknowledge")
def acknowledge_security_alert(
    payload: schemas.AlertAcknowledgeRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    if not payload.alert_key.strip():
        raise HTTPException(status_code=400, detail="alert_key is required")

    scope_key = _resolve_alert_scope_key(current_user, payload.society_id)
    alert_key = payload.alert_key.strip()

    record = db.query(models.AlertAcknowledgement).filter(
        models.AlertAcknowledgement.scope_key == scope_key,
        models.AlertAcknowledgement.alert_key == alert_key
    ).first()

    if not record:
        record = models.AlertAcknowledgement(
            scope_key=scope_key,
            alert_key=alert_key,
            acknowledged_by_user_id=current_user.id,
            acknowledged_at=datetime.utcnow()
        )
        db.add(record)
    else:
        record.acknowledged_by_user_id = current_user.id
        record.acknowledged_at = datetime.utcnow()

    db.commit()
    db.refresh(record)

    return {
        "message": "Alert acknowledged",
        "alert_key": record.alert_key,
        "scope_key": record.scope_key,
        "acknowledged_at": record.acknowledged_at
    }


# 📋 Get all visitors
@router.get("/visitors")
def get_all_visitors(
    skip: int = 0,
    limit: int = 10,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    query = db.query(models.Visitor)

    # 🏢 Filter by Society
    if current_user.role == "society_manager":
        query = query.filter(models.Visitor.society_id == current_user.society_id)

    visitors = query.offset(skip).limit(limit).all()
    total = query.count()
    
    return {
        "total": total,
        "skip": skip,
        "limit": limit,
        "visitors": [
            {
                "id": v.id,
                "name": v.name,
                "purpose": v.purpose,
                "status": v.status,
                "risk_level": v.risk_level,
                "is_blacklisted": v.is_blacklisted,
                "blacklist_reason": v.blacklist_reason,
                "resident_id": v.resident_id,
                "entry_time": v.entry_time,
                "exit_time": v.exit_time,
                "ai_comment": v.ai_comment,
                "guard_comments": v.guard_comments
            }
            for v in visitors
        ]
    }
