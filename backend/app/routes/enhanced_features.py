"""
Enhanced Maintenance Features:
- Online Payment Gateway Integration (Razorpay, PayPal)
- PDF Receipt Generation & Email
- SMS Alerts for Overdue Payments
- Recurring Maintenance Templates
- Budget vs Actual Reports
"""

from fastapi import APIRouter, Depends, HTTPException, status, File, UploadFile
from sqlalchemy.orm import Session
from sqlalchemy import and_, extract, func
from datetime import datetime, date, timedelta
import json
import random
import string
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from pathlib import Path

from ..database import get_db
from .. import models, schemas
from ..core.security import get_current_user

router = APIRouter(prefix="/enhanced", tags=["Enhanced Features"])

# ===== AUTHORIZATION =====
def check_manager(current_user: models.User = Depends(get_current_user)):
    if current_user.role not in ["admin", "society_manager"]:
        raise HTTPException(status_code=403, detail="Only managers can access enhanced features")
    return current_user


def get_user_society_id(current_user: models.User):
    if current_user.role == "society_manager":
        if not current_user.society_id:
            raise HTTPException(status_code=400, detail="Manager not linked to a society")
        return current_user.society_id
    return None


# ===== HELPER FUNCTIONS =====

def generate_receipt_number():
    """Generate unique receipt number"""
    timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    random_str = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
    return f"RCPT-{timestamp}-{random_str}"


def generate_pdf_receipt(bill_id: int, payment_id: int, db: Session):
    """Generate PDF receipt for payment"""
    bill = db.query(models.MaintenanceBill).filter(models.MaintenanceBill.id == bill_id).first()
    payment = db.query(models.MaintenancePayment).filter(models.MaintenancePayment.id == payment_id).first()
    
    if not bill or not payment:
        return None
    
    # Create uploads directory
    pdf_dir = Path("uploads/receipts")
    pdf_dir.mkdir(parents=True, exist_ok=True)
    
    # Generate PDF filename
    pdf_filename = f"receipt_{bill_id}_{payment_id}.pdf"
    pdf_path = pdf_dir / pdf_filename
    
    # Create PDF
    doc = SimpleDocTemplate(str(pdf_path), pagesize=letter)
    elements = []
    styles = getSampleStyleSheet()
    
    # Title
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=colors.HexColor('#0066cc'),
        spaceAfter=30,
        alignment=1
    )
    elements.append(Paragraph("PAYMENT RECEIPT", title_style))
    elements.append(Spacer(1, 12))
    
    # Receipt details
    receipt_data = [
        ['Receipt Number:', f'RCPT-{bill_id}-{payment_id}'],
        ['Date:', payment.payment_date.strftime('%d-%m-%Y %H:%M') if payment.payment_date else 'N/A'],
        ['Bill ID:', str(bill_id)],
        ['Resident:', bill.resident.name if bill.resident else 'N/A'],
        ['Email:', bill.resident.email if bill.resident else 'N/A'],
        ['', ''],
        ['Bill Amount:', f"₹{bill.bill_amount:.2f}"],
        ['Late Fee:', f"₹{bill.late_fee_amount:.2f}"],
        ['Total Due:', f"₹{bill.bill_amount + bill.late_fee_amount:.2f}"],
        ['Amount Paid:', f"₹{payment.amount_paid:.2f}"],
        ['Payment Method:', payment.payment_method or 'N/A'],
        ['Transaction ID:', payment.transaction_id or 'N/A'],
        ['Notes:', payment.notes or 'No notes'],
    ]
    
    receipt_table = Table(receipt_data, colWidths=[150, 300])
    receipt_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), colors.lightgrey),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.black),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
        ('GRID', (0, 0), (-1, -1), 1, colors.black),
    ]))
    
    elements.append(receipt_table)
    elements.append(Spacer(1, 20))
    
    # Footer
    footer_style = ParagraphStyle(
        'Footer',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.grey,
        alignment=1
    )
    elements.append(Paragraph("Thank you for your payment!", footer_style))
    
    # Build PDF
    doc.build(elements)
    
    return str(pdf_path)


# ===== ONLINE PAYMENT ENDPOINTS =====

@router.post("/payments/initiate-online")
def initiate_online_payment(
    payload: schemas.OnlinePaymentInitiate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Initiate online payment via Razorpay or PayPal"""
    bill = db.query(models.MaintenanceBill).filter(models.MaintenanceBill.id == payload.bill_id).first()
    
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and bill.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot access this bill")
    
    if payload.gateway.lower() == "razorpay":
        # Razorpay integration
        gateway_order_id = f"ORDER-{bill.id}-{datetime.utcnow().timestamp()}"
        
        return {
            "gateway": "razorpay",
            "order_id": gateway_order_id,
            "amount": int(payload.amount * 100),  # Amount in paise
            "currency": "INR",
            "customer_email": payload.email,
            "bill_id": bill.id,
            "message": "Razorpay integration - implement your API key and secret"
        }
    
    elif payload.gateway.lower() == "paypal":
        # PayPal integration
        return {
            "gateway": "paypal",
            "amount": payload.amount,
            "currency": "INR",
            "customer_email": payload.email,
            "bill_id": bill.id,
            "message": "PayPal integration - implement your client ID and secret"
        }
    
    else:
        raise HTTPException(status_code=400, detail="Unsupported payment gateway")


@router.post("/payments/callback")
def payment_callback(
    payload: schemas.OnlinePaymentCallback,
    db: Session = Depends(get_db)
):
    """Handle payment gateway callback"""
    
    # Verify and process payment
    payment = db.query(models.MaintenancePayment).filter(
        models.MaintenancePayment.id == payload.payment_id
    ).first()
    
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found")
    
    # Create/update gateway record
    gateway = db.query(models.PaymentGateway).filter(
        models.PaymentGateway.payment_id == payload.payment_id
    ).first()
    
    if not gateway:
        gateway = models.PaymentGateway(
            payment_id=payload.payment_id,
            gateway_name=payload.gateway_name,
            gateway_transaction_id=payload.gateway_transaction_id,
            gateway_response=json.dumps(payload.response_data or {}),
        )
        db.add(gateway)
    else:
        gateway.gateway_transaction_id = payload.gateway_transaction_id
        gateway.gateway_response = json.dumps(payload.response_data or {})
    
    gateway.gateway_status = payload.status
    
    if payload.status == "completed":
        payment.transaction_id = payload.gateway_transaction_id
    
    db.commit()
    
    return {"message": "Payment callback processed"}


# ===== PDF RECEIPT ENDPOINTS =====

@router.post("/receipts/generate/{payment_id}")
def generate_receipt(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Generate PDF receipt for a payment"""
    payment = db.query(models.MaintenancePayment).filter(
        models.MaintenancePayment.id == payment_id
    ).first()
    
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    
    bill = payment.bill
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and bill.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot access this payment")
    
    # Check if receipt already exists
    existing_receipt = db.query(models.PaymentReceipt).filter(
        models.PaymentReceipt.payment_id == payment_id
    ).first()
    
    if existing_receipt:
        return {
            "id": existing_receipt.id,
            "receipt_number": existing_receipt.receipt_number,
            "pdf_path": existing_receipt.pdf_file_path,
            "message": "Receipt already generated"
        }
    
    # Generate new receipt
    pdf_path = generate_pdf_receipt(bill.id, payment_id, db)
    receipt_number = generate_receipt_number()
    
    receipt = models.PaymentReceipt(
        payment_id=payment_id,
        bill_id=bill.id,
        receipt_number=receipt_number,
        pdf_file_path=pdf_path
    )
    
    db.add(receipt)
    db.commit()
    db.refresh(receipt)
    
    return {
        "id": receipt.id,
        "receipt_number": receipt_number,
        "pdf_path": pdf_path,
        "message": "Receipt generated successfully"
    }


@router.post("/receipts/{receipt_id}/send-email")
def send_receipt_email(
    receipt_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Send receipt via email"""
    receipt = db.query(models.PaymentReceipt).filter(
        models.PaymentReceipt.id == receipt_id
    ).first()
    
    if not receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")
    
    bill = receipt.bill
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and bill.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot access this receipt")
    
    # Email integration (implement your email service)
    email = bill.resident.email if bill.resident else None
    
    if not email:
        raise HTTPException(status_code=400, detail="Resident email not found")
    
    # Mock email sending
    receipt.email_sent = True
    receipt.email_sent_at = datetime.utcnow()
    receipt.email_recipient = email
    
    db.commit()
    
    return {
        "message": f"Receipt sent to {email}",
        "email": email
    }


# ===== SMS ALERT ENDPOINTS =====

@router.post("/alerts/send-overdue-sms")
def send_overdue_sms(
    bill_id: int | None = None,
    days_overdue: int = 5,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Send SMS alerts to residents with overdue bills"""
    user_society_id = get_user_society_id(current_user)
    
    query = db.query(models.MaintenanceBill).filter(
        models.MaintenanceBill.status.in_(["unpaid", "partial_paid"])
    )
    
    if current_user.role == "society_manager":
        query = query.filter(models.MaintenanceBill.society_id == user_society_id)
    
    if bill_id:
        query = query.filter(models.MaintenanceBill.id == bill_id)
    
    # Filter by overdue days
    cutoff_date = date.today() - timedelta(days=days_overdue)
    query = query.filter(models.MaintenanceBill.due_date <= cutoff_date)
    
    bills = query.all()
    
    sms_sent_count = 0
    
    for bill in bills:
        if not bill.resident or not hasattr(bill.resident, 'phone'):
            continue
        
        outstanding = (bill.bill_amount + bill.late_fee_amount) - sum(
            p.amount_paid for p in bill.payments
        ) if bill.payments else (bill.bill_amount + bill.late_fee_amount)
        
        message = f"SMS Alert: Your maintenance bill (₹{outstanding:.2f}) is overdue since {bill.due_date}. Please pay at your earliest convenience."
        
        # Create notification log (mock implementation)
        notification = models.NotificationLog(
            bill_id=bill.id,
            resident_id=bill.resident_id,
            notification_type="sms_overdue",
            status="sent",
            recipient_phone=getattr(bill.resident, 'phone', None),
            message_content=message,
            sent_at=datetime.utcnow()
        )
        
        db.add(notification)
        sms_sent_count += 1
    
    db.commit()
    
    return {
        "message": f"SMS alerts sent to {sms_sent_count} residents",
        "alerts_sent": sms_sent_count
    }


@router.get("/alerts/notification-log")
def get_notification_log(
    bill_id: int | None = None,
    notification_type: str | None = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Get notification log"""
    user_society_id = get_user_society_id(current_user)
    
    query = db.query(models.NotificationLog)
    
    if bill_id:
        query = query.filter(models.NotificationLog.bill_id == bill_id)
    
    if notification_type:
        query = query.filter(models.NotificationLog.notification_type == notification_type)
    
    notifications = query.all()
    
    return {
        "total": len(notifications),
        "notifications": [
            {
                "id": n.id,
                "bill_id": n.bill_id,
                "resident_name": n.resident.name if n.resident else None,
                "notification_type": n.notification_type,
                "status": n.status,
                "recipient": n.recipient_phone or n.recipient_email,
                "created_at": n.created_at.isoformat() if n.created_at else None,
                "sent_at": n.sent_at.isoformat() if n.sent_at else None,
            }
            for n in notifications
        ]
    }


# ===== RECURRING MAINTENANCE ENDPOINTS =====

@router.post("/recurring/create")
def create_recurring_maintenance(
    payload: schemas.MaintenanceRecurringCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Create recurring maintenance template"""
    user_society_id = get_user_society_id(current_user)
    
    if current_user.role == "society_manager" and payload.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot create for other society")
    
    # Calculate next scheduled date
    today = date.today()
    if payload.frequency == "monthly":
        next_date = today + timedelta(days=30)
    elif payload.frequency == "quarterly":
        next_date = today + timedelta(days=90)
    elif payload.frequency == "half_yearly":
        next_date = today + timedelta(days=180)
    elif payload.frequency == "yearly":
        next_date = today + timedelta(days=365)
    else:
        next_date = None
    
    recurring = models.MaintenanceRecurring(
        society_id=payload.society_id,
        title=payload.title,
        description=payload.description,
        frequency=payload.frequency,
        assigned_to_name=payload.assigned_to_name,
        assigned_to_contact=payload.assigned_to_contact,
        assigned_to_email=payload.assigned_to_email,
        estimated_amount=payload.estimated_amount,
        next_scheduled_date=next_date,
        created_by_user_id=current_user.id
    )
    
    db.add(recurring)
    db.commit()
    db.refresh(recurring)
    
    return {
        "id": recurring.id,
        "message": "Recurring maintenance template created",
        "next_scheduled": next_date.isoformat() if next_date else None
    }


@router.get("/recurring/list")
def get_recurring_maintenance(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager),
    society_id: int | None = None,
    is_active: bool | None = True
):
    """Get recurring maintenance templates"""
    user_society_id = get_user_society_id(current_user)
    
    query = db.query(models.MaintenanceRecurring)
    
    if current_user.role == "society_manager":
        query = query.filter(models.MaintenanceRecurring.society_id == user_society_id)
    elif society_id:
        query = query.filter(models.MaintenanceRecurring.society_id == society_id)
    
    if is_active is not None:
        query = query.filter(models.MaintenanceRecurring.is_active == is_active)
    
    templates = query.all()
    
    return {
        "total": len(templates),
        "recurring_maintenance": [
            {
                "id": t.id,
                "title": t.title,
                "frequency": t.frequency,
                "assigned_to": t.assigned_to_name,
                "estimated_amount": t.estimated_amount,
                "next_scheduled": t.next_scheduled_date.isoformat() if t.next_scheduled_date else None,
                "is_active": t.is_active,
            }
            for t in templates
        ]
    }


@router.post("/recurring/{recurring_id}/create-maintenance")
def create_from_recurring(
    recurring_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Create maintenance task from recurring template"""
    recurring = db.query(models.MaintenanceRecurring).filter(
        models.MaintenanceRecurring.id == recurring_id
    ).first()
    
    if not recurring:
        raise HTTPException(status_code=404, detail="Recurring maintenance template not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and recurring.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot create from other society's template")
    
    # Create maintenance from template
    today = date.today()
    if recurring.frequency == "monthly":
        end_date = today + timedelta(days=30)
    elif recurring.frequency == "quarterly":
        end_date = today + timedelta(days=90)
    elif recurring.frequency == "half_yearly":
        end_date = today + timedelta(days=180)
    else:  # yearly
        end_date = today + timedelta(days=365)
    
    maintenance = models.Maintenance(
        society_id=recurring.society_id,
        title=recurring.title,
        description=f"{recurring.description}\n[Auto-created from recurring template]",
        assigned_to_name=recurring.assigned_to_name,
        assigned_to_contact=recurring.assigned_to_contact,
        assigned_to_email=recurring.assigned_to_email,
        start_date=today,
        end_date=end_date,
        amount=recurring.estimated_amount,
        created_by_user_id=current_user.id,
        status="pending"
    )
    
    db.add(maintenance)
    db.flush()
    
    # Update recurring template
    recurring.last_maintenance_id = maintenance.id
    
    # Calculate next scheduled date
    if recurring.frequency == "monthly":
        recurring.next_scheduled_date = end_date + timedelta(days=1)
    elif recurring.frequency == "quarterly":
        recurring.next_scheduled_date = end_date + timedelta(days=1)
    elif recurring.frequency == "half_yearly":
        recurring.next_scheduled_date = end_date + timedelta(days=1)
    else:  # yearly
        recurring.next_scheduled_date = end_date + timedelta(days=1)
    
    db.commit()
    db.refresh(maintenance)
    
    return {
        "maintenance_id": maintenance.id,
        "message": "Maintenance created from recurring template",
        "title": maintenance.title
    }


# ===== BUDGET REPORT ENDPOINTS =====

@router.get("/budget-report/list")
def get_budget_reports(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager),
    society_id: int | None = None,
    report_year: int | None = None
):
    """Get budget reports"""
    user_society_id = get_user_society_id(current_user)
    
    query = db.query(models.MaintenanceBudgetReport)
    
    if current_user.role == "society_manager":
        query = query.filter(models.MaintenanceBudgetReport.society_id == user_society_id)
    elif society_id:
        query = query.filter(models.MaintenanceBudgetReport.society_id == society_id)
    
    if report_year:
        query = query.filter(models.MaintenanceBudgetReport.report_year == report_year)
    
    reports = query.all()
    
    return {
        "total": len(reports),
        "budget_reports": [
            {
                "id": r.id,
                "period": f"{r.report_month}/{r.report_year}",
                "planned_budget": r.planned_budget,
                "actual_spent": r.actual_spent,
                "variance": r.budget_variance,
                "variance_percentage": r.variance_percentage,
                "status": r.status,
            }
            for r in reports
        ]
    }


@router.post("/budget-report/generate")
def generate_budget_report(
    report_month: int,
    report_year: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager),
    society_id: int | None = None
):
    """Generate budget vs actual report for a month"""
    user_society_id = get_user_society_id(current_user)
    
    if current_user.role == "society_manager":
        society_id = user_society_id
    elif not society_id:
        raise HTTPException(status_code=400, detail="Please specify society_id")
    
    if current_user.role == "society_manager" and society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot generate report for other society")
    
    # Check if report already exists
    existing = db.query(models.MaintenanceBudgetReport).filter(
        and_(
            models.MaintenanceBudgetReport.society_id == society_id,
            models.MaintenanceBudgetReport.report_month == report_month,
            models.MaintenanceBudgetReport.report_year == report_year
        )
    ).first()
    
    if existing:
        return {"id": existing.id, "message": "Report already exists"}
    
    # Calculate planned budget (sum of maintenance by month)
    maintenance_tasks = db.query(models.Maintenance).filter(
        models.Maintenance.society_id == society_id
    ).all()
    
    planned_budget = 0.0
    maintenance_data = {}
    
    for maint in maintenance_tasks:
        # Check if maintenance falls in the month
        if maint.start_date and maint.end_date:
            if maint.start_date.month == report_month and maint.start_date.year == report_year:
                planned_budget += maint.amount
                maintenance_data[str(maint.id)] = {
                    "title": maint.title,
                    "planned": maint.amount,
                    "actual": 0.0
                }
    
    # Calculate actual spent (sum of payments for bills in the month)
    bills = db.query(models.MaintenanceBill).filter(
        and_(
            models.MaintenanceBill.society_id == society_id,
            models.MaintenanceBill.bill_month == report_month,
            models.MaintenanceBill.bill_year == report_year
        )
    ).all()
    
    actual_spent = 0.0
    
    for bill in bills:
        total_paid = sum(p.amount_paid for p in bill.payments) if bill.payments else 0.0
        actual_spent += total_paid
        
        if bill.maintenance_id and str(bill.maintenance_id) in maintenance_data:
            maintenance_data[str(bill.maintenance_id)]["actual"] += total_paid
    
    # Calculate variance
    variance = actual_spent - planned_budget
    variance_percentage = (variance / planned_budget * 100) if planned_budget > 0 else 0
    
    # Create report
    report = models.MaintenanceBudgetReport(
        society_id=society_id,
        report_month=report_month,
        report_year=report_year,
        planned_budget=planned_budget,
        actual_spent=actual_spent,
        budget_variance=variance,
        variance_percentage=variance_percentage,
        maintenance_data=json.dumps(maintenance_data),
        status="completed",
        created_by_user_id=current_user.id
    )
    
    db.add(report)
    db.commit()
    db.refresh(report)
    
    return {
        "id": report.id,
        "period": f"{report_month}/{report_year}",
        "planned_budget": planned_budget,
        "actual_spent": actual_spent,
        "variance": variance,
        "variance_percentage": round(variance_percentage, 2),
        "status": "completed",
        "message": "Budget report generated successfully"
    }


@router.get("/budget-report/{report_id}")
def get_budget_report_details(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(check_manager)
):
    """Get detailed budget report"""
    report = db.query(models.MaintenanceBudgetReport).filter(
        models.MaintenanceBudgetReport.id == report_id
    ).first()
    
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    user_society_id = get_user_society_id(current_user)
    if current_user.role == "society_manager" and report.society_id != user_society_id:
        raise HTTPException(status_code=403, detail="Cannot access this report")
    
    maintenance_breakdown = {}
    if report.maintenance_data:
        maintenance_breakdown = json.loads(report.maintenance_data)
    
    return {
        "id": report.id,
        "period": f"{report.report_month}/{report.report_year}",
        "planned_budget": report.planned_budget,
        "actual_spent": report.actual_spent,
        "variance": report.budget_variance,
        "variance_percentage": report.variance_percentage,
        "status": report.status,
        "maintenance_breakdown": maintenance_breakdown,
        "created_at": report.created_at.isoformat() if report.created_at else None,
    }
