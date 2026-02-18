from pydantic import BaseModel, EmailStr
from datetime import datetime, date

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str # admin, guard, resident
    society_id: int | None = None
    otp_verification_token: str | None = None

class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: str
    society_id: int | None = None

    class Config:
        from_attributes = True

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str

class VisitorCreate(BaseModel):
    name: str
    phone_number: str
    id_proof: str
    purpose: str
    resident_id: int


class VisitorResponse(BaseModel):
    id: int
    name: str
    phone_number: str | None = None
    id_proof: str | None = None
    id_proof_image_path: str | None = None
    purpose: str
    status: str | None = None
    resident_id: int | None = None  # Can be None for society visits
    risk_level: str | None = None
    ai_comment: str | None = None
    is_blacklisted: bool = False
    blacklist_reason: str | None = None
    guard_comments: str | None = None
    entry_time: datetime | None = None
    exit_time: datetime | None = None

    class Config:
        from_attributes = True

class SocietyCreate(BaseModel):
    name: str
    address: str
    manager_name: str
    manager_email: EmailStr
    manager_password: str

class SocietyResponse(BaseModel):
    id: int
    name: str
    address: str | None = None
    manager_id: int | None = None
    manager_name: str | None = None
    manager_email: str | None = None

    class Config:
        from_attributes = True


class VisitorBlacklistUpdate(BaseModel):
    is_blacklisted: bool
    reason: str | None = None


class NoticeCreate(BaseModel):
    title: str
    content: str
    expiry_date: datetime | None = None
    is_pinned: bool = False
    society_id: int | None = None


class NoticeUpdate(BaseModel):
    title: str | None = None
    content: str | None = None
    expiry_date: datetime | None = None
    is_pinned: bool | None = None
    society_id: int | None = None
    remove_attachment: bool = False


class NoticeResponse(BaseModel):
    id: int
    title: str
    content: str
    expiry_date: datetime | None = None
    is_pinned: bool = False
    attachment_path: str | None = None
    created_at: datetime
    created_by_user_id: int | None = None
    society_id: int | None = None
    is_read: bool = False
    read_at: datetime | None = None
    read_count: int = 0

    class Config:
        from_attributes = True


class NoticeReadResponse(BaseModel):
    notice_id: int
    user_id: int
    read_at: datetime


class NoticeReadReceiptItem(BaseModel):
    user_id: int
    name: str
    email: str
    role: str
    read_at: datetime


class AlertAcknowledgeRequest(BaseModel):
    alert_key: str
    society_id: int | None = None


class EmailOtpSendRequest(BaseModel):
    email: EmailStr


class EmailOtpVerifyRequest(BaseModel):
    email: EmailStr
    otp: str


# ========== MAINTENANCE & BILLING SCHEMAS ==========

class MaintenanceDocumentCreate(BaseModel):
    document_name: str
    file_path: str
    file_type: str | None = None


class MaintenanceDocumentResponse(BaseModel):
    id: int
    maintenance_id: int
    document_name: str
    file_path: str
    file_type: str | None = None
    uploaded_at: datetime
    uploaded_by_user_id: int | None = None

    class Config:
        from_attributes = True


class MaintenanceCreate(BaseModel):
    title: str
    description: str | None = None
    assigned_to_name: str
    assigned_to_contact: str | None = None
    assigned_to_email: str | None = None
    start_date: date
    end_date: date
    amount: float
    society_id: int


class MaintenanceUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    assigned_to_name: str | None = None
    assigned_to_contact: str | None = None
    assigned_to_email: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    amount: float | None = None
    status: str | None = None


class MaintenanceResponse(BaseModel):
    id: int
    society_id: int
    title: str
    description: str | None = None
    status: str
    assigned_to_name: str
    assigned_to_contact: str | None = None
    assigned_to_email: str | None = None
    start_date: date
    end_date: date
    amount: float
    created_at: datetime
    created_by_user_id: int | None = None
    documents: list[MaintenanceDocumentResponse] = []

    class Config:
        from_attributes = True


class MaintenanceBillCreate(BaseModel):
    resident_id: int
    maintenance_id: int | None = None
    bill_amount: float
    due_date: date
    bill_month: int
    bill_year: int
    society_id: int


class MaintenanceBillUpdate(BaseModel):
    bill_amount: float | None = None
    due_date: date | None = None
    status: str | None = None
    late_fee_percentage: float | None = None
    late_fee_applied: bool | None = None
    late_fee_amount: float | None = None


class MaintenancePaymentCreate(BaseModel):
    bill_id: int
    amount_paid: float
    payment_method: str | None = None
    transaction_id: str | None = None
    notes: str | None = None


class MaintenancePaymentResponse(BaseModel):
    id: int
    bill_id: int
    amount_paid: float
    payment_date: datetime
    payment_method: str | None = None
    transaction_id: str | None = None
    notes: str | None = None

    class Config:
        from_attributes = True


class MaintenanceBillResponse(BaseModel):
    id: int
    society_id: int
    maintenance_id: int | None = None
    resident_id: int
    bill_amount: float
    due_date: date
    status: str
    bill_month: int
    bill_year: int
    late_fee_percentage: float
    late_fee_applied: bool
    late_fee_amount: float
    created_at: datetime
    created_by_user_id: int | None = None
    payments: list[MaintenancePaymentResponse] = []
    resident_name: str | None = None
    resident_email: str | None = None
    maintenance_title: str | None = None

    class Config:
        from_attributes = True


# ========== ENHANCED FEATURES SCHEMAS ==========

class PaymentGatewayResponse(BaseModel):
    id: int
    payment_id: int
    gateway_name: str
    gateway_transaction_id: str | None = None
    gateway_order_id: str | None = None
    gateway_status: str
    created_at: datetime

    class Config:
        from_attributes = True


class PaymentReceiptCreate(BaseModel):
    payment_id: int
    bill_id: int
    receipt_number: str


class PaymentReceiptResponse(BaseModel):
    id: int
    payment_id: int
    bill_id: int
    receipt_number: str
    pdf_file_path: str | None = None
    email_sent: bool
    email_sent_at: datetime | None = None
    sms_sent: bool
    sms_sent_at: datetime | None = None
    created_at: datetime

    class Config:
        from_attributes = True


class NotificationLogResponse(BaseModel):
    id: int
    bill_id: int
    resident_id: int
    notification_type: str
    status: str
    recipient_phone: str | None = None
    recipient_email: str | None = None
    created_at: datetime
    sent_at: datetime | None = None

    class Config:
        from_attributes = True


class MaintenanceRecurringCreate(BaseModel):
    title: str
    description: str | None = None
    frequency: str  # monthly, quarterly, half_yearly, yearly
    assigned_to_name: str
    assigned_to_contact: str | None = None
    assigned_to_email: str | None = None
    estimated_amount: float
    society_id: int


class MaintenanceRecurringUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    frequency: str | None = None
    assigned_to_name: str | None = None
    assigned_to_contact: str | None = None
    assigned_to_email: str | None = None
    estimated_amount: float | None = None
    is_active: bool | None = None
    next_scheduled_date: date | None = None


class MaintenanceRecurringResponse(BaseModel):
    id: int
    society_id: int
    title: str
    description: str | None = None
    frequency: str
    assigned_to_name: str
    assigned_to_contact: str | None = None
    assigned_to_email: str | None = None
    estimated_amount: float
    is_active: bool
    next_scheduled_date: date | None = None
    created_at: datetime

    class Config:
        from_attributes = True


class BudgetReportResponse(BaseModel):
    id: int
    society_id: int
    report_month: int
    report_year: int
    planned_budget: float
    actual_spent: float
    budget_variance: float
    variance_percentage: float
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class OnlinePaymentInitiate(BaseModel):
    bill_id: int
    gateway: str  # razorpay, paypal
    amount: float
    email: str


class OnlinePaymentCallback(BaseModel):
    gateway_name: str
    gateway_transaction_id: str
    payment_id: int
    status: str  # completed, failed
    response_data: dict | None = None
