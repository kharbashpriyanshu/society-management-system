import os
import smtplib
import json
import base64
from urllib import request, error
from email.message import EmailMessage
from pathlib import Path


def smtp_is_configured() -> bool:
    provider = os.getenv("EMAIL_PROVIDER", "smtp").lower()
    if provider in ["brevo", "brevo_api"]:
        return bool(os.getenv("BREVO_API_KEY") and os.getenv("BREVO_FROM_EMAIL"))
    return bool(os.getenv("SMTP_HOST") and os.getenv("SMTP_FROM_EMAIL"))


def _send_via_brevo(
    to_email: str,
    subject: str,
    body: str,
    attachment_path: str | None = None,
) -> tuple[bool, str]:
    api_key = os.getenv("BREVO_API_KEY", "")
    from_email = os.getenv("BREVO_FROM_EMAIL", "")
    from_name = os.getenv("BREVO_FROM_NAME", "Society Management System")

    if not api_key or not from_email:
        return False, "Brevo is not configured"

    payload = {
        "sender": {
            "name": from_name,
            "email": from_email,
        },
        "to": [{"email": to_email}],
        "subject": subject,
        "textContent": body,
    }

    if attachment_path:
        file_path = Path(attachment_path)
        if file_path.exists():
            with open(file_path, "rb") as file_obj:
                encoded_content = base64.b64encode(file_obj.read()).decode("utf-8")
            payload["attachment"] = [
                {
                    "name": file_path.name,
                    "content": encoded_content,
                }
            ]

    req = request.Request(
        url="https://api.brevo.com/v3/smtp/email",
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={
            "accept": "application/json",
            "content-type": "application/json",
            "api-key": api_key,
        },
    )

    try:
        with request.urlopen(req, timeout=20) as response:
            if 200 <= response.status < 300:
                return True, "Email sent"
            return False, f"Brevo API returned status {response.status}"
    except error.HTTPError as exc:
        details = exc.read().decode("utf-8", errors="ignore")
        return False, f"Brevo HTTP error {exc.code}: {details}"
    except Exception as exc:
        return False, str(exc)


def send_email(
    to_email: str,
    subject: str,
    body: str,
    attachment_path: str | None = None,
) -> tuple[bool, str]:
    """
    Send an email with optional PDF attachment.
    Returns (success, message).
    """
    provider = os.getenv("EMAIL_PROVIDER", "smtp").lower()
    if provider in ["brevo", "brevo_api"]:
        return _send_via_brevo(
            to_email=to_email,
            subject=subject,
            body=body,
            attachment_path=attachment_path,
        )

    if not smtp_is_configured():
        return False, "Email provider is not configured"

    smtp_host = os.getenv("SMTP_HOST")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_username = os.getenv("SMTP_USERNAME", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    smtp_from = os.getenv("SMTP_FROM_EMAIL")
    use_tls = os.getenv("SMTP_USE_TLS", "true").lower() in ["1", "true", "yes"]
    use_ssl = os.getenv("SMTP_USE_SSL", "false").lower() in ["1", "true", "yes"]

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = smtp_from
    message["To"] = to_email
    message.set_content(body)

    if attachment_path:
        file_path = Path(attachment_path)
        if file_path.exists():
            with open(file_path, "rb") as file_obj:
                message.add_attachment(
                    file_obj.read(),
                    maintype="application",
                    subtype="pdf",
                    filename=file_path.name,
                )

    try:
        if use_ssl:
            with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=20) as server:
                if smtp_username and smtp_password:
                    server.login(smtp_username, smtp_password)
                server.send_message(message)
        else:
            with smtplib.SMTP(smtp_host, smtp_port, timeout=20) as server:
                if use_tls:
                    server.starttls()
                if smtp_username and smtp_password:
                    server.login(smtp_username, smtp_password)
                server.send_message(message)
        return True, "Email sent"
    except Exception as exc:
        return False, str(exc)
