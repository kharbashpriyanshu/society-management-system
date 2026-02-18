# Gmail SMTP Configuration Guide

This guide will help you set up Gmail SMTP for OTP and email functionality in the SMS system.

## Prerequisites

- A Gmail account
- 2-Factor Authentication (2FA) enabled on your Gmail account
- Access to your Gmail account settings

## Step-by-Step Setup

### Step 1: Enable 2-Factor Authentication

1. Go to your [Google Account](https://myaccount.google.com/)
2. Click "Security" in the left sidebar
3. Scroll to "How you sign in to Google"
4. Make sure **2-Step Verification** is enabled
   - If not, click "2-Step Verification" and follow the prompts

### Step 2: Generate App Password

1. Go to [Google Account Security](https://myaccount.google.com/security)
2. Scroll down to **App passwords** (only visible if 2FA is enabled)
3. Select:
   - **App:** Mail
   - **Device:** Windows Computer (or your current device)
4. Google will generate a **16-character password**
5. Copy this password immediately (you won't see it again)

**Example Format:** `abcd efgh ijkl mnop` (without spaces when entering)

### Step 3: Update Configuration Files

#### Option A: Using Root `.env` File (Recommended for Development)

Edit `.env` in your project root:

```dotenv
# Email provider: smtp | brevo
EMAIL_PROVIDER=smtp

# SMTP (Gmail Configuration)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your-email@gmail.com
SMTP_PASSWORD=abcdefghijklmnop
SMTP_FROM_EMAIL=your-email@gmail.com
SMTP_USE_TLS=true
SMTP_USE_SSL=false
```

**Replace:**
- `your-email@gmail.com` → Your actual Gmail address
- `abcdefghijklmnop` → Your 16-character App Password (without spaces)

#### Option B: Using Docker Compose (Production)

Update environment variables in `docker-compose.yml` under the `backend` service:

```yaml
environment:
  EMAIL_PROVIDER: smtp
  SMTP_HOST: smtp.gmail.com
  SMTP_PORT: 587
  SMTP_USERNAME: your-email@gmail.com
  SMTP_PASSWORD: abcdefghijklmnop
  SMTP_FROM_EMAIL: your-email@gmail.com
  SMTP_USE_TLS: true
  SMTP_USE_SSL: false
```

### Step 4: Restart Services

```bash
# Stop current services
docker compose down

# Restart with new configuration
docker compose up -d --build

# Verify backend is running
docker compose ps
```

### Step 5: Test Email Configuration

Test the email configuration by triggering OTP or email-dependent features:

1. **Login and trigger OTP** → Check email inbox
2. **Generate maintenance bill receipt** → Check for PDF via email
3. **Check admin portal** for any error messages

## Common Issues & Solutions

### Issue 1: "Authentication failed"

**Cause:** Wrong app password or incorrect credentials

**Solution:**
- Verify 2FA is enabled
- Regenerate app password in Google Account settings
- Ensure password has **no spaces** when entering in config
- Check username is correct Gmail address

### Issue 2: "Connection timed out"

**Cause:** Port or TLS settings incorrect

**Solution:**
```
✓ SMTP_PORT=587 (correct)
✓ SMTP_USE_TLS=true (correct)
✗ Don't use port 465 with TLS=true (causes timeout)
```

### Issue 3: "TLS/SSL error"

**Cause:** Mixed SSL/TLS settings

**Solution:** Use these exact settings:
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USE_TLS=true
SMTP_USE_SSL=false
```

### Issue 4: Emails not sending in Docker

**Cause:** Environment variables not passed correctly

**Solution:**
1. Verify `.env` file exists in project root
2. Check `docker-compose.yml` reads from `.env` correctly
3. Rebuild: `docker compose up -d --build`

## Security Best Practices

✅ **DO:**
- Use App Passwords (not your main Gmail password)
- Rotate app passwords regularly
- Keep 2FA enabled
- Use `.env` files in `.gitignore`
- Regenerate app password if compromised

❌ **DON'T:**
- Use your main Gmail password
- Commit `.env` files to version control
- Share app passwords
- Enable "Less secure app access"

## Features Using Email

Once configured, these system features will work:

| Feature | Description |
|---------|-------------|
| **OTP Delivery** | One-Time Passwords sent via email |
| **Invoice Emails** | Maintenance bills sent to residents |
| **Receipt PDFs** | Payment receipts emailed after payment |
| **Alert Notifications** | System alerts and notifications |
| **User Invitations** | New resident/staff invitations |
| **Password Resets** | Password recovery emails |

## Alternative: Using MailHog for Development

If you want to test locally without Gmail:

```bash
# Update .env
EMAIL_PROVIDER=smtp
SMTP_HOST=mailhog
SMTP_PORT=1025
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=noreply@sms.local
SMTP_USE_TLS=false
SMTP_USE_SSL=false

# Start with MailHog profile
docker compose --profile dev-mailhog up -d

# View sent emails at: http://localhost:8025
```

## Troubleshooting Commands

```bash
# Check backend logs for email errors
docker compose logs -f backend

# Test Docker container environment
docker exec sms_backend env | grep SMTP

# Verify email service in Python
docker exec sms_backend python -c "from app.services.email_service import smtp_is_configured; print(smtp_is_configured())"

# Check if port 587 is accessible
telnet smtp.gmail.com 587
```

## Support

If you encounter issues:
1. Check Docker logs: `docker compose logs backend`
2. Verify 2FA is enabled in your Google Account
3. Regenerate app password if suspicious activity detected
4. Ensure no firewall blocking port 587 outbound

---

**Last Updated:** February 18, 2026
