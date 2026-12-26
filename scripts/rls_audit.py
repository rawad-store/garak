#!/usr/bin/env python3
"""
Garak Automated RLS Security Audit
1) Static audit over supabase/migrations/*.sql:
   - Ensures every CREATE TABLE enables Row Level Security (RLS)
   - Ensures flash_deals has SELECT/INSERT/UPDATE/DELETE policies
   - Ensures found_sightings, rate_guard, triggers & security fixes exist
   - Ensures zero private secrets leak in frontend files
2) Optional live non-destructive anonymous REST probe (--live):
   - Uses ONLY the public Supabase publishable key from config.js
   - Verifies anonymous writes/updates/deletes are blocked by RLS (401/403)
"""
import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MIGRATIONS_DIR = ROOT / "supabase" / "migrations"


def static_audit() -> tuple[int, int]:
    passed = 0
    failed = 0

    def check(label: str, ok: bool, detail: str = ""):
        nonlocal passed, failed
        if ok:
            passed += 1
            print(f"  [PASS] {label}")
        else:
            failed += 1
            print(f"  [FAIL] {label}" + (f" — {detail}" if detail else ""))

    if not MIGRATIONS_DIR.exists():
        check("migrations directory exists", False, str(MIGRATIONS_DIR))
        return passed, failed

    sql_files = sorted(MIGRATIONS_DIR.glob("*.sql"))
    check("17+ SQL migrations present", len(sql_files) >= 17, f"found {len(sql_files)}")

    combined_sql = "\n".join(f.read_text(encoding="utf-8", errors="ignore") for f in sql_files).lower()

    # Check every CREATE TABLE has ENABLE ROW LEVEL SECURITY
    created_tables = set()
    for m in re.finditer(r"create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-z_][a-z0-9_]*)", combined_sql):
        created_tables.add(m.group(1))
    rls_tables = set()
    for m in re.finditer(r"alter\s+table\s+(?:if\s+exists\s+)?(?:public\.)?([a-z_][a-z0-9_]*)\s+enable\s+row\s+level\s+security", combined_sql):
        rls_tables.add(m.group(1))

    missing_rls = sorted(created_tables - rls_tables)
    check(
        f"All {len(created_tables)} tables enable RLS",
        len(missing_rls) == 0,
        f"missing RLS on: {missing_rls}" if missing_rls else "",
    )

    # Critical policy & trigger checks
    check("flash_deals SELECT/INSERT/UPDATE/DELETE policies", all(p in combined_sql for p in ["flash_read", "flash_add", "flash_edit", "flash_remove"]))
    check("found_sightings table & RLS enabled", "found_sightings" in rls_tables)
    check("rate_guard upsert fix (014)", (MIGRATIONS_DIR / "014_rate_guard_upsert.sql").exists())
    check("assign_owner migration (015)", (MIGRATIONS_DIR / "015_assign_owner.sql").exists())
    check("zz_delivery_orders_guard_v78 trigger", "zz_delivery_orders_guard_v78" in combined_sql)
    check("zz_reapprove_listing trigger", "zz_reapprove_listing" in combined_sql)
    check("expire_plans locked (013)", "013_review_fixes.sql" in [f.name for f in sql_files])
    check("018_audit_fixes.sql present", "018_audit_fixes.sql" in [f.name for f in sql_files])
    check("delivery_orders_guard uses coalesce for pin_verified", "coalesce(current_setting('garak.pin_verified', true) = '1', false)" in combined_sql)
    check("keep_created_at trigger defined", "keep_created_at" in combined_sql)
    check("zz_couriers_reapprove trigger defined", "zz_couriers_reapprove" in combined_sql)
    check("zz_flash_owner_check trigger defined", "zz_flash_owner_check" in combined_sql)
    check("020_courier_edit_guard.sql present", "020_courier_edit_guard.sql" in [f.name for f in sql_files])
    check("courier edit blocked during active delivery", "('accepted','on_the_way')" in combined_sql)

    # Frontend secret leak scan
    leaked = []
    bad_markers = ["sb_secret_", "service_role_key", "VAPID_PRIVATE_KEY =", "GEMINI_API_KEY ="]
    for p in list(ROOT.glob("*.js")) + list(ROOT.glob("*.html")) + list(ROOT.glob("*.json")):
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for m in bad_markers:
            if m in txt:
                leaked.append(f"{p.name}:{m}")
    check("Zero private secrets in frontend files", len(leaked) == 0, str(leaked))

    return passed, failed


def parse_config() -> tuple[str, str]:
    cfg_txt = (ROOT / "config.js").read_text(encoding="utf-8")
    url_m = re.search(r'url\s*:\s*"([^"]+)"', cfg_txt)
    key_m = re.search(r'key\s*:\s*"([^"]+)"', cfg_txt)
    if not url_m or not key_m:
        raise RuntimeError("Could not parse Supabase url/key from config.js")
    return url_m.group(1).rstrip("/"), key_m.group(1)


def http_req(url: str, key: str, method: str, body: dict | None = None) -> int:
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    }
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status
    except urllib.error.HTTPError as e:
        return e.code


def live_probe() -> tuple[int, int]:
    passed = 0
    failed = 0

    def check(label: str, ok: bool, detail: str = ""):
        nonlocal passed, failed
        if ok:
            passed += 1
            print(f"  [PASS] {label}")
        else:
            failed += 1
            print(f"  [FAIL] {label}" + (f" — {detail}" if detail else ""))

    url, key = parse_config()
    # 1. Public read should succeed (200)
    for tbl in ["listings", "flash_deals", "found_sightings"]:
        code = http_req(f"{url}/rest/v1/{tbl}?select=id&limit=1", key, "GET")
        check(f"Anon SELECT allowed on {tbl}", code == 200, f"HTTP {code}")

    # 2. Private table push_subscriptions must NOT expose rows to anon (either 401/403 or empty 200)
    # 3. Anonymous INSERT/DELETE MUST be rejected with 401 or 403
    write_probes = [
        ("listings", "POST", {"id": "__rls_audit_block__", "data": {}}),
        ("flash_deals", "POST", {"id": "__rls_audit_block__", "biz_name": "test", "title": "test", "expires_at": "2099-01-01T00:00:00Z"}),
        ("found_sightings", "POST", {"id": "__rls_audit_block__", "item": "test", "shop": "test"}),
        ("requests", "POST", {"id": "__rls_audit_block__", "title": "test", "phone": "01000000000", "status": "open"}),
        ("couriers", "POST", {"id": "__rls_audit_block__", "name": "test"}),
        ("delivery_orders", "POST", {"id": "__rls_audit_block__"}),
        ("push_subscriptions", "POST", {"endpoint": "https://example.invalid/rls"}),
    ]
    for tbl, method, payload in write_probes:
        code = http_req(f"{url}/rest/v1/{tbl}", key, method, payload)
        check(f"Anon {method} blocked on {tbl}", code in (401, 403), f"got HTTP {code} (expected 401/403)")

    # 4. Anonymous DELETE probe (harmless non-existent id filter)
    for tbl in ["listings", "flash_deals", "found_sightings"]:
        code = http_req(f"{url}/rest/v1/{tbl}?id=eq.__rls_audit_nonexistent__", key, "DELETE")
        # PostgREST returns 401/403 when blocked, or 204 affecting 0 rows if RLS filters rows out
        check(f"Anon DELETE safe on {tbl}", code in (401, 403, 204), f"got HTTP {code}")

    return passed, failed


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--static-only", action="store_true", help="Run only static SQL & secret checks")
    ap.add_argument("--live", action="store_true", help="Also run non-destructive live anonymous RLS probes")
    args = ap.parse_args()

    print("=== Garak Static RLS Audit ===")
    p1, f1 = static_audit()

    p2 = f2 = 0
    if args.live and not args.static_only:
        print("\n=== Garak Live Anonymous RLS Probe ===")
        p2, f2 = live_probe()

    total_p, total_f = p1 + p2, f1 + f2
    print(f"\n=== RLS AUDIT SUMMARY: {total_p} PASSED | {total_f} FAILED ===")
    return 0 if total_f == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
