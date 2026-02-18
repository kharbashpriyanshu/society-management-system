from datetime import datetime, timedelta


def _format_names(visitors, limit=4):
    names = [v.name for v in visitors if getattr(v, "name", None)]
    if not names:
        return "N/A"
    if len(names) <= limit:
        return ", ".join(names)
    return f"{', '.join(names[:limit])} +{len(names) - limit} more"


def _key_safe(value: str) -> str:
    return "".join(ch.lower() if ch.isalnum() else "_" for ch in value).strip("_")


def build_security_alerts(visitors, now=None):
    """
    Build security alerts from visitor records.

    Alert categories:
    - Frequent visitor detection
    - Blacklisted visitors
    - High-risk AI flagged visitors
    - Late-night entry alerts
    - Long-stay alerts
    """
    now = now or datetime.utcnow()
    alerts = []

    # 1) Frequent visitor detection.
    name_count = {}
    for visitor in visitors:
        visitor_name = (visitor.name or "").strip()
        if not visitor_name:
            continue
        name_count[visitor_name] = name_count.get(visitor_name, 0) + 1

    for visitor_name, count in sorted(name_count.items(), key=lambda item: item[1], reverse=True):
        if count >= 3:
            alerts.append(
                {
                    "alert_key": f"frequent_visitor:{_key_safe(visitor_name)}:{count}",
                    "type": "frequent_visitor",
                    "severity": "warning",
                    "title": f"Frequent Visitor: {visitor_name}",
                    "description": f"Visitor '{visitor_name}' has {count} records in the system.",
                    "timestamp": now.isoformat(),
                }
            )

    # 2) Blacklisted visitors.
    blacklisted = [visitor for visitor in visitors if getattr(visitor, "is_blacklisted", False)]
    if blacklisted:
        alerts.append(
            {
                "alert_key": f"blacklisted_visitors:{len(blacklisted)}",
                "type": "blacklisted_visitors",
                "severity": "high",
                "title": "Blacklisted Visitors Detected",
                "description": f"{len(blacklisted)} blacklisted visitor record(s): {_format_names(blacklisted)}.",
                "timestamp": now.isoformat(),
            }
        )

    # 3) High-risk AI flagged visitors.
    high_risk = [visitor for visitor in visitors if (visitor.risk_level or "").lower() == "high"]
    if high_risk:
        alerts.append(
            {
                "alert_key": f"high_risk_visitors:{len(high_risk)}",
                "type": "high_risk_visitors",
                "severity": "high",
                "title": "High-Risk Visitors Detected",
                "description": f"{len(high_risk)} visitor(s) are AI-flagged as high risk.",
                "timestamp": now.isoformat(),
            }
        )

    # 4) Late-night entry alerts (last 7 days).
    late_night_entries = []
    seven_days_ago = now - timedelta(days=7)
    for visitor in visitors:
        if not visitor.entry_time:
            continue
        if visitor.entry_time < seven_days_ago:
            continue
        hour = visitor.entry_time.hour
        if hour >= 22 or hour < 5:
            late_night_entries.append(visitor)

    if late_night_entries:
        alerts.append(
            {
                "alert_key": f"late_night_entries:{len(late_night_entries)}",
                "type": "late_night_entries",
                "severity": "warning",
                "title": "Late-Night Entries",
                "description": f"{len(late_night_entries)} late-night entry record(s) in the last 7 days.",
                "timestamp": now.isoformat(),
            }
        )

    # 5) Long-stay alerts (entered but not exited for 8+ hours).
    long_stays = []
    for visitor in visitors:
        if not visitor.entry_time or visitor.exit_time:
            continue
        if now - visitor.entry_time >= timedelta(hours=8):
            long_stays.append(visitor)

    if long_stays:
        alerts.append(
            {
                "alert_key": f"long_stay:{len(long_stays)}",
                "type": "long_stay",
                "severity": "high",
                "title": "Long-Stay Visitors",
                "description": f"{len(long_stays)} visitor(s) have stayed for more than 8 hours without exit.",
                "timestamp": now.isoformat(),
            }
        )

    severity_rank = {"high": 0, "warning": 1, "info": 2}
    alerts.sort(key=lambda alert: severity_rank.get(alert.get("severity"), 99))
    return alerts
