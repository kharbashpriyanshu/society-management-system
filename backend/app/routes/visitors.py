from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from datetime import datetime
import os
import shutil
from pathlib import Path

from ..database import get_db
from .. import models, schemas
from ..services.ai_service import analyze_visitor
from ..services.qr_service import generate_qr_code
from ..core.security import get_current_user

router = APIRouter(
    prefix="/visitors",
    tags=["Visitors"]
)


# 🚪 Create Visitor (Guard Only)
@router.post("/", response_model=schemas.VisitorResponse)
async def create_visitor(
    name: str = Form(...),
    phone_number: str = Form(...),
    id_proof: str = Form(...),
    purpose: str = Form(...),
    resident_id: str = Form(...),  # Can be "society" or resident ID
    id_proof_image: UploadFile = File(None),
    guard_comments: str = Form(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role != "guard":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only guards can register visitors"
        )

    # 🏢 Handle "society" visits (no specific resident)
    actual_resident_id = None
    if resident_id != "society":
        try:
            actual_resident_id = int(resident_id)
            # 🔍 Check if resident exists in database
            resident_query = db.query(models.User).filter(models.User.id == actual_resident_id)
            
            # 🏢 Ensure resident belongs to the same society as the guard
            if hasattr(current_user, "society_id") and current_user.society_id:
                resident_query = resident_query.filter(models.User.society_id == current_user.society_id)
            
            resident = resident_query.first()
            if not resident:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Resident DNE (Does Not Exist) - Invalid resident ID"
                )
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid resident ID format"
            )

    # 📸 Handle file upload
    image_path = None
    if id_proof_image:
        # Create uploads directory if it doesn't exist
        uploads_dir = Path("uploads/id_proofs")
        uploads_dir.mkdir(parents=True, exist_ok=True)
        
        # Save file with unique name
        file_ext = os.path.splitext(id_proof_image.filename)[1]
        file_name = f"visitor_{int(datetime.now().timestamp())}{file_ext}"
        file_path = uploads_dir / file_name
        
        # Save the file
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(id_proof_image.file, buffer)
        
        image_path = str(file_path)

    # 🤖 AI Risk Analysis
    analysis = analyze_visitor(name, purpose)

    db_visitor = models.Visitor(
        name=name,
        phone_number=phone_number,
        id_proof=id_proof,
        id_proof_image_path=image_path,
        purpose=purpose,
        resident_id=actual_resident_id,
        risk_level=analysis["risk_level"],
        ai_comment=analysis["comment"],
        guard_comments=guard_comments,
        society_id=getattr(current_user, "society_id", None) # 🏢 Link visitor to society
    )

    db.add(db_visitor)
    db.commit()
    db.refresh(db_visitor)

    return db_visitor


# 📋 Get Visitors (Role Based + Pagination)
@router.get("/", response_model=list[schemas.VisitorResponse])
def get_visitors(
    skip: int = 0,
    limit: int = 10,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    query = db.query(models.Visitor)

    # 🏢 Filter by Society (for Guards and Managers)
    if current_user.role != "admin" and hasattr(current_user, "society_id") and current_user.society_id:
        query = query.filter(models.Visitor.society_id == current_user.society_id)

    # Residents only see their own visitors
    if current_user.role == "resident":
        query = query.filter(models.Visitor.resident_id == current_user.id)

    return query.offset(skip).limit(limit).all()


# ✅ Approve Visitor
@router.put("/{visitor_id}/approve")
def approve_visitor(
    visitor_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    visitor = db.query(models.Visitor).filter(
        models.Visitor.id == visitor_id
    ).first()

    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")

    # 🏢 Ensure approver belongs to same society
    if hasattr(current_user, "society_id") and current_user.society_id:
        if visitor.society_id != current_user.society_id:
            raise HTTPException(status_code=403, detail="Visitor belongs to a different society")

    if visitor.is_blacklisted:
        raise HTTPException(status_code=400, detail="Blacklisted visitor cannot be approved")

    # Society visits (resident_id is None) must be approved by manager/admin.
    if visitor.resident_id is None:
        if current_user.role not in ["society_manager", "admin"]:
            raise HTTPException(
                status_code=403,
                detail="Only society manager can approve society visits"
            )
    else:
        # Resident-linked visits can only be approved by that resident.
        if current_user.role != "resident" or visitor.resident_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized")

    visitor.status = "approved"
    db.commit()
    db.refresh(visitor)

    # 🎟 Generate QR Code
    qr_data = f"VISITOR_ID:{visitor.id}"
    qr_code = generate_qr_code(qr_data)

    return {
        "message": "Visitor approved",
        "qr_code_base64": qr_code
    }


@router.put("/{visitor_id}/blacklist")
def update_blacklist_status(
    visitor_id: int,
    payload: schemas.VisitorBlacklistUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role not in ["admin", "society_manager"]:
        raise HTTPException(status_code=403, detail="Only admin or society manager can update blacklist")

    visitor = db.query(models.Visitor).filter(models.Visitor.id == visitor_id).first()
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")

    if current_user.role == "society_manager":
        if visitor.society_id != current_user.society_id:
            raise HTTPException(status_code=403, detail="Visitor belongs to a different society")

    visitor.is_blacklisted = payload.is_blacklisted
    visitor.blacklist_reason = payload.reason if payload.is_blacklisted else None

    db.commit()
    db.refresh(visitor)

    state = "blacklisted" if visitor.is_blacklisted else "removed from blacklist"
    return {
        "message": f"Visitor {state}",
        "visitor_id": visitor.id,
        "is_blacklisted": visitor.is_blacklisted,
        "blacklist_reason": visitor.blacklist_reason
    }


# 🎟 Validate QR (Guard Entry & Exit Tracking)
@router.post("/validate-qr")
def validate_qr(
    qr_data: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role != "guard":
        raise HTTPException(status_code=403, detail="Only guard can validate QR")

    if not qr_data.startswith("VISITOR_ID:"):
        raise HTTPException(status_code=400, detail="Invalid QR format")

    visitor_id = int(qr_data.split(":")[1])

    visitor = db.query(models.Visitor).filter(
        models.Visitor.id == visitor_id
    ).first()

    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")

    # 🏢 Ensure guard belongs to same society as visitor
    if hasattr(current_user, "society_id") and current_user.society_id:
        if visitor.society_id != current_user.society_id:
            raise HTTPException(status_code=403, detail="Visitor belongs to a different society")

    if visitor.status != "approved":
        raise HTTPException(status_code=400, detail="Visitor not approved")

    if visitor.is_blacklisted:
        raise HTTPException(status_code=400, detail="Blacklisted visitor entry is blocked")

    # 🟢 Entry Recording
    if visitor.entry_time is None:
        visitor.entry_time = datetime.utcnow()
        db.commit()
        return {"message": "Visitor entry recorded"}

    # 🔵 Exit Recording
    if visitor.exit_time is None:
        visitor.exit_time = datetime.utcnow()
        db.commit()
        return {"message": "Visitor exit recorded"}

    return {"message": "Visitor already exited"}


@router.put("/{visitor_id}/manual-entry")
def manual_entry(
    visitor_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role != "guard":
        raise HTTPException(status_code=403, detail="Only guard can record entry")

    visitor = db.query(models.Visitor).filter(models.Visitor.id == visitor_id).first()
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")

    if visitor.status != "approved":
        raise HTTPException(status_code=400, detail="Visitor not approved")

    if visitor.is_blacklisted:
        raise HTTPException(status_code=400, detail="Blacklisted visitor entry is blocked")

    if visitor.entry_time is not None:
        raise HTTPException(status_code=400, detail="Entry already recorded")

    visitor.entry_time = datetime.utcnow()
    db.commit()
    db.refresh(visitor)

    return {
        "message": "Visitor entry recorded without QR",
        "entry_time": visitor.entry_time
    }


@router.put("/{visitor_id}/manual-exit")
def manual_exit(
    visitor_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role != "guard":
        raise HTTPException(status_code=403, detail="Only guard can record exit")

    visitor = db.query(models.Visitor).filter(models.Visitor.id == visitor_id).first()
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")

    if visitor.entry_time is None:
        raise HTTPException(status_code=400, detail="Entry not recorded yet")

    if visitor.exit_time is not None:
        raise HTTPException(status_code=400, detail="Exit already recorded")

    visitor.exit_time = datetime.utcnow()
    db.commit()
    db.refresh(visitor)

    return {
        "message": "Visitor exit recorded without QR",
        "exit_time": visitor.exit_time
    }
