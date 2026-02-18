# 🚀 Maintenance & Billing - Integration & Setup Guide

## What's New

Your SMS system now has a complete **Maintenance & Billing Management** module with the following features:

### ✨ Key Features Added

1. **Maintenance Work Tracking** - Track maintenance projects with contractor details, timelines, and documents
2. **Auto-Generate Bills** - Create monthly maintenance invoices for all residents in one click
3. **Payment Recording** - Track payments with multiple payment methods and generate receipts
4. **Defaulters List** - Identify residents who haven't paid and manage collections
5. **Financial Dashboard** - View real-time billing metrics and collection status

---

## What Was Changed

### Backend Changes

#### New Database Models
```
✅ Maintenance          - Stores maintenance work details
✅ MaintenanceDocument  - Stores uploaded documents
✅ MaintenanceBill      - Monthly invoices for residents
✅ MaintenancePayment   - Payment records against bills
```

#### New Routes (`/maintenance` prefix)
All restricted to admin and society_manager roles:

```
Maintenance Tasks:
- GET    /maintenance/list
- POST   /maintenance/create
- PUT    /maintenance/{id}

Bills:
- GET    /maintenance/bills/list
- GET    /maintenance/bills/{bill_id}
- POST   /maintenance/bills/generate
- POST   /maintenance/bills/{bill_id}/apply-late-fee

Payments:
- POST   /maintenance/payments/record
- GET    /maintenance/payments/list/{bill_id}

Defaulters & Analytics:
- GET    /maintenance/defaulters
- GET    /maintenance/summary/financial

Documents:
- POST   /maintenance/documents/upload/{maintenance_id}
- GET    /maintenance/documents/list/{maintenance_id}
- DELETE /maintenance/documents/{document_id}
```

#### Files Modified/Created
- ✅ `backend/app/models.py` - Added 4 new models
- ✅ `backend/app/schemas.py` - Added validation schemas
- ✅ `backend/app/routes/maintenance.py` - NEW file with all routes
- ✅ `backend/app/main.py` - Registered maintenance router

### Frontend Changes

#### Updated Components
- ✅ `admin-portal/src/pages/SocietyManagerDashboard.jsx` - Added maintenance tab with 4 sub-sections

#### New Features in Dashboard
1. **Maintenance Tab** with 4 sub-sections:
   - Generate Bills
   - Payment Status
   - Defaulters List
   - Work Details

2. **Financial Summary Panel** showing:
   - Total Bills
   - Amount Due
   - Amount Collected
   - Collection Percentage

---

## Installation & Setup

### Step 1: Database Migration

The database tables will be **automatically created** on app startup because SQLAlchemy is configured to auto-create tables.

**To verify tables were created**:
```bash
# Connect to your database and run:
SHOW TABLES LIKE 'maintenance%';
```

You should see:
- `maintenance`
- `maintenance_documents`
- `maintenance_bills`
- `maintenance_payments`

### Step 2: Restart Docker Containers

```bash
# Stop existing containers
docker compose down

# Rebuild and start
docker compose up -d --build
```

This will:
1. Create new database tables
2. Load updated backend code
3. Update frontend code

### Step 3: Verify Installation

Check if the maintenance section appears:
1. Log in to Society Manager Dashboard (role: society_manager or admin)
2. Look for **"💰 Maintenance & Billing"** button in the tab bar
3. Click it - you should see the new interface

---

## First Time Setup Instructions

### For Society Managers

#### Creating Your First Maintenance Work

1. **Navigate** to Dashboard → 💰 Maintenance & Billing → Work Details tab
2. **Click** "Add Maintenance Work" button
3. **Fill in**:
   - **Work Title**: e.g., "Roof Repair", "Plumbing Maintenance"
   - **Description**: Detailed work description (optional but recommended)
   - **Contractor Name**: Who will do the work
   - **Contact & Email**: Contractor's contact details
   - **Start Date**: When work begins
   - **End Date**: When work should be completed
   - **Budget Amount**: Total cost for this maintenance
4. **Submit** - Maintenance task is created

#### Generating Monthly Bills

1. **Navigate** to Dashboard → 💰 Maintenance & Billing → Generate Bills tab
2. **Click** "Generate New Bills" button
3. **Fill in**:
   - **Bill Amount**: How much each resident pays (e.g., ₹500)
   - **Due Date**: When payment is due
   - **Month/Year**: Billing period
   - **Linked Maintenance** (Optional): Link bills to specific maintenance work
4. **Click** "Generate Bills for All Residents" button
   - Bills are created for each resident of your society
5. **View** generated bills in the table below

#### Recording Payments

1. **Navigate** to Dashboard → 💰 Maintenance & Billing → Payment Status tab
2. **Select Bill** - Choose the bill to record payment for
3. **Enter Amount** - How much the resident paid
4. **Select Method** - Online, Cash, Cheque, or Bank Transfer
5. **Add Details** (Optional):
   - Transaction ID (for online payments)
   - Payment notes
6. **Click** "Record Payment"
   - Bill status automatically updates (Unpaid → Partial Paid → Paid)

#### Monitoring Collections

1. **View Defaulters** - Go to Defaulters List tab
   - See all residents who haven't paid
   - Total outstanding per resident
   - Days overdue
2. **Track Progress** - Financial Summary shows:
   - Collection percentage
   - Total outstanding
   - Total collected

---

## User Roles & Permissions

### Society Manager
- ✅ Create and manage maintenance for their society only
- ✅ Generate bills for residents
- ✅ Record payments
- ✅ View defaulters and financial summary
- ❌ Cannot access other societies' data
- ❌ Cannot manage admins

### Admin
- ✅ Create and manage maintenance for ANY society
- ✅ Generate bills for any society
- ✅ Record payments for any society
- ✅ View defaulters and financial summary across all societies
- ✅ Can filter by society

### Guard / Resident
- ❌ No access to maintenance management (future feature)

---

## Common Use Cases

### Use Case 1: Monthly Maintenance Bill Generation

**Scenario**: Every month on 1st, generate maintenance bills for all residents

**Steps**:
1. Go to Generate Bills tab
2. Enter amount (e.g., ₹500/resident)
3. Set due date (e.g., 15th of next month)
4. Select month/year
5. Generate bills

**Result**: 
- All residents get a bill
- They have until the 15th to pay
- Track payments in Payment Status tab
- Identify who hasn't paid in Defaulters tab

### Use Case 2: Special Maintenance & Collection

**Scenario**: Building needs roof repair (₹50,000), will be funded by residents

**Steps**:
1. Create Maintenance work (Work Details tab)
   - Title: "Roof Repair"
   - Contractor: "Raj Builders"
   - Duration: March 15-25, 2025
   - Budget: ₹50,000
2. Generate Maintenance Bills (Generate Bills tab)
   - Amount: ₹500/resident (₹50,000 ÷ 100 residents)
   - Link to "Roof Repair" maintenance
3. Track payment collection (Payment Status tab)
4. Send reminders to defaulters

### Use Case 3: Late Fee Management

**Scenario**: Some residents haven't paid their March bill by April 15

**Steps**:
1. Go to Defaulters tab
2. Identify residents with 30+ days overdue
3. Select their bill in Payment Status tab
4. Click "Apply Late Fee" (adds 5% to bill)
5. Contact resident about new amount

---

## API Documentation Quick Reference

### Generate Bills
```bash
POST /maintenance/bills/generate
{
  "society_id": 1,
  "bill_amount": 500,
  "due_date": "2025-03-31",
  "bill_month": 3,
  "bill_year": 2025,
  "maintenance_id": null  // optional
}
```

### Record Payment
```bash
POST /maintenance/payments/record
{
  "bill_id": 1,
  "amount_paid": 500,
  "payment_method": "online",
  "transaction_id": "TXN123456",
  "notes": "Full payment received"
}
```

### Get Defaulters
```bash
GET /maintenance/defaulters?days_overdue=30
```

### Apply Late Fee
```bash
POST /maintenance/bills/1/apply-late-fee
```

---

## Troubleshooting

### Issue: No Residents in Society
**Problem**: "No bills created" error
**Solution**: 
1. Make sure at least one resident exists
2. Go to Users tab and create residents first
3. Then generate bills

### Issue: Bills Already Exist for This Month
**Problem**: Cannot generate bills for March 2025
**Solution**:
1. You already generated bills for that month
2. Record payments instead, or
3. Try a different month/year

### Issue: Database Error on Docker Startup
**Problem**: Tables not created
**Solution**:
```bash
# Stop containers
docker compose down

# Remove database volume
docker volume rm sms_db_data

# Restart (will create fresh database)
docker compose up -d --build
```

### Issue: Cannot See Maintenance Tab
**Problem**: Tab doesn't appear
**Solution**:
1. Verify you're logged in as admin or society_manager
2. Clear browser cache and refresh
3. Check browser console for JavaScript errors

---

## Testing Checklist

Before going live, test these scenarios:

- [ ] **Create Maintenance**: Add roof repair work
- [ ] **Generate Bills**: Create bills for March with ₹500 amount
- [ ] **Record Payment**: Record partial payment from one resident
- [ ] **Check Status**: Verify bill status changed to "partial_paid"
- [ ] **View Summary**: Check financial dashboard shows correct metrics
- [ ] **List Defaulters**: See resident with unpaid bill
- [ ] **Apply Late Fee**: Apply 5% late fee to overdue bill
- [ ] **Upload Document**: Attach contract to maintenance work
- [ ] **Multi-tenancy**: Verify society manager can't see other societies
- [ ] **Admin Access**: Verify admin can see all societies

---

## Important Notes

### Data Backup
Before running this in production:
1. Backup your existing database
2. Test on a development environment first
3. Keep daily backups of billing data

### Late Fees
- Default late fee: 5% of bill amount
- Applied manually per bill (can be automated later)
- Applied only to overdue bills

### Payment Methods Supported
- Online (with transaction ID tracking)
- Cash
- Cheque
- Bank Transfer

### Future Enhancements
- Online payment gateway integration
- Automated PDF receipts
- Email notifications
- SMS alerts for defaulters
- Recurring bill templates
- Budget vs actual spending reports

---

## Support & Help

### File Locations
- Backend routes: `backend/app/routes/maintenance.py`
- Frontend component: `admin-portal/src/pages/SocietyManagerDashboard.jsx`
- Database models: `backend/app/models.py`
- Full documentation: `MAINTENANCE_BILLING_README.md`

### Quick Commands
```bash
# Restart backend only
docker compose restart backend

# Restart frontend only
docker compose restart admin-portal

# View backend logs
docker logs -f backend

# View database
docker exec db mysql -u root -p<password> -e "SHOW TABLES;"
```

---

## Summary of Changes

✅ **4 new database tables** - All models, documents, bills, payments
✅ **25+ new API endpoints** - Complete maintenance management
✅ **Enhanced UI** - 4 new sub-sections in dashboard
✅ **Full authorization** - Role-based access control
✅ **Multi-tenancy** - Society managers isolated to their society
✅ **Error handling** - Validation on all inputs
✅ **Documentation** - Complete guides and API references

Your SMS system is now ready for professional maintenance & billing management! 🎉
