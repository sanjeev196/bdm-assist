import re
from datetime import date, time
from math import isfinite

TOWNS = {x.lower(): x for x in (
    "Chennai Madurai Karur Tirupur Vellore Thanjavur Dindigul Coimbatore "
    "Trichy Tirunelveli Erode Salem"
).split()}
TOWNS.update(madras="Chennai", mdu="Madurai", tiruppur="Tirupur",
             tanjore="Thanjavur", cbe="Coimbatore", tiruchirappalli="Trichy",
             nellai="Tirunelveli")
TYPES = ["Premium Reseller", "General Trade", "Mobile Specialist", "Multi-Yard"]
STATUSES = ["Active", "Dormant", "Inactive", "Hold"]
PURPOSES = ["Collection", "Routine visit", "Complaint", "Follow up",
            "New onboarding", "Stock check", "Order"]


def category(value, choices):
    return next((x for x in choices if x.lower() == value.strip().lower()), None)


def town(value):
    return TOWNS.get(value.strip().lower())


def purpose(value):
    aliases = {"routine": "Routine visit", "followup": "Follow up"}
    return aliases.get(value.lower()) or category(value, PURPOSES)


def parse_date(value):
    try:
        if re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
            return date.fromisoformat(value)
        if re.fullmatch(r"[0-9]{2}/[0-9]{2}/[0-9]{4}", value):
            d, m, y = value.split("/")
            return date(int(y), int(m), int(d))
        if re.fullmatch(r"[0-9]{2}-[A-Za-z]{3}-[0-9]{2}", value):
            d, m, y = value.split("-")
            months = "jan feb mar apr may jun jul aug sep oct nov dec".split()
            return date(2000 + int(y), months.index(m.lower()) + 1, int(d))
    except ValueError:
        return None


def check_in(value):
    if re.fullmatch(r"([01][0-9]|2[0-3]):[0-5][0-9]", value):
        return time.fromisoformat(value)


def phone(value):
    digits = re.sub(r"[ -]", "", value.strip())
    match = re.fullmatch(r"(?:\+?91)?([6-9][0-9]{9})", digits)
    return match[1] if match else None


def number(value):
    if re.fullmatch("[0-9]{1,19}", value) and int(value) < 2**63:
        return int(value)


def credit(value):
    if value.upper() == "COD":
        return "COD", None
    days = number(value.lower().removesuffix(" days"))
    return ("days", days) if days is not None else (None, None)


def coordinates(lat, lon):
    try:
        x, y = float(lat), float(lon)
        if isfinite(x) and isfinite(y) and abs(x) <= 90 and abs(y) <= 180:
            return x, y
    except ValueError:
        pass
    return None, None
