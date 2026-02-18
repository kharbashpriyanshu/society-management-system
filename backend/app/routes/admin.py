from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timedelta

from ..database import get_db
from .. import models, schemas
from ..core.security import get_current_user, hash_password
from ..services.alert_service import build_security_alerts

router = APIRouter()


@router.get("/admin/security-alerts")
def security_alerts(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admin can access alerts")

    visitors = db.query(models.Visitor).all()
    alerts = build_security_alerts(visitors, now=datetime.utcnow())

    return {
        "total_alerts": len(alerts),
        "alerts": alerts
    }


@router.get("/admin/analytics")
def analytics(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admin can access analytics")

    visitors = db.query(models.Visitor).all()
    
    total_visitors = len(visitors)
    approved_visitors = len([v for v in visitors if v.status and v.status == "approved"])
    rejected_visitors = len([v for v in visitors if v.status and v.status == "rejected"])
    pending_visitors = len([v for v in visitors if not v.status or v.status == "pending"])
    high_risk_visitors = len([v for v in visitors if v.risk_level and v.risk_level == "high"])
    blacklisted_visitors = len([v for v in visitors if v.is_blacklisted])

    late_night_entries = len([
        v for v in visitors
        if v.entry_time and (v.entry_time.hour >= 22 or v.entry_time.hour < 5)
    ])

    long_stay_active = len([
        v for v in visitors
        if v.entry_time and not v.exit_time and (datetime.utcnow() - v.entry_time) >= timedelta(hours=8)
    ])

    return {
        "total_visitors": total_visitors,
        "approved_visitors": approved_visitors,
        "rejected_visitors": rejected_visitors,
        "pending_visitors": pending_visitors,
        "high_risk_visitors": high_risk_visitors,
        "blacklisted_visitors": blacklisted_visitors,
        "late_night_entries": late_night_entries,
        "long_stay_active": long_stay_active
    }


@router.post("/admin/register-society", response_model=schemas.SocietyResponse)
def register_society(
    society_data: schemas.SocietyCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Admin only: Create a new society and its manager account.
    """
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admin can register societies")

    # 1. Check if society name exists
    if db.query(models.Society).filter(models.Society.name == society_data.name).first():
        raise HTTPException(status_code=400, detail="Society with this name already exists")

    # 2. Check if manager email exists
    if db.query(models.User).filter(models.User.email == society_data.manager_email).first():
        raise HTTPException(status_code=400, detail="User with this email already exists")

    try:
        # 3. Create Society
        new_society = models.Society(
            name=society_data.name,
            address=society_data.address
        )
        db.add(new_society)
        db.commit()
        db.refresh(new_society)

        # 4. Create Society Manager
        hashed_pwd = hash_password(society_data.manager_password)
        new_manager = models.User(
            name=society_data.manager_name,
            email=society_data.manager_email,
            password=hashed_pwd,
            role="society_manager",
            society_id=new_society.id
        )
        db.add(new_manager)
        db.commit()
        db.refresh(new_manager)

        return {
            "id": new_society.id,
            "name": new_society.name,
            "address": new_society.address,
            "manager_id": new_manager.id,
            "manager_name": new_manager.name,
            "manager_email": new_manager.email
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to register society: {str(e)}")

@router.get("/admin/societies", response_model=list[schemas.SocietyResponse])
def get_all_societies(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admin can view societies")
    
    return db.query(models.Society).all()
