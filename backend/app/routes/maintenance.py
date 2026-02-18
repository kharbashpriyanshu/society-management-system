from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from sqlalchemy import and_, extract
from datetime import datetime, date, timedelta
import os
from pathlib import Path

from ..database import get_db
from .. import models, schemas
from ..core.security import get_current_user

router = APIRouter(prefix="/maintenance", tags=["Maintenance & Billing"])

# ===== AUTHORIZATION =====
def check_manager(current_user: models.User = Depends(get_current_user)):
    if current_user.role not in ["admin", "society_manager"]:
        raise HTTPException(status_code=403, detail="Only managers can access maintenance management")
    return current_user


def get_user_society_id(current_user: models.User):
    if current_user.role == "society_manager":
        if not current_user.society_id:
            raise HTTPException(status_code=400, detail="Manager not linked to a society")
        return current_user.society_id
    return None  # Admin can see all


# ===== MAINTENANCE ENDPOINTS =====

@router.get("/list")
def get_maintenance_tasks(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager),
    society_id: int | None = None
):
    """Get all maintenance tasks"""
    user_society_id = get_user_society_id(current_user)
    
    query = db.query(models.Maintenance)
    
    if current_user.role == "society_manager":
        query = query.filter(models.Maintenance.society_id == user_society_id)
    elif society_id:
        query = query.filter(models.Maintenance.society_id == society_id)
    
    tasks = query.all()
    
    return {
        "total": len(tasks),
        "maintenance_tasks": [
            {
                "id": t.id,
                "title": t.title,
                "description": t.description,
                "status": t.status,
                "assigned_to_name": t.assigned_to_name,
                "assigned_to_contact": t.assigned_to_contact,
                "assigned_to_email": t.assigned_to_email,
                "start_date": t.start_date.isoformat() if t.start_date else None,
                "end_date": t.end_date.isoformat() if t.end_date else None,
                "amount": t.amount,
                "society_id": t.society_id,
                "created_at": t.created_at.isoformat() if t.created_at else None,
                "documents_count": len(t.documents) if t.documents else 0,
            }
            for t in tasks
        ]
    }


@router.post("/create")
def create_maintenance(
    payload: schemas.MaintenanceCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Create a new maintenance task"""
    user_society_id = get_user_society_id(current_user)
    
    if current_user.role == "society_manager" and payload.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot create maintenance for other society")
    
    maintenance = models.Maintenance(
        society_id=payload.society_id,
        title=payload.title,
        description=payload.description,
        assigned_to_name=payload.assigned_to_name,
        assigned_to_contact=payload.assigned_to_contact,
        assigned_to_email=payload.assigned_to_email,
        start_date=payload.start_date,
        end_date=payload.end_date,
        amount=payload.amount,
        created_by_user_id=current_user.id,
        status="pending"
    )
    
    db.add(maintenance)
    db.commit()
    db.refresh(maintenance)
    
    return {
        "id": maintenance.id,
        "message": "Maintenance task created successfully"
    }


@router.put("/{maintenance_id}")
def update_maintenance(
    maintenance_id: int,
    payload: schemas.MaintenanceUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Update maintenance task"""
    maintenance = db.query(models.Maintenance).filter(models.Maintenance.id == maintenance_id).first()
    
    if not maintenance:
        raise HTTPException(status_code=404, detail="Maintenance task not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and maintenance.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot update maintenance for other society")
    
    # Update fields if provided
    if payload.title:
        maintenance.title = payload.title
    if payload.description:
        maintenance.description = payload.description
    if payload.assigned_to_name:
        maintenance.assigned_to_name = payload.assigned_to_name
    if payload.assigned_to_contact:
        maintenance.assigned_to_contact = payload.assigned_to_contact
    if payload.assigned_to_email:
        maintenance.assigned_to_email = payload.assigned_to_email
    if payload.start_date:
        maintenance.start_date = payload.start_date
    if payload.end_date:
        maintenance.end_date = payload.end_date
    if payload.amount:
        maintenance.amount = payload.amount
    if payload.status:
        maintenance.status = payload.status
    
    db.commit()
    db.refresh(maintenance)
    
    return {"id": maintenance.id, "message": "Maintenance task updated"}


# ===== MAINTENANCE BILL ENDPOINTS =====

@router.post("/bills/generate")
def generate_maintenance_bills(
    society_id: int,
    bill_amount: float,
    due_date: date,
    bill_month: int,
    bill_year: int,
    maintenance_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Auto-generate bills for all residents of a society"""
    user_society_id = get_user_society_id(current_user)
    
    if current_user.role == "society_manager" and society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot generate bills for other society")
    
    if not (1 <= bill_month <= 12):
        raise HTTPException(status_code=400, detail="Invalid month")
    
    # Get all residents of this society
    residents = db.query(models.User).filter(
        and_(
            models.User.society_id == society_id,
            models.User.role == "resident"
        )
    ).all()
    
    if not residents:
        return {"message": "No residents found", "bills_created": 0}
    
    # Check if bills already exist for this month/year
    existing_bills = db.query(models.MaintenanceBill).filter(
        and_(
            models.MaintenanceBill.society_id == society_id,
            models.MaintenanceBill.bill_month == bill_month,
            models.MaintenanceBill.bill_year == bill_year
        )
    ).count()
    
    if existing_bills > 0:
        raise HTTPException(status_code=400, detail=f"Bills already exist for {bill_month}/{bill_year}")
    
    created_bills = []
    
    for resident in residents:
        bill = models.MaintenanceBill(
            society_id=society_id,
            maintenance_id=maintenance_id,
            resident_id=resident.id,
            bill_amount=bill_amount,
            due_date=due_date,
            bill_month=bill_month,
            bill_year=bill_year,
            status="unpaid",
            created_by_user_id=current_user.id
        )
        db.add(bill)
        created_bills.append(resident.id)
    
    db.commit()
    
    return {
        "message": f"Bills generated for {len(residents)} residents",
        "bills_created": len(residents)
    }


@router.get("/bills/list")
def get_maintenance_bills(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager),
    society_id: int | None = None,
    resident_id: int | None = None,
    status: str | None = None,
    bill_month: int | None = None,
    bill_year: int | None = None
):
    """Get maintenance bills with filters"""
    user_society_id = get_user_society_id(current_user)
    
    query = db.query(models.MaintenanceBill)
    
    if current_user.role == "society_manager":
        query = query.filter(models.MaintenanceBill.society_id == user_society_id)
    elif society_id:
        query = query.filter(models.MaintenanceBill.society_id == society_id)
    
    if resident_id:
        query = query.filter(models.MaintenanceBill.resident_id == resident_id)
    if status:
        query = query.filter(models.MaintenanceBill.status == status)
    if bill_month:
        query = query.filter(models.MaintenanceBill.bill_month == bill_month)
    if bill_year:
        query = query.filter(models.MaintenanceBill.bill_year == bill_year)
    
    bills = query.all()
    
    bills_data = []
    for bill in bills:
        total_paid = sum(p.amount_paid for p in bill.payments) if bill.payments else 0.0
        outstanding = bill.bill_amount + bill.late_fee_amount - total_paid
        
        bills_data.append({
            "id": bill.id,
            "resident_id": bill.resident_id,
            "resident_name": bill.resident.name if bill.resident else None,
            "resident_email": bill.resident.email if bill.resident else None,
            "bill_amount": bill.bill_amount,
            "late_fee_amount": bill.late_fee_amount,
            "total_amount": bill.bill_amount + bill.late_fee_amount,
            "total_paid": total_paid,
            "outstanding": outstanding,
            "due_date": bill.due_date.isoformat() if bill.due_date else None,
            "status": bill.status,
            "bill_month": bill.bill_month,
            "bill_year": bill.bill_year,
            "maintenance_id": bill.maintenance_id,
            "maintenance_title": bill.maintenance.title if bill.maintenance else None,
            "created_at": bill.created_at.isoformat() if bill.created_at else None,
            "payment_count": len(bill.payments) if bill.payments else 0,
        })
    
    return {
        "total": len(bills_data),
        "bills": bills_data
    }


@router.get("/bills/{bill_id}")
def get_bill_details(
    bill_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Get detailed bill information"""
    bill = db.query(models.MaintenanceBill).filter(models.MaintenanceBill.id == bill_id).first()
    
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and bill.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot access this bill")
    
    total_paid = sum(p.amount_paid for p in bill.payments) if bill.payments else 0.0
    outstanding = bill.bill_amount + bill.late_fee_amount - total_paid
    
    return {
        "id": bill.id,
        "resident_id": bill.resident_id,
        "resident_name": bill.resident.name if bill.resident else None,
        "resident_email": bill.resident.email if bill.resident else None,
        "resident_phone": getattr(bill.resident, "phone", None),
        "bill_amount": bill.bill_amount,
        "late_fee_percentage": bill.late_fee_percentage,
        "late_fee_applied": bill.late_fee_applied,
        "late_fee_amount": bill.late_fee_amount,
        "total_amount": bill.bill_amount + bill.late_fee_amount,
        "total_paid": total_paid,
        "outstanding": outstanding,
        "due_date": bill.due_date.isoformat() if bill.due_date else None,
        "status": bill.status,
        "bill_month": bill.bill_month,
        "bill_year": bill.bill_year,
        "created_at": bill.created_at.isoformat() if bill.created_at else None,
        "maintenance_id": bill.maintenance_id,
        "maintenance_title": bill.maintenance.title if bill.maintenance else None,
        "maintenance_details": {
            "assigned_to": bill.maintenance.assigned_to_name if bill.maintenance else None,
            "start_date": bill.maintenance.start_date.isoformat() if bill.maintenance and bill.maintenance.start_date else None,
            "end_date": bill.maintenance.end_date.isoformat() if bill.maintenance and bill.maintenance.end_date else None,
        } if bill.maintenance else None,
        "payments": [
            {
                "id": p.id,
                "amount_paid": p.amount_paid,
                "payment_date": p.payment_date.isoformat() if p.payment_date else None,
                "payment_method": p.payment_method,
                "transaction_id": p.transaction_id,
                "notes": p.notes,
            }
            for p in bill.payments
        ] if bill.payments else [],
    }


# ===== PAYMENT ENDPOINTS =====

@router.post("/payments/record")
def record_payment(
    payment_data: schemas.MaintenancePaymentCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Record a payment against a bill"""
    bill = db.query(models.MaintenanceBill).filter(models.MaintenanceBill.id == payment_data.bill_id).first()
    
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and bill.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot record payment for other society")
    
    if payment_data.amount_paid <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be greater than 0")
    
    # Calculate total paid and outstanding
    total_paid_before = sum(p.amount_paid for p in bill.payments) if bill.payments else 0.0
    total_amount = bill.bill_amount + bill.late_fee_amount
    outstanding_before = total_amount - total_paid_before
    
    if payment_data.amount_paid > outstanding_before:
        raise HTTPException(status_code=400, detail=f"Payment exceeds outstanding amount of {outstanding_before}")
    
    payment = models.MaintenancePayment(
        bill_id=payment_data.bill_id,
        amount_paid=payment_data.amount_paid,
        payment_date=datetime.utcnow(),
        payment_method=payment_data.payment_method,
        transaction_id=payment_data.transaction_id,
        notes=payment_data.notes
    )
    
    db.add(payment)
    
    # Update bill status
    total_paid_after = total_paid_before + payment_data.amount_paid
    
    if total_paid_after >= total_amount:
        bill.status = "paid"
    elif total_paid_after > 0:
        bill.status = "partial_paid"
    
    db.commit()
    db.refresh(payment)
    
    return {
        "id": payment.id,
        "message": "Payment recorded successfully",
        "bill_status": bill.status
    }


@router.get("/payments/list/{bill_id}")
def get_bill_payments(
    bill_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Get all payments for a bill"""
    bill = db.query(models.MaintenanceBill).filter(models.MaintenanceBill.id == bill_id).first()
    
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and bill.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot access this bill")
    
    payments = bill.payments if bill.payments else []
    
    return {
        "total": len(payments),
        "payments": [
            {
                "id": p.id,
                "amount_paid": p.amount_paid,
                "payment_date": p.payment_date.isoformat() if p.payment_date else None,
                "payment_method": p.payment_method,
                "transaction_id": p.transaction_id,
                "notes": p.notes,
            }
            for p in payments
        ]
    }


# ===== DEFAULTERS & FINANCIAL SUMMARY =====

@router.get("/defaulters")
def get_defaulters(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager),
    society_id: int | None = None,
    days_overdue: int = 0
):
    """Get list of residents with unpaid bills (defaulters)"""
    user_society_id = get_user_society_id(current_user)
    
    query = db.query(models.MaintenanceBill).filter(
        models.MaintenanceBill.status.in_(["unpaid", "partial_paid"])
    )
    
    if current_user.role == "society_manager":
        query = query.filter(models.MaintenanceBill.society_id == user_society_id)
    elif society_id:
        query = query.filter(models.MaintenanceBill.society_id == society_id)
    
    # Filter by overdue days
    if days_overdue > 0:
        cutoff_date = date.today() - timedelta(days=days_overdue)
        query = query.filter(models.MaintenanceBill.due_date <= cutoff_date)
    
    bills = query.all()
    
    # Group by resident and aggregate
    defaulters = {}
    
    for bill in bills:
        resident_id = bill.resident_id
        if resident_id not in defaulters:
            total_paid = sum(p.amount_paid for p in bill.payments) if bill.payments else 0.0
            outstanding = (bill.bill_amount + bill.late_fee_amount) - total_paid
            days_late = (date.today() - bill.due_date).days if bill.due_date else 0
            
            defaulters[resident_id] = {
                "resident_id": resident_id,
                "resident_name": bill.resident.name if bill.resident else None,
                "resident_email": bill.resident.email if bill.resident else None,
                "total_outstanding": outstanding if outstanding > 0 else 0,
                "bill_ids": [],
                "days_overdue": max(days_late, 0),
                "bill_count": 0,
            }
        
        defaulters[resident_id]["bill_ids"].append(bill.id)
        defaulters[resident_id]["bill_count"] += 1
    
    return {
        "total": len(defaulters),
        "defaulters": list(defaulters.values())
    }


@router.get("/summary/financial")
def get_financial_summary(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager),
    society_id: int | None = None,
    bill_year: int | None = None
):
    """Get financial summary for maintenance bills"""
    user_society_id = get_user_society_id(current_user)
    
    query = db.query(models.MaintenanceBill)
    
    if current_user.role == "society_manager":
        query = query.filter(models.MaintenanceBill.society_id == user_society_id)
    elif society_id:
        query = query.filter(models.MaintenanceBill.society_id == society_id)
    
    if bill_year:
        query = query.filter(models.MaintenanceBill.bill_year == bill_year)
    
    bills = query.all()
    
    # Calculate summary metrics
    total_due = sum(bill.bill_amount for bill in bills)
    total_late_fees = sum(bill.late_fee_amount for bill in bills)
    total_outstanding = total_due + total_late_fees
    
    total_paid = 0.0
    for bill in bills:
        total_paid += sum(p.amount_paid for p in bill.payments) if bill.payments else 0.0
    
    total_collected = total_paid
    
    unpaid_count = len([b for b in bills if b.status == "unpaid"])
    partial_paid_count = len([b for b in bills if b.status == "partial_paid"])
    paid_count = len([b for b in bills if b.status == "paid"])
    
    return {
        "summary": {
            "total_bills": len(bills),
            "paid_bills": paid_count,
            "partial_paid_bills": partial_paid_count,
            "unpaid_bills": unpaid_count,
            "total_due": total_due,
            "total_late_fees": total_late_fees,
            "total_outstanding": total_outstanding,
            "total_collected": total_collected,
            "collection_percentage": round((total_collected / total_outstanding * 100) if total_outstanding > 0 else 0, 2),
        }
    }


@router.post("/bills/{bill_id}/apply-late-fee")
def apply_late_fee(
    bill_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Apply late fee to an overdue bill"""
    bill = db.query(models.MaintenanceBill).filter(models.MaintenanceBill.id == bill_id).first()
    
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and bill.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot modify bills for other society")
    
    if bill.late_fee_applied:
        raise HTTPException(status_code=400, detail="Late fee already applied")
    
    if bill.due_date and date.today() > bill.due_date:
        late_fee = (bill.bill_amount * bill.late_fee_percentage) / 100
        bill.late_fee_applied = True
        bill.late_fee_amount = late_fee
        db.commit()
        db.refresh(bill)
        
        return {
            "message": "Late fee applied",
            "late_fee_amount": late_fee
        }
    else:
        raise HTTPException(status_code=400, detail="Bill is not overdue yet")


# ===== DOCUMENT ENDPOINTS =====

@router.post("/documents/upload/{maintenance_id}")
async def upload_maintenance_document(
    maintenance_id: int,
    file: UploadFile = File(...),
    document_name: str = Form(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Upload a document for a maintenance task"""
    maintenance = db.query(models.Maintenance).filter(models.Maintenance.id == maintenance_id).first()
    
    if not maintenance:
        raise HTTPException(status_code=404, detail="Maintenance task not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and maintenance.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot upload documents for other society")
    
    # Create uploads directory if it doesn't exist
    uploads_dir = Path("uploads/maintenance")
    uploads_dir.mkdir(parents=True, exist_ok=True)
    
    # Save file
    file_extension = Path(file.filename).suffix
    file_name = f"maint_{maintenance_id}_{datetime.utcnow().timestamp()}{file_extension}"
    file_path = uploads_dir / file_name
    
    contents = await file.read()
    with open(file_path, "wb") as f:
        f.write(contents)
    
    # Create document record
    document = models.MaintenanceDocument(
        maintenance_id=maintenance_id,
        document_name=document_name,
        file_path=str(file_path),
        file_type=file_extension.lstrip("."),
        uploaded_by_user_id=current_user.id
    )
    
    db.add(document)
    db.commit()
    db.refresh(document)
    
    return {
        "id": document.id,
        "document_name": document_name,
        "file_path": str(file_path),
        "message": "Document uploaded successfully"
    }


@router.get("/documents/list/{maintenance_id}")
def get_maintenance_documents(
    maintenance_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Get all documents for a maintenance task"""
    maintenance = db.query(models.Maintenance).filter(models.Maintenance.id == maintenance_id).first()
    
    if not maintenance:
        raise HTTPException(status_code=404, detail="Maintenance task not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and maintenance.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot access documents for other society")
    
    documents = maintenance.documents if maintenance.documents else []
    
    return {
        "total": len(documents),
        "documents": [
            {
                "id": d.id,
                "document_name": d.document_name,
                "file_path": d.file_path,
                "file_type": d.file_type,
                "uploaded_at": d.uploaded_at.isoformat() if d.uploaded_at else None,
            }
            for d in documents
        ]
    }


@router.delete("/documents/{document_id}")
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Delete a document"""
    document = db.query(models.MaintenanceDocument).filter(
        models.MaintenanceDocument.id == document_id
    ).first()
    
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    
    maintenance = document.maintenance
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and maintenance.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot delete documents for other society")
    
    # Delete file
    try:
        if os.path.exists(document.file_path):
            os.remove(document.file_path)
    except Exception:
        pass
    
    db.delete(document)
    db.commit()
    
    return {"message": "Document deleted successfully"}
