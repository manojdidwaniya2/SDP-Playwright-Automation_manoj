"""Extract every API call from Playwright traces and link it to the UI action that triggered it.

    python scripts/extract-api-calls.py <traces dir> <out dir>

Reads each test's trace.zip (run tests with --trace=on), keeps XHR/fetch calls to API endpoints,
and writes:
    api-calls.json      every call: test, triggering action, method, url, status, request/response body
    api-inventory.csv   one row per unique endpoint (ids in the path collapsed to {id})
    api-calls.html      readable report: endpoint inventory + per-test action -> API timeline

Secrets are redacted: password/token/secret/authorization-like keys in bodies and the whole body
of auth endpoints. Bodies are truncated so the report stays readable.
"""
from __future__ import annotations

import csv
import html
import json
import re
import subprocess
import sys
import zipfile
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit

USER_ACTIONS = {"goto", "click", "dblclick", "fill", "type", "press", "check", "uncheck", "selectOption",
                "setInputFiles", "hover", "tap", "reload", "goBack"}
SECRET_KEY = re.compile(r"pass(word)?|token|secret|authorization|otp|pin\b|api[_-]?key|cookie", re.I)
MAX_BODY = 1500


def is_api(url: str, rtype: str) -> bool:
    if rtype not in ("xhr", "fetch"):
        return False
    u = urlsplit(url)
    return "/api/" in u.path or u.netloc.startswith("api.")


def norm_path(path: str) -> str:
    parts = []
    for p in path.split("/"):
        if re.fullmatch(r"\d+|[0-9a-f]{8}-[0-9a-f-]{27,}|[0-9a-f]{24,}|\d+-\d+", p, re.I):
            parts.append("{id}")
        else:
            parts.append(p)
    return "/".join(parts)


def redact(obj):
    if isinstance(obj, dict):
        return {k: ("***" if SECRET_KEY.search(k) else redact(v)) for k, v in obj.items()}
    if isinstance(obj, list):
        return [redact(v) for v in obj]
    return obj


def body_text(zf: zipfile.ZipFile, part: dict | None, url: str) -> str:
    if not part:
        return ""
    raw = part.get("text") or ""
    sha = part.get("_sha1")
    if not raw and sha:
        try:
            raw = zf.read(f"resources/{sha}").decode("utf-8", "replace")
        except KeyError:
            raw = ""
    if not raw:
        return ""
    if re.search(r"/auth/|login|token", url, re.I):
        return "(redacted: auth endpoint)"
    try:
        raw = json.dumps(redact(json.loads(raw)), ensure_ascii=False)
    except Exception:
        raw = re.sub(r'(?i)("?(password|token|secret)"?\s*[:=]\s*)("[^"]*"|[^&\s,]+)', r"\1***", raw)
    return raw if len(raw) <= MAX_BODY else raw[:MAX_BODY] + f" ... ({len(raw)} chars)"


def describe(ev: dict) -> str:
    m, p = ev.get("method"), ev.get("params", {})
    sel = p.get("selector", "")
    sel = re.sub(r"internal:(role|text|label|testid|attr)=", "", sel)
    sel = sel.replace("\\", "")[:110]
    if m == "goto":
        return f"Open {p.get('url', '')}"
    if m in ("fill", "type"):
        val = "***" if SECRET_KEY.search(sel) else str(p.get("value", p.get("text", "")))[:40]
        return f"Enter '{val}' in {sel}"
    if m == "selectOption":
        return f"Select option in {sel}"
    if m == "press":
        return f"Press {p.get('key', '')} in {sel}"
    return f"{m[0].upper() + m[1:]} {sel}".strip()


def parse_trace(zpath: Path) -> list[dict]:
    zf = zipfile.ZipFile(zpath)
    names = zf.namelist()
    actions = []
    for n in names:
        if re.fullmatch(r"\d+-trace\.trace", n):
            for ln in zf.read(n).decode("utf-8", "replace").splitlines():
                if not ln.strip():
                    continue
                ev = json.loads(ln)
                if ev.get("type") == "before" and ev.get("method") in USER_ACTIONS:
                    actions.append((ev["startTime"], describe(ev)))
    actions.sort()
    calls = []
    for n in names:
        if not re.fullmatch(r"\d+-trace\.network", n):
            continue
        for ln in zf.read(n).decode("utf-8", "replace").splitlines():
            if not ln.strip():
                continue
            s = json.loads(ln).get("snapshot", {})
            req, resp = s.get("request", {}), s.get("response", {})
            url = req.get("url", "")
            if not is_api(url, s.get("_resourceType", "")):
                continue
            t = s.get("_monotonicTime", 0)
            trig = next((a for ts, a in reversed(actions) if ts <= t), "(page load)")
            u = urlsplit(url)
            calls.append({
                "time": t,
                "action": trig,
                "method": req.get("method"),
                "host": u.netloc,
                "path": u.path,
                "endpoint": f"{req.get('method')} {u.netloc}{norm_path(u.path)}",
                "query": u.query[:200],
                "status": "cancelled" if resp.get("status", -1) in (-1, 0, None) else resp.get("status"),
                "ms": round(s.get("time", 0)),
                "request_body": body_text(zf, req.get("postData"), url),
                "response_body": body_text(zf, resp.get("content"), url),
            })
    calls.sort(key=lambda c: c["time"])
    return calls


def slug(s: str) -> str:
    return re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-")


def list_titles() -> list[dict]:
    """Test titles from Playwright itself, used to give each trace folder a readable name."""
    res = subprocess.run(["npx.cmd" if sys.platform == "win32" else "npx", "playwright", "test", "tests/sdp", "--list",
                          "--project=chromium", "--reporter=json"], capture_output=True, text=True, encoding="utf-8")
    data = json.loads(res.stdout[res.stdout.index("{"):])
    rows = []

    def walk(s, trail, stem):
        here = trail + ([s["title"]] if s.get("title") and not s["title"].endswith(".spec.ts") else [])
        for x in s.get("suites", []):
            walk(x, here, stem)
        for sp in s.get("specs", []):
            rows.append({"module": stem, "title": sp["title"], "file": sp["file"],
                         "path": " ".join([stem.replace("/", "-")] + here + [sp["title"]])})

    for s in data["suites"]:
        walk(s, [], s["file"].removesuffix(".spec.ts"))
    return rows


def main(traces: Path, out: Path, titles_file: Path | None) -> None:
    out.mkdir(parents=True, exist_ok=True)
    if titles_file and titles_file.exists():
        titles = json.loads(titles_file.read_text("utf-8"))
    else:
        try:
            titles = list_titles()
        except Exception:  # noqa: BLE001 - names fall back to the trace folder names
            titles = []
    all_calls = []
    tests = []
    for z in sorted(traces.rglob("trace.zip")):
        folder = z.parent.name
        core = re.sub(r"-(chromium|firefox|webkit)(-retry\d+)?$", "", folder)
        parts = re.split(r"-[0-9a-f]{5}-", core, maxsplit=1)
        head, tail = (parts[0], parts[1]) if len(parts) == 2 else (core, core)
        name = folder
        for t in titles:  # Playwright folder = <start of title path>-<hash>-<end of title path>
            an = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())
            full = an(t["path"])
            if full.endswith(an(tail)) and full.startswith(an(head)):
                name = f"{t['module']} | {t['title']}"
                break
        calls = parse_trace(z)
        for c in calls:
            c["test"] = name
        tests.append((name, calls))
        all_calls += calls

    (out / "api-calls.json").write_text(json.dumps(all_calls, indent=1, ensure_ascii=False), "utf-8")

    inv: dict[str, dict] = {}
    for c in all_calls:
        e = inv.setdefault(c["endpoint"], {"endpoint": c["endpoint"], "method": c["method"], "count": 0,
                                            "statuses": set(), "actions": set(), "tests": set(),
                                            "sample_request": "", "sample_response": ""})
        e["count"] += 1
        e["statuses"].add(str(c["status"]))
        e["actions"].add(c["action"])
        e["tests"].add(c["test"])
        if c["request_body"] and not e["sample_request"]:
            e["sample_request"] = c["request_body"]
        if c["response_body"] and not e["sample_response"]:
            e["sample_response"] = c["response_body"][:400]
    rows = sorted(inv.values(), key=lambda e: (e["method"] == "GET", e["endpoint"]))
    with (out / "api-inventory.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Method", "Endpoint", "Writes data?", "Calls", "Statuses", "Triggered by (actions)",
                    "Tests", "Sample request body", "Sample response"])
        for e in rows:
            w.writerow([e["method"], e["endpoint"], "yes" if e["method"] != "GET" else "no", e["count"],
                        " ".join(sorted(e["statuses"])), " || ".join(sorted(e["actions"]))[:2000],
                        len(e["tests"]), e["sample_request"], e["sample_response"]])

    esc = html.escape
    def badge(st):
        st = str(st)
        col = ("#1a7f37" if st.startswith("2") else "#b35900" if st.startswith("3")
               else "#8a94a3" if st == "cancelled" else "#c62828")
        return f'<span class="b" style="background:{col}">{esc(st)}</span>'
    inv_rows = "".join(
        f"<tr><td><b>{esc(e['method'])}</b></td><td class=m>{esc(e['endpoint'])}</td>"
        f"<td>{'✏️ yes' if e['method'] != 'GET' else 'no'}</td><td>{e['count']}</td>"
        f"<td>{' '.join(badge(s) for s in sorted(e['statuses']))}</td>"
        f"<td class=s>{'<br>'.join(esc(a) for a in sorted(e['actions'])[:6])}"
        f"{'<br>…' if len(e['actions']) > 6 else ''}</td>"
        f"<td class=m>{esc(e['sample_request'][:500])}</td></tr>"
        for e in rows)
    sections = []
    for name, calls in tests:
        if not calls:
            continue
        trs, last = [], None
        for c in calls:
            act = "" if c["action"] == last else esc(c["action"])
            last = c["action"]
            trs.append(f"<tr><td class=s>{act}</td><td><b>{esc(c['method'])}</b></td>"
                       f"<td class=m>{esc(c['host'] + c['path'])}{('?' + esc(c['query'])) if c['query'] else ''}</td>"
                       f"<td>{badge(c['status'])}</td><td>{c['ms']}</td>"
                       f"<td class=m>{esc(c['request_body'][:400])}</td></tr>")
        sections.append(f"<details><summary>{esc(name)} <small>({len(calls)} calls)</small></summary>"
                        f"<table><tr><th>UI action</th><th>Method</th><th>URL</th><th>Status</th><th>ms</th>"
                        f"<th>Request body</th></tr>{''.join(trs)}</table></details>")
    writes = sum(1 for e in rows if e["method"] != "GET")
    bad = sum(1 for c in all_calls if not str(c["status"]).startswith(("2", "3", "cancelled")))
    page = f"""<!doctype html><meta charset=utf-8><title>API calls captured</title>
<style>body{{font:14px Segoe UI,Arial;margin:24px;color:#1d2733}} h1{{color:#1f4e8c}}
table{{border-collapse:collapse;width:100%;margin:8px 0 18px}} th,td{{border:1px solid #dde3ea;padding:5px 7px;vertical-align:top;text-align:left}}
th{{background:#eef3f9}} .m{{font-family:Consolas,monospace;font-size:12px;word-break:break-all}} .s{{font-size:12px}}
.b{{color:#fff;border-radius:4px;padding:1px 6px;font-size:12px;margin-right:2px}} details{{margin:6px 0;border:1px solid #dde3ea;border-radius:8px;padding:6px 10px}}
summary{{cursor:pointer;font-weight:600}} .k{{display:inline-block;background:#f6f8fb;border:1px solid #e3e8ef;border-radius:8px;padding:8px 14px;margin-right:8px}}</style>
<h1>API calls captured from the UI tests</h1>
<p><span class=k><b>{len(tests)}</b> tests</span><span class=k><b>{len(all_calls)}</b> API calls</span>
<span class=k><b>{len(rows)}</b> unique endpoints</span><span class=k><b>{writes}</b> write endpoints (POST/PUT/PATCH/DELETE)</span>
<span class=k><b>{bad}</b> calls with error status (4xx/5xx)</span></p>
<p style="color:#5b6676">"cancelled" = the test finished and closed the page before the call answered (not a server error).</p>
<h2>Endpoint inventory</h2><table><tr><th>Method</th><th>Endpoint</th><th>Writes data?</th><th>Calls</th><th>Status</th>
<th>Triggered by (UI action)</th><th>Sample request body</th></tr>{inv_rows}</table>
<h2>Per test: UI action → API calls</h2>{''.join(sections)}"""
    (out / "api-calls.html").write_text(page, "utf-8")
    print(f"{len(tests)} tests, {len(all_calls)} calls, {len(rows)} endpoints ({writes} write), {bad} error calls -> {out}")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]) if len(sys.argv) > 3 else None)
