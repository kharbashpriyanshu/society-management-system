# Gmail SMTP Quick Setup Checklist

## Quick Reference - 5 Minutes Setup

### ✅ Step 1: Enable 2FA (if not already done)
- [ ] Go to https://myaccount.google.com/
- [ ] Click "Security" 
- [ ] Enable 2-Step Verification

### ✅ Step 2: Get App Password
- [ ] Go to https://myaccount.google.com/security
- [ ] Find "App passwords" (scroll down)
- [ ] Select: Mail + Your Device
- [ ] Copy the 16-character password

### ✅ Step 3: Update .env File
Edit `d:\projectssss\SMS\.env`:

```dotenv
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your-actual-email@gmail.com
SMTP_PASSWORD=your16charpassword
SMTP_FROM_EMAIL=your-actual-email@gmail.com
SMTP_USE_TLS=true
SMTP_USE_SSL=false
```

**⚠️ Important:**
- Replace `your-actual-email@gmail.com` with YOUR Gmail address
- Replace `your16charpassword` with the 16-character password (NO SPACES)
- Keep TLS=true, SSL=false (EXACTLY as shown)

### ✅ Step 4: Restart Docker
```bash
cd d:\projectssss\SMS
docker compose down
docker compose up -d --build
```

### ✅ Step 5: Verify Setup
```bash
# Check logs for any errors
docker compose logs backend

# Containers should be healthy
docker compose ps
```

## Test Email Delivery

1. **Login to admin portal** → http://localhost:7267
2. **Trigger OTP email** → Try logging in with invalid password
3. **Check Gmail inbox** → Look for OTP email

**Expected Result:** You should receive an email within 10 seconds with OTP code.

---

## Configuration Values Reference

| Setting | Value | Notes |
|---------|-------|-------|
| EMAIL_PROVIDER | `smtp` | Switch from "brevo" to "smtp" |
| SMTP_HOST | `smtp.gmail.com` | Gmail SMTP server |
| SMTP_PORT | `587` | Gmail uses TLS on port 587 |
| SMTP_USE_TLS | `true` | Enable TLS encryption |
| SMTP_USE_SSL | `false` | Keep as false when using TLS |
| SMTP_USERNAME | Your Gmail email | The email you logged into Google Account with |
| SMTP_PASSWORD | 16-char app password | NOT your main Gmail password |

---

## Troubleshooting

### ❌ Email not sending?
1. Check 2FA is enabled: https://myaccount.google.com/security
2. Regenerate app password (might be invalid)
3. Restart Docker: `docker compose down && docker compose up -d --build`
4. Check logs: `docker compose logs backend`

### ❌ "Authentication failed" error?
- Most common: App password missing or incorrect
- Solution: Get fresh app password from Google Account settings
- Make sure NO SPACES in password field

### ❌ "Connection timed out"?
- Wrong port setting
- Use: SMTP_PORT=587 (NOT 465)
- Enable TLS: SMTP_USE_TLS=true

---

## File Locations

- **Configuration:** `/d/projectssss/SMS/.env`
- **Email Service Code:** `/d/projectssss/SMS/backend/app/services/email_service.py`
- **Docker Compose:** `/d/projectssss/SMS/docker-compose.yml`
- **Full Guide:** `/d/projectssss/SMS/GMAIL_SMTP_SETUP.md` (See this file for detailed troubleshooting)

---

## Features That Now Work with Email

✅ OTP delivery for login
✅ Password reset emails
✅ Maintenance bill invoices
✅ Payment receipts (PDF attached)
✅ Payment reminders
✅ Admin notifications

---

**Status:** Ready for email setup
**Target Time:** 5 minutes
**Difficulty:** Easy

Need help? See detailed guide at: GMAIL_SMTP_SETUP.md
