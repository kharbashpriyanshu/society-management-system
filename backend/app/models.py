from sqlalchemy import Column, Integer, String, ForeignKey, Text, DateTime, Boolean, UniqueConstraint, Float, Date
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base


class Society(Base):
    __tablename__ = "societies"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    address = Column(String, nullable=True)

    users = relationship("User", back_populates="society")
    visitors = relationship("Visitor", back_populates="society")
    notices = relationship("Notice", back_populates="society")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    password = Column(String, nullable=False)
    role = Column(String, nullable=False)  # admin, guard, resident

    society_id = Column(Integer, ForeignKey("societies.id"), nullable=True)
    society = relationship("Society", back_populates="users")


class Visitor(Base):
    __tablename__ = "visitors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    phone_number = Column(String, nullable=True)
    id_proof = Column(String, nullable=True)  # Driver's License, Passport, Aadhar, etc.
    id_proof_image_path = Column(String, nullable=True)  # Path to uploaded ID proof image
    purpose = Column(String, nullable=False)
    status = Column(String, default="pending")  # pending, approved, rejected

    resident_id = Column(Integer, ForeignKey("users.id"), nullable=True)  # Nullable for society visits
    resident = relationship("User")

    society_id = Column(Integer, ForeignKey("societies.id"), nullable=True)
    society = relationship("Society", back_populates="visitors")

    # AI fields
    risk_level = Column(String, default="low")  # low, medium, high
    ai_comment = Column(Text, nullable=True)
    is_blacklisted = Column(Boolean, default=False)
    blacklist_reason = Column(Text, nullable=True)

    # Guard comments
    guard_comments = Column(Text, nullable=True)

    # Entry/exit tracking
    entry_time = Column(DateTime, nullable=True)
    exit_time = Column(DateTime, nullable=True)


class Notice(Base):
    __tablename__ = "notices"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    expiry_date = Column(DateTime, nullable=True)
    is_pinned = Column(Boolean, default=False)
    attachment_path = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    society_id = Column(Integer, ForeignKey("societies.id"), nullable=True)
    society = relationship("Society", back_populates="notices")
    read_receipts = relationship("NoticeRead", back_populates="notice", cascade="all, delete-orphan")


class NoticeRead(Base):
    __tablename__ = "notice_reads"
    __table_args__ = (
        UniqueConstraint("notice_id", "user_id", name="uq_notice_reads_notice_user"),
    )

    id = Column(Integer, primary_key=True, index=True)
    notice_id = Column(Integer, ForeignKey("notices.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    read_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    notice = relationship("Notice", back_populates="read_receipts")


class AlertAcknowledgement(Base):
    __tablename__ = "alert_acknowledgements"
    __table_args__ = (
        UniqueConstraint("scope_key", "alert_key", name="uq_alert_ack_scope_key"),
    )

    id = Column(Integer, primary_key=True, index=True)
    scope_key = Column(String, nullable=False, index=True)  # e.g. society:1, global
    alert_key = Column(String, nullable=False, index=True)
    acknowledged_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    acknowledged_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class EmailOTP(Base):
    __tablename__ = "email_otps"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, nullable=False, index=True)
    otp_hash = Column(String, nullable=False)
    expires_at = Column(DateTime, nullable=False, index=True)
    is_used = Column(Boolean, default=False, nullable=False)
    used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    scope = Column(String, default="user_create", nullable=False)


# ========== MAINTENANCE & BILLING MODELS ==========

class Maintenance(Base):
    __tablename__ = "maintenance"

    id = Column(Integer, primary_key=True, index=True)
    society_id = Column(Integer, ForeignKey("societies.id"), nullable=False)
    society = relationship("Society")
    
    # Work details
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String, default="pending")  # pending, in_progress, completed
    
    # Contractor/Worker details
    assigned_to_name = Column(String, nullable=False)  # Name of contractor/worker
    assigned_to_contact = Column(String, nullable=True)  # Phone number
    assigned_to_email = Column(String, nullable=True)  # Email
    
    # Timeline
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    
    # Amount
    amount = Column(Float, nullable=False)
    
    # Tracking
    created_at = Column(DateTime, default=datetime.utcnow)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Relationships
    bills = relationship("MaintenanceBill", back_populates="maintenance", cascade="all, delete-orphan")
    documents = relationship("MaintenanceDocument", back_populates="maintenance", cascade="all, delete-orphan")


class MaintenanceDocument(Base):
    __tablename__ = "maintenance_documents"

    id = Column(Integer, primary_key=True, index=True)
    maintenance_id = Column(Integer, ForeignKey("maintenance.id"), nullable=False)
    
    # Document details
    document_name = Column(String, nullable=False)  # e.g., "Contract 2024", "Invoice"
    file_path = Column(String, nullable=False)
    file_type = Column(String, nullable=True)  # e.g., "pdf", "doc", "image"
    
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    uploaded_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Relationships
    maintenance = relationship("Maintenance", back_populates="documents")


class MaintenanceBill(Base):
    __tablename__ = "maintenance_bills"

    id = Column(Integer, primary_key=True, index=True)
    society_id = Column(Integer, ForeignKey("societies.id"), nullable=False)
    maintenance_id = Column(Integer, ForeignKey("maintenance.id"), nullable=True)
    resident_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    society = relationship("Society")
    resident = relationship("User", foreign_keys=[resident_id])
    maintenance = relationship("Maintenance", back_populates="bills")
    
    # Bill details
    bill_amount = Column(Float, nullable=False)
    due_date = Column(Date, nullable=False)
    
    # Status
    status = Column(String, default="unpaid")  # unpaid, partial_paid, paid
    
    # Month/Year
    bill_month = Column(Integer, nullable=False)  # 1-12
    bill_year = Column(Integer, nullable=False)
    
    # Late fees
    late_fee_percentage = Column(Float, default=5.0)  # Default 5% late fee
    late_fee_applied = Column(Boolean, default=False)
    late_fee_amount = Column(Float, default=0.0)
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Relationships
    payments = relationship("MaintenancePayment", back_populates="bill", cascade="all, delete-orphan")


class MaintenancePayment(Base):
    __tablename__ = "maintenance_payments"

    id = Column(Integer, primary_key=True, index=True)
    bill_id = Column(Integer, ForeignKey("maintenance_bills.id"), nullable=False)
    
    # Payment details
    amount_paid = Column(Float, nullable=False)
    payment_date = Column(DateTime, default=datetime.utcnow)
    payment_method = Column(String, nullable=True)  # cash, cheque, online, etc.
    transaction_id = Column(String, nullable=True)  # For online payments
    
    # Notes
    notes = Column(Text, nullable=True)
    
    # Relationships
    bill = relationship("MaintenanceBill", back_populates="payments")


# ========== ENHANCED FEATURES ==========

class PaymentGateway(Base):
    __tablename__ = "payment_gateways"

    id = Column(Integer, primary_key=True, index=True)
    payment_id = Column(Integer, ForeignKey("maintenance_payments.id"), nullable=False)
    
    # Gateway choice: razorpay, paypal, stripe
    gateway_name = Column(String, nullable=False)
    
    # External transaction details
    gateway_transaction_id = Column(String, nullable=True, index=True)
    gateway_order_id = Column(String, nullable=True)
    gateway_response = Column(Text, nullable=True)  # JSON response from gateway
    
    # Status: pending, completed, failed, refunded
    gateway_status = Column(String, default="pending")
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    payment = relationship("MaintenancePayment")


class PaymentReceipt(Base):
    __tablename__ = "payment_receipts"

    id = Column(Integer, primary_key=True, index=True)
    payment_id = Column(Integer, ForeignKey("maintenance_payments.id"), nullable=False)
    bill_id = Column(Integer, ForeignKey("maintenance_bills.id"), nullable=False)
    
    # Receipt details
    receipt_number = Column(String, unique=True, nullable=False, index=True)
    pdf_file_path = Column(String, nullable=True)
    
    # Email tracking
    email_sent = Column(Boolean, default=False)
    email_sent_at = Column(DateTime, nullable=True)
    email_recipient = Column(String, nullable=True)
    
    # SMS tracking
    sms_sent = Column(Boolean, default=False)
    sms_sent_at = Column(DateTime, nullable=True)
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    payment = relationship("MaintenancePayment")
    bill = relationship("MaintenanceBill")


class NotificationLog(Base):
    __tablename__ = "notification_logs"

    id = Column(Integer, primary_key=True, index=True)
    bill_id = Column(Integer, ForeignKey("maintenance_bills.id"), nullable=False)
    resident_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Notification type: sms_overdue, email_overdue, sms_reminder, email_reminder
    notification_type = Column(String, nullable=False, index=True)
    
    # Status: pending, sent, failed
    status = Column(String, default="pending")
    
    # Content
    recipient_phone = Column(String, nullable=True)
    recipient_email = Column(String, nullable=True)
    message_content = Column(Text, nullable=True)
    
    # Response
    error_message = Column(Text, nullable=True)
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    sent_at = Column(DateTime, nullable=True)
    
    # Relationships
    bill = relationship("MaintenanceBill")
    resident = relationship("User")


class MaintenanceRecurring(Base):
    __tablename__ = "maintenance_recurring"

    id = Column(Integer, primary_key=True, index=True)
    society_id = Column(Integer, ForeignKey("societies.id"), nullable=False)
    
    # Template details
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    
    # Frequency: monthly, quarterly, half-yearly, yearly
    frequency = Column(String, nullable=False)  # monthly, quarterly, half_yearly, yearly
    
    # Assigned contractor
    assigned_to_name = Column(String, nullable=False)
    assigned_to_contact = Column(String, nullable=True)
    assigned_to_email = Column(String, nullable=True)
    
    # Budget
    estimated_amount = Column(Float, nullable=False)
    
    # Status
    is_active = Column(Boolean, default=True)
    
    # Tracking
    last_maintenance_id = Column(Integer, ForeignKey("maintenance.id"), nullable=True)
    next_scheduled_date = Column(Date, nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Relationships
    society = relationship("Society")
    last_maintenance = relationship("Maintenance", foreign_keys=[last_maintenance_id])


class MaintenanceBudgetReport(Base):
    __tablename__ = "maintenance_budget_reports"

    id = Column(Integer, primary_key=True, index=True)
    society_id = Column(Integer, ForeignKey("societies.id"), nullable=False)
    
    # Period
    report_month = Column(Integer, nullable=False)
    report_year = Column(Integer, nullable=False)
    
    # Budget tracking
    planned_budget = Column(Float, nullable=False)  # Total planned budget
    actual_spent = Column(Float, nullable=False)  # Total spent
    
    # Breakdown by category
    maintenance_data = Column(Text, nullable=True)  # JSON: {maintenance_id: {name, planned, actual}}
    
    # Variance
    budget_variance = Column(Float, nullable=False)  # actual - planned (negative = under budget)
    variance_percentage = Column(Float, nullable=False)  # (variance / planned) * 100
    
    # Status: draft, completed, approved
    status = Column(String, default="draft")
    
    created_at = Column(DateTime, default=datetime.utcnow)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Relationships
    society = relationship("Society")
