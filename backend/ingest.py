"""Run with python -m backend.ingest from the repository root."""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from tempfile import NamedTemporaryFile

from sqlalchemy import func, select

from . import clean, db
from .profile import read, summarize

KEYS = {
    db.bdms: {"BDM Code": "BDM[0-9]{3}"},
    db.outlets: {"Outlet Code": "OA[0-9]{4}"},
    db.billing: {"Outlet Code": "OA[0-9]{4}", "Month": "[0-9]{4}-(0[1-9]|1[0-2])"},
    db.visits: {"Visit ID": "V[0-9]{5}", "BDM Code": "BDM[0-9]{3}",
                "Outlet Code": "OA[0-9]{4}"},
}


def errors(table, row, masters):
    for field, pattern in KEYS[table].items():
        if not re.fullmatch(pattern, row[field]):
            yield "invalid " + field
    if table in (db.billing, db.visits) and row["Outlet Code"] not in masters[db.outlets]:
        yield "unknown outlet"
    if table is db.visits and row["BDM Code"] not in masters[db.bdms]:
        yield "unknown BDM"
    if table is db.billing:
        if row["Month"].startswith("0000"):
            yield "invalid year"
        for key in ["Units", "Value"]:
            if clean.number(row[key]) is None:
                yield "invalid " + key


def convert(table, row, flags, masters, territories):
    def field(key, parse=str):
        value = parse(row[key]) if row[key] else None
        if value is None:
            flags.append(("invalid " if row[key] else "missing ") + key)
        return value

    if table is db.bdms:
        return dict(code=row["BDM Code"], name=field("Name"),
                    territory=field("Territory", clean.town), phone=field("Phone", clean.phone),
                    joined=field("Joined", clean.parse_date), flags=flags)
    code = row["Outlet Code"]
    if table is db.outlets:
        town = field("Town", clean.town)
        candidates = territories.get(town, [])
        if len(candidates) != 1:
            flags.append("ambiguous territory" if candidates else "unmapped territory")
        kind, days = clean.credit(row["Credit Days"])
        if not kind:
            flags.append("invalid credit" if row["Credit Days"] else "missing credit")
        lat, lon = clean.coordinates(row["Latitude"], row["Longitude"])
        if lat is None:
            flags.append("invalid GPS" if row["Latitude"] or row["Longitude"] else "missing GPS")
        return dict(code=code, name=field("Outlet Name"),
                    category=field("Type", lambda x: clean.category(x, clean.TYPES)),
                    town=town, owner=field("Owner Name"), phone=field("Phone", clean.phone),
                    onboarded=field("Onboarded", clean.parse_date), credit_kind=kind,
                    credit_days=days, latitude=lat, longitude=lon,
                    master_status=field("Status", lambda x: clean.category(x, clean.STATUSES)),
                    raw_status=row["Status"] or None,
                    inferred_bdm=candidates[0] if len(candidates) == 1 else None, flags=flags)
    outlet = masters[db.outlets][code]
    if table is db.billing:
        units, value = int(row["Units"]), int(row["Value"])
        if not units or not value:
            flags.append("zero units or value")
        if outlet["onboarded"] and row["Month"] < outlet["onboarded"].isoformat()[:7]:
            flags.append("before onboarding month")
        return dict(outlet=code, month=row["Month"], units=units, value=value)
    bdm = row["BDM Code"]
    if outlet["inferred_bdm"] and outlet["inferred_bdm"] != bdm:
        flags.append("different inferred BDM")
    manager = masters[db.bdms][bdm]
    for key, obj in [("BDM Name", manager), ("Outlet Name", outlet)]:
        name = field(key)
        if name and name != obj["name"]:
            flags.append("inconsistent " + key)
    day = field("Visit Date", clean.parse_date)
    if day and outlet["onboarded"] and day < outlet["onboarded"]:
        flags.append("before onboarding")
    if day and manager["joined"] and day < manager["joined"]:
        flags.append("before joining")
    return dict(id=row["Visit ID"], bdm=bdm, outlet=code, visit_date=day,
                check_in=field("Check In", clean.check_in),
                duration=field("Duration (mins)", clean.number),
                purpose=field("Purpose", clean.purpose), remarks=field("Remarks"),
                classification="legacy_unverified", flags=flags)


def prepare(raw):
    tables, profiles, masters = {}, {}, {}
    territories, locations = defaultdict(list), defaultdict(list)
    for table, keys in KEYS.items():
        frame, info = read(raw, table.name)
        profiles[table.name] = info
        cleaned = frame.apply(lambda col: col.str.strip())
        pk = list(keys)[:len(table.primary_key)]
        duplicate = cleaned.duplicated(pk, keep=False)
        info.update(duplicate_key_rows=int(duplicate.sum()), rejected=[], flagged=[])
        accepted = tables[table] = []
        for index, row in enumerate(cleaned.to_dict("records")):
            key = [row[k] for k in pk]
            reasons = list(errors(table, row, masters))
            if duplicate[index]:
                reasons.append("duplicate key")
            if reasons:
                info["rejected"].append(dict(record=index+1, key=key, reasons=reasons))
                continue
            flags = []
            if table is db.visits and row["Remarks"]:
                row["Remarks"] = frame.at[index, "Remarks"]
            item = convert(table, row, flags, masters, territories)
            if table is db.outlets and item["latitude"] is not None:
                locations[item["latitude"], item["longitude"]].append(item)
            if table is db.bdms and item["territory"]:
                territories[item["territory"]].append(item["code"])
            accepted.append(item)
            info["flagged"].append(dict(record=index+1, key=key, reasons=flags))
        if table in (db.bdms, db.outlets):
            masters[table] = {r["code"]: r for r in accepted}
        if table is db.outlets:
            info["shared_groups"] = []
            for group in locations.values():
                if len(group) > 1:
                    info["shared_groups"].append([r["code"] for r in group])
                    for r in group:
                        r["flags"].append("shared GPS")
        info["flagged"] = [r for r in info["flagged"] if r["reasons"]]
        info["flag_counts"] = Counter(f for r in info["flagged"] for f in r["reasons"])
        info.update(accepted=len(accepted), rejected_count=len(info["rejected"]),
                    flagged_count=len(info["flagged"]))
        if len(accepted) + len(info["rejected"]) != len(frame):
            raise ValueError("unaccounted records")
    summary = summarize(tables[db.outlets], tables[db.billing], tables[db.visits])
    return tables, dict(tables=profiles, summary=summary)


def persist(conn, table, rows, info):
    pk = [c.name for c in table.primary_key]

    def key(row):
        return tuple(row[k] for k in pk)

    existing = {key(r): dict(r) for r in conn.execute(select(table)).mappings()}
    new = []
    for row in rows:
        if key(row) not in existing:
            new.append(row)
        elif existing[key(row)] != row:
            raise ValueError(f"Source conflicts with stored {table.name} {key(row)}")
    if new:
        conn.execute(table.insert(), new)
    count = conn.scalar(select(func.count()).select_from(table))
    if count != len(existing) + len(new):
        raise ValueError(f"Count mismatch for {table.name}")
    info.update(inserted=len(new), unchanged=len(rows)-len(new), stored=count)


def ingest(engine, raw=db.RAW, report=db.REPORT):
    tables, result = prepare(raw)
    report = Path(report)
    report.parent.mkdir(parents=True, exist_ok=True)
    with engine.begin() as conn:
        conn.exec_driver_sql("BEGIN IMMEDIATE")
        db.metadata.create_all(conn)
        for table, rows in tables.items():
            persist(conn, table, rows, result["tables"][table.name])
        if conn.exec_driver_sql("PRAGMA foreign_key_check").first():
            raise ValueError("Foreign key check failed")
        with NamedTemporaryFile(mode="w", dir=report.parent, delete=False, encoding="utf8") as out:
            temp = Path(out.name)
            json.dump(result, out, indent=2, ensure_ascii=False)
    temp.replace(report)
    return result


if __name__ == "__main__":
    result = ingest(db.database())
    for name, info in result["tables"].items():
        print(name, {k: v for k, v in info.items() if isinstance(v, int)}, info["flag_counts"])
    print(json.dumps(result["summary"], indent=2))
    print(db.REPORT)
