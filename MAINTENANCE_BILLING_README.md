# 💰 Maintenance & Billing Management System

## Overview

A comprehensive maintenance and billing management system integrated into the SMS Society Management platform. This module allows society managers to efficiently track maintenance work, auto-generate monthly bills, record payments, and identify defaulters.

## Features

### 1. ✅ Maintenance Work Tracking

**Location**: Society Manager Dashboard → Maintenance & Billing → Work Details

**Capabilities**:
- Add new maintenance work with detailed information
- Track contractor/worker details (name, phone, email)
- Set work duration (start and end dates)
- Define budget/amount for each maintenance project
- Attach multiple documents (contracts, invoices, photos)
- Track maintenance status (pending, in_progress, completed)

**Fields**:
- **Work Title**: Name of the maintenance work (e.g., "Roof Repair", "Plumbing Fix")
- **Description**: Detailed description of the work
- **Assigned To**: Contractor/Worker full name
- **Contact & Email**: Contractor's contact details
- **Start Date**: When the work begins
- **End Date**: When the work is expected to complete
- **Budget Amount**: Total amount allocated for this maintenance
- **Documents**: Upload contracts, invoices, and other related documents

---

### 2. 💵 Auto-Generate Monthly Maintenance Bills

**Location**: Society Manager Dashboard → Maintenance & Billing → Generate Bills

**Capabilities**:
- Generate bills for ALL residents in one click
- Set custom bill amount and due date
- Select billing month/year
- Optionally link bills to specific maintenance work
- Prevent duplicate bills for the same month/year
- View recently generated bills in a table

**Process**:
1. Click "Generate New Bills" button
2. Enter bill amount per resident
3. Set due date
4. Select month and year
5. (Optional) Link to a maintenance work item
6. Click "Generate Bills for All Residents"

**Output**:
- Bills are created for each resident of the society
- Each bill tracks: amount, due date, status, payment history
- Bills automatically link maintenance work with resident charges

---

### 3. 🔔 Payment Status Tracking

**Location**: Society Manager Dashboard → Maintenance & Billing → Payment Status

**Capabilities**:
- Record payments against bills
- Support multiple payment methods (Online, Cash, Cheque, Bank Transfer)
- Track transaction IDs for online payments
- Add payment notes
- View payment history per bill
- Update bill status automatically (Unpaid → Partial Paid → Paid)
- Apply late fees to overdue bills

**Payment Recording**:
1. Select a bill from the dropdown (shows outstanding amount)
2. Enter amount paid
3. Select payment method
4. (Optional) Add transaction ID and notes
5. Click "Record Payment"

**Status Updates**:
- Unpaid: No payments made
- Partial Paid: Some amount paid, balance pending
- Paid: Full amount collected

---

### 4. ⚠️ Defaulters Management

**Location**: Society Manager Dashboard → Maintenance & Billing → Defaulters List

**Capabilities**:
- View all residents with unpaid/partially paid bills
- See total outstanding amount per resident
- Track days overdue
- Quick access to record payment
- Color-coded severity (red for more than 30 days overdue)

**Defaulter Information**:
- Resident name and email
- Total outstanding amount
- Number of bills pending
- Days overdue (compared to due date)
- Action buttons to record payments

---

### 5. 📊 Financial Summary Dashboard

**Location**: Society Manager Dashboard → Maintenance & Billing (Main Section)

**Metrics Displayed**:
- **Total Bills**: Total number of bills generated
- **Amount Due**: Total amount pending collection
- **Collected**: Total amount paid by residents
- **Collection %**: Percentage of bills collected

**Summary Details**:
- Count of paid bills
- Count of partially paid bills
- Count of unpaid bills
- Late fee totals
- Outstanding balance

---

## Database Schema

### Models Created

#### 1. `Maintenance`
- Stores maintenance work details
- Links to Society via `society_id`
- Tracks assigned contractor information
- Maintains work status, dates, and budget
- Relationships: Has many Bills and Documents

```
Fields:
- title: String (e.g., "Roof Repair")
- description: Text (detailed info)
- assigned_to_name: String (contractor name)
- assigned_to_contact: Phone
- assigned_to_email: Email
- start_date: Date
- end_date: Date
- amount: Float (budget)
- status: String (pending, in_progress, completed)
```

#### 2. `MaintenanceBill`
- Monthly invoices for each resident
- Links to Maintenance work (optional)
- Tracks bill amount, due date, status
- Manages late fees

```
Fields:
- bill_amount: Float
- due_date: Date
- status: String (unpaid, partial_paid, paid)
- bill_month: Integer (1-12)
- bill_year: Integer
- late_fee_percentage: Float (default 5%)
- late_fee_applied: Boolean
```

#### 3. `MaintenancePayment`
- Individual payment records
- Links to MaintenanceBill
- Tracks payment method and transaction ID

```
Fields:
- amount_paid: Float
- payment_date: DateTime
- payment_method: String (online, cash, cheque, bank_transfer)
- transaction_id: String (for online payments)
- notes: Text
```

#### 4. `MaintenanceDocument`
- Stores attached documents for maintenance work
- Tracks file path and upload timestamp

```
Fields:
- document_name: String (e.g., "Contract 2024")
- file_path: String
- file_type: String (.pdf, .doc, etc.)
- uploaded_at: DateTime
```

---

## API Endpoints

### Maintenance Management

- `GET /maintenance/list` - Get all maintenance tasks
- `POST /maintenance/create` - Create new maintenance task
- `PUT /maintenance/{id}` - Update maintenance task
- `POST /maintenance/documents/upload/{maintenance_id}` - Upload document
- `GET /maintenance/documents/list/{maintenance_id}` - Get documents
- `DELETE /maintenance/documents/{document_id}` - Delete document

### Bill Management

- `GET /maintenance/bills/list` - Get all bills (with filters)
- `GET /maintenance/bills/{bill_id}` - Get bill details
- `POST /maintenance/bills/generate` - Generate bills for all residents
- `POST /maintenance/bills/{bill_id}/apply-late-fee` - Apply late fee

### Payment Management

- `POST /maintenance/payments/record` - Record a payment
- `GET /maintenance/payments/list/{bill_id}` - Get bill payments

### Analytics

- `GET /maintenance/defaulters` - Get list of defaulters
- `GET /maintenance/summary/financial` - Get financial summary

---

## Authorization & Multi-Tenancy

### Access Control
- **Admin**: Can manage maintenance for any society
- **Society Manager**: Can only manage their own society's maintenance
- **Guard/Resident**: No access to maintenance management (can be added in future)

### Data Filtering
- Society managers automatically see only their society's data
- Admins can filter by society if needed

---

## Usage Workflow

### Complete Workflow Example

**Month 1: Set up Maintenance Work**
1. Go to Maintenance & Billing → Work Details
2. Click "Add Maintenance Work"
3. Enter: Roof Repair, Contractor: "Raj Builders", Duration: 15-20 Mar 2025, Budget: ₹50,000
4. Create the work item

**Month 1-2: Generate Monthly Bills**
1. Go to Generate Bills tab
2. Enter: Amount ₹500 per resident, Due Date: 31-Mar-2025, Month/Year: March 2025
3. Link to "Roof Repair" maintenance work (optional)
4. Click "Generate Bills for All Residents"
5. View the generated bills in the table

**Month 2: Record Payments**
1. Go to Payment Status tab
2. Residents paying: Select resident bill, enter amount, select payment method
3. Click "Record Payment"
4. Repeat for other residents

**Month 3: Monitor Defaulters**
1. Go to Defaulters List tab
2. See residents who haven't paid
3. Click "Record Payment" to collect from them

**Ongoing: View Financial Summary**
1. See real-time metrics on main Maintenance page
2. Track collection percentage
3. Identify gaps in payment collection

---

## Future Enhancements

### Phase 2 Features (Upcoming)
- [ ] Online payment gateway integration (Razorpay, PayPal)
- [ ] PDF bill receipt generation
- [ ] Email notifications for bills and overdues
- [ ] SMS alerts for defaulters
- [ ] Monthly revenue reports
- [ ] Budget vs actual spending comparison
- [ ] Contractor performance ratings
- [ ] Recurring maintenance templates
- [ ] Automated late fee calculations
- [ ] Mobile app integration

### Phase 3 Features
- [ ] Tenant-specific utilities tracking
- [ ] Amenity maintenance scheduling
- [ ] Complaint integration
- [ ] Work order digitization
- [ ] Budget forecasting

---

## Important Notes

### Permissions
- Only **society_manager** and **admin** roles can access maintenance features
- Society managers are restricted to their own society data
- Global admins can manage all societies

### Data Validation
- Bills cannot be generated for the same month/year twice
- Payment amount cannot exceed outstanding balance
- Late fees apply only to overdue bills (> due date)
- Maintenance work dates must have start_date < end_date

### File Storage
- Documents are uploaded to `uploads/maintenance` directory
- File naming: `maint_{maintenance_id}_{timestamp}.{extension}`
- Supports all file formats (PDF, Doc, Images, etc.)

---

## Testing Checklist

- [ ] Create a maintenance work item
- [ ] Generate bills for all residents
- [ ] Record a payment for a bill
- [ ] View payment status in the table
- [ ] Check defaulters list
- [ ] View financial summary
- [ ] Upload a document
- [ ] Apply late fee to overdue bill
- [ ] Verify multi-tenancy (society manager can't see other societies)

---

## Troubleshooting

**Issue**: Bills not generating
- Check if a bill already exists for that month/year
- Verify residents exist in the society
- Check admin logs for errors

**Issue**: Payment not recording
- Verify bill is still unpaid or partially paid
- Check payment amount doesn't exceed outstanding
- Ensure bill_id is valid

**Issue**: Defaulters not showing
- Ensure bills exist and are unpaid/partially paid
- Check if bills are past due date

---

## Support

For issues or questions, please refer to:
- Backend logs: `docker logs backend-container`
- Database: Check `maintenance_bills`, `maintenance_payments` tables
- API Response: Check HTTP status codes and error messages
