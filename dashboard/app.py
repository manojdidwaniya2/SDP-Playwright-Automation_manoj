"""SDP Test Runner - Streamlit dashboard for the Playwright regression suite.

    streamlit run dashboard/app.py          (or double-click start-dashboard.bat)

Pick what to run (smoke, sanity, tabs+API, Payments, specific modules, full regression),
watch it run live, and open the reports (formatted web report, PDF, per-case table).
Each run lives in reports/runs/<timestamp>-<mode>/ so past runs stay available.

Tests run as a separate process (dashboard/job.py), so a run keeps going if you refresh or
close this page. Only one run at a time: every test logs in with the same account, and
parallel runs cause login rate-limiting.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path

import pandas as pd
import streamlit as st
import streamlit.components.v1 as components

ROOT = Path(__file__).resolve().parent.parent
SPEC_DIR = ROOT / "tests" / "sdp"
RUNS_DIR = ROOT / "reports" / "runs"
RUNS_DIR.mkdir(parents=True, exist_ok=True)

# Specs that are never offered as normal runs:
#  - login-lockout: locks the account for ~15 min and breaks every other login
#  - payments-rcm-bank-details: targets the DEV host (devsdp.sikkasoft.com), not production
#  - payments-send: sends a REAL payment request; only reachable through the explicit checkbox
EXCLUDED = {"login-lockout", "payments-rcm-bank-details", "payments-send"}
SEND_SPEC = "tests/sdp/payments-send.spec.ts"

# One dropdown entry per business module, each covering every spec file for
# that module. A module not listed here falls back to its own file (see
# nice()/available_specs()) so a newly added spec always shows up somewhere,
# even before someone adds it to a group explicitly.
MODULE_GROUPS: dict[str, list[str]] = {
    "Patient Intake": [
        "patient-intake", "patient-intake-flows", "patient-intake-mutations",
        "patient-intake-appointments", "patient-intake-db",
    ],
    "Payments (RCM)": ["payments", "payments-db"],
    "Pages, Tabs & API Smoke": ["pages-tabs-api"],
    "Sidebar Pages (smoke)": ["sidebar-pages"],
}
# {spec stem: module display name}, built from MODULE_GROUPS.
STEM_TO_MODULE = {stem: group for group, stems in MODULE_GROUPS.items() for stem in stems}

MODES = {
    "smoke": ("Smoke", "Every page loads and every tab/API responds. Fastest check that the app is alive."),
    "sanity": ("Sanity", "A few key checks: login, AI Cockpit and Payments open. About a minute."),
    "full": ("Full regression", "Every test case in every module. Takes hours."),
    "modules": ("By module", "Pick one or more modules (Payments, Claims, Inbox ...)."),
}
ICON = {"passed": "✅ PASS", "failed": "❌ FAIL", "flaky": "⚠️ FLAKY", "skipped": "⏭ SKIP"}

st.set_page_config(page_title="SDP Test Runner", page_icon="🧪", layout="wide")

st.markdown(
    """
    <style>
      .block-container {padding-top: 2.2rem; max-width: 1280px;}
      [data-testid="stMetric"] {background: #f6f8fb; border: 1px solid #e3e8ef; border-radius: 10px; padding: 10px 14px;}
      [data-testid="stMetricLabel"] {color: #5b6676;}
      [data-testid="stVerticalBlockBorderWrapper"] {border-radius: 12px;}
      .stTabs [data-baseweb="tab-list"] {gap: 6px;}
      .stTabs [data-baseweb="tab"] {padding: 8px 18px; font-weight: 600;}
      h3 {margin-top: 0 !important;}
      .hero {background: linear-gradient(90deg, #1f4e8c, #3b82c4); color: #fff; padding: 18px 24px;
             border-radius: 12px; margin-bottom: 14px;}
      .hero h1 {color: #fff; font-size: 1.6rem; margin: 0; padding: 0;}
      .hero p {margin: 4px 0 0 0; opacity: .9;}
    </style>
    """,
    unsafe_allow_html=True,
)


# ----------------------------------------------------------------------------- helpers
def nice(stem: str) -> str:
    """Display name for a spec file. Files that belong to a MODULE_GROUPS
    group (e.g. every patient-intake-*.spec.ts) all return that group's name,
    so the catalog's "Module" column lines up with the module dropdown."""
    if stem in STEM_TO_MODULE:
        return STEM_TO_MODULE[stem]
    out = " ".join(w[:1].upper() + w[1:] for w in stem.split("-"))
    for a, b in (("Ai", "AI"), ("Roi", "ROI"), ("Rcm", "RCM"), ("Db", "DB")):
        out = re.sub(rf"\b{a}\b", b, out)
    return out


def available_specs() -> dict[str, list[str]]:
    """{module display name: ['tests/sdp/<file>.spec.ts', ...]} - one dropdown
    entry per module, covering every spec file that belongs to it."""
    found: dict[str, list[str]] = {}
    for f in sorted(SPEC_DIR.glob("*.spec.ts")):
        stem = f.name.removesuffix(".spec.ts")
        if stem not in EXCLUDED:
            found.setdefault(nice(stem), []).append(f"tests/sdp/{f.name}")
    return found


def base_url() -> str:
    env = ROOT / "config" / ".env"
    if env.exists():
        for line in env.read_text("utf-8", errors="ignore").splitlines():
            if line.strip().startswith("SDP_BASE_URL"):
                return line.split("=", 1)[1].strip()
    return "(SDP_BASE_URL not set)"


def creds_present() -> bool:
    env = ROOT / "config" / ".env"
    if not env.exists():
        return False
    text = env.read_text("utf-8", errors="ignore")
    return "SDP_USERNAME" in text and "SDP_PASSWORD" in text


# Presets for the target picker. "Default (config/.env)" means don't override
# anything - the run uses whatever is in config/.env, same as before this
# feature existed. Any other preset overrides SDP_BASE_URL for that run only
# (dotenv does not overwrite a variable the parent process already set, so
# this wins over config/.env without editing that file).
URL_PRESETS = {
    "Default (config/.env)": "",
    "Production (sdp.sikkasoft.com)": "https://sdp.sikkasoft.com/",
    "Dev (devsdp.sikkasoft.com)": "https://devsdp.sikkasoft.com/",
    "Custom / preview link...": "__custom__",
}
# Presets whose data is NOT the shared production demo practice - extra
# confirmation is asked for before a run starts against one of these.
SENSITIVE_URL_HINTS = ("devsdp.", "preview-", ".preview.")


def target_picker(key_prefix: str = "run", heading: str = "### 0 · Which site to test") -> tuple[str, str, str]:
    """Render the target/login picker. Returns (base_url_override, username_override, password_override);
    each is '' to mean "use config/.env". key_prefix keeps widget keys unique when this is
    rendered more than once on the page (e.g. Run tests tab and Security probes tab)."""
    st.markdown(heading)
    choice = st.selectbox("Target", list(URL_PRESETS), help="Defaults to whatever is in config/.env.", key=f"{key_prefix}_target_choice")
    url_override = URL_PRESETS[choice]
    if url_override == "__custom__":
        url_override = st.text_input(
            "Custom base URL", placeholder="https://<name>.preview-sdp.sikkasoft.com/",
            help="A preview/branch deployment link, or any other SDP URL.", key=f"{key_prefix}_target_custom",
        ).strip()
    show_login = st.toggle("Use a different login for this run", value=False, key=f"{key_prefix}_target_login_toggle")
    user_override = pass_override = ""
    if show_login:
        c1, c2 = st.columns(2)
        user_override = c1.text_input("Username", key=f"{key_prefix}_target_user").strip()
        pass_override = c2.text_input("Password", type="password", key=f"{key_prefix}_target_pass").strip()
        st.caption("Used only for this run's process environment. Never written to config/.env or to any file.")

    effective = url_override or base_url()
    if any(h in effective.lower() for h in SENSITIVE_URL_HINTS):
        st.warning(
            f"Target is `{effective}` - not the shared production demo practice. "
            "Only run this if you're authorized to test this environment.",
            icon="⚠️",
        )
    else:
        st.caption(f"Effective target: `{effective}`")
    return url_override, user_override, pass_override


def target_is_sensitive(url_override: str) -> bool:
    """True if the effective target looks like a non-production/dev/preview host -
    the only kind of host the security probes (scripts/security-probe-lib.mjs
    requireDevHost()) will run against without an explicit extra override."""
    effective = (url_override or base_url()).lower()
    return any(h in effective for h in SENSITIVE_URL_HINTS)


def fmt_dur(ms: float) -> str:
    s = int((ms or 0) / 1000)
    h, rem = divmod(s, 3600)
    m, s = divmod(rem, 60)
    return f"{h}h {m}m" if h else (f"{m}m {s}s" if m else f"{s}s")


def pid_alive(pid) -> bool:
    if not pid:
        return False
    try:
        out = subprocess.run(
            ["tasklist", "/FI", f"PID eq {int(pid)}", "/FO", "CSV", "/NH"],
            capture_output=True, text=True, timeout=10,
        ).stdout
        return f'"{int(pid)}"' in out
    except Exception:
        return False


def read_meta(run_dir: Path) -> dict | None:
    try:
        return json.loads((run_dir / "meta.json").read_text("utf-8"))
    except Exception:
        return None


def write_meta(run_dir: Path, **changes) -> None:
    meta = read_meta(run_dir) or {}
    meta.update(changes)
    (run_dir / "meta.json").write_text(json.dumps(meta, indent=2), "utf-8")


def list_runs() -> list[dict]:
    runs = []
    for d in sorted(RUNS_DIR.iterdir(), reverse=True):
        if d.is_dir() and (m := read_meta(d)):
            m["dir"] = d
            # A run whose process is gone but never reported back was interrupted.
            if m.get("status") in ("running", "starting"):
                age = (datetime.now() - datetime.fromisoformat(m["started"])).total_seconds()
                if not pid_alive(m.get("job_pid")) and not (m["status"] == "starting" and age < 30):
                    write_meta(d, status="interrupted", finished=datetime.now().isoformat(timespec="seconds"))
                    m["status"] = "interrupted"
            runs.append(m)
    return runs


def active_run() -> dict | None:
    """Any in-progress run - Playwright or security probes. Both use the same login account
    and the same devsdp/preview host when a security run is going, so only one at a time."""
    return next((r for r in list_runs() if r.get("status") in ("running", "starting")), None)


def build_args(mode: str, modules: list[str], browser: str, retries: int, include_send: bool):
    specs = available_specs()
    opts = [f"--project={browser}", "--workers=1", f"--retries={retries}"]
    if mode in ("smoke", "sanity"):
        args = ["tests/sdp", "--grep", f"@{mode}"] + opts
    elif mode == "modules":
        files = [f for m in modules for f in specs[m]] + ([SEND_SPEC] if include_send else [])
        args = files + opts
    else:  # full
        files = [f for fs in specs.values() for f in fs]
        args = files + ([SEND_SPEC] if include_send else []) + opts
    env = {"RUN_PAYMENT_SEND": "1"} if include_send else {}
    return args, env


def planned_cases(mode: str, modules: list[str], include_send: bool) -> pd.DataFrame:
    """The exact test cases the chosen run will execute, from Playwright's own list."""
    cat = load_catalog()
    base = cat[cat["In full run"] == "yes"]
    if mode in ("smoke", "sanity"):
        v = base[base["Tags"].str.contains(mode)]
    elif mode == "modules":
        v = base[base["Module"].isin(modules)]
    else:
        v = base
    if include_send:
        v = pd.concat([v, cat[cat["Spec file"].str.contains("payments-send")]])
    return v


def browser_of(run: dict) -> str:
    return next((a.split("=", 1)[1] for a in run.get("args", []) if a.startswith("--project=")), "chromium")


def start_run(label: str, mode: str, args: list[str], env: dict, job_script: str = "job.py") -> str:
    rid = datetime.now().strftime("%Y%m%d-%H%M%S") + f"-{mode}"
    run_dir = RUNS_DIR / rid
    run_dir.mkdir(parents=True)
    write_meta(
        run_dir, id=rid, label=label, mode=mode, args=args, env=env,
        status="starting", started=datetime.now().isoformat(timespec="seconds"),
    )
    flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW
    subprocess.Popen(
        [sys.executable, str(ROOT / "dashboard" / job_script), str(run_dir)],
        cwd=ROOT, creationflags=flags, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        stdin=subprocess.DEVNULL, close_fds=True,
    )
    return rid


def stop_run(run: dict) -> None:
    for key in ("job_pid", "pw_pid"):
        if run.get(key):
            subprocess.run(["taskkill", "/PID", str(run[key]), "/T", "/F"], capture_output=True)
    write_meta(run["dir"], status="stopped", finished=datetime.now().isoformat(timespec="seconds"))


def log_progress(run_dir: Path) -> tuple[int, int | None, str]:
    p = run_dir / "log.txt"
    if not p.exists():
        return 0, None, ""
    text = p.read_text("utf-8", errors="replace")
    m = re.search(r"Running (\d+) tests?", text)
    total = int(m.group(1)) if m else None
    done = len(re.findall(r"^\s+(?:ok|x|-)\s+\d+ ", text, re.M))
    tail = "\n".join(re.sub(r"\s+", " ", ln).strip() for ln in text.splitlines()[-25:] if ln.strip())
    return done, total, tail


@st.cache_data(show_spinner=False)
def load_cases(path: str, mtime: float) -> pd.DataFrame:
    """Flatten a Playwright JSON results file into one row per test case."""
    data = json.loads(Path(path).read_text("utf-8").lstrip("\ufeff"))
    ansi = re.compile(r"\x1b\[[0-9;]*m")
    rows = []

    def walk(suite, trail, fname):
        here = trail + [suite["title"]] if suite.get("title") and suite["title"] != fname else trail
        for s in suite.get("suites", []):
            walk(s, here, fname)
        for sp in suite.get("specs", []):
            for t in sp.get("tests", []):
                res = t.get("results", [])
                last = res[-1] if res else {}
                if t.get("status") == "skipped" or last.get("status") == "skipped":
                    status = "skipped"
                elif t.get("status") == "flaky":
                    status = "flaky"
                elif t.get("status") == "unexpected":
                    status = "failed"
                else:
                    status = "passed"
                bad = next((r for r in res if r.get("status") in ("failed", "timedOut")), None)
                err = ansi.sub("", (bad or last).get("error", {}).get("message", "")) if status in ("failed", "flaky") else ""
                note = next((a.get("description", "") for a in t.get("annotations", []) if a.get("type") == "skip"), "")
                rows.append({
                    "Module": nice(Path(sp.get("file", fname)).name.removesuffix(".spec.ts")),
                    "Group": " › ".join(here),
                    "Test case": re.sub(r"\s*@\w+", "", sp["title"]).strip(),
                    "Status": ICON[status],
                    "Time (s)": round(sum(r.get("duration", 0) for r in res) / 1000, 1),
                    "Attempts": len(res),
                    "Details": err or note,
                })

    for s in data.get("suites", []):
        walk(s, [], s.get("title", ""))
    return pd.DataFrame(rows)


_TEST_RE = re.compile(r"^\s*test(?:\.(?:skip|only|fixme))?\(\s*(['\"`])(.+?)\1", re.M)


def _words(s: str) -> str:
    s = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", s).replace("_", " ").replace(".", " ")
    return re.sub(r"\s+", " ", s).strip()


def _statements(body: str) -> list[str]:
    """Split a test body into statements (paren-aware, ignores comments)."""
    body = re.sub(r"//[^\n]*", "", body)
    out, buf, depth = [], "", 0
    for ch in body:
        buf += ch
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        elif ch == ";" and depth <= 0:
            out.append(buf.strip()); buf = ""
    return [o for o in out if o]


def _step(st_: str) -> str | None:
    st_ = re.sub(r"\s+", " ", st_).strip().rstrip(";")
    if not st_.startswith(("await ", "const ", "let ")) and "expect(" not in st_:
        return None
    st_ = re.sub(r"^(const|let)\s+[\w{}\s,\[\]]+=\s*", "", st_)
    st_ = st_.removeprefix("await ").strip()
    m = re.match(r"expect(?:\.soft)?\((.+?)\)\.(not\.)?(\w+)\((.*)\)$", st_)
    if m:
        target, neg, matcher, arg = m.groups()
        arg = arg[:60]
        return f"Check: {_words(target)[:70]} {'NOT ' if neg else ''}{_words(matcher)} {arg}".strip()
    m = re.match(r"(.+?)\.(goto)\((.*?)\)", st_)
    if m:
        return f"Open {m.group(3)[:70]}"
    m = re.match(r"(.+)\.(click|dblclick|check|uncheck|hover|press|selectOption|fill|type)\((.*)\)$", st_)
    if m:
        verb = {"fill": "Enter", "type": "Enter", "selectOption": "Select", "click": "Click", "dblclick": "Double-click",
                "check": "Tick", "uncheck": "Untick", "hover": "Hover", "press": "Press"}[m.group(2)]
        arg = f" ({m.group(3)[:40]})" if m.group(3) and m.group(2) in ("fill", "type", "selectOption", "press") else ""
        return f"{verb}: {_words(m.group(1))[:70]}{arg}"
    m = re.match(r"([\w.]+)\(", st_)
    if m:
        name = m.group(1)
        if re.search(r"waitFor(Timeout|LoadState)|attach|path\.|console\.|JSON\.|filter|map\(|push|test\.(skip|info)", name):
            return None
        return _words(name).capitalize()
    return None


def _classify(body: str, tags: str) -> str:
    uses_db = bool(re.search(r"getDistinctBillTypes|getPatientsForPractice|getMaxPaymentRequestId|waitForNewPaymentRequest|getRecentPortalMsgs|findForm|\bquery[(<]", body))
    uses_api = bool(re.search(r"ApiMonitor|apiMonitor|waitForResponse|waitForRequest|page\.request", body)) or "api" in tags
    if uses_db:
        return "Database + UI"
    return "UI + API" if uses_api else "UI"


@st.cache_data(show_spinner=False, ttl=900)
def parse_spec_sources() -> dict[str, dict]:
    """{spec file name: {'tests': {title: (type, steps)}, 'only': (type, steps) | None}} from the .ts source."""
    res = {}
    for f in SPEC_DIR.glob("*.spec.ts"):
        src = f.read_text("utf-8", errors="ignore")
        hits = list(_TEST_RE.finditer(src))
        tests = {}
        for i, h in enumerate(hits):
            end = hits[i + 1].start() if i + 1 < len(hits) else len(src)
            chunk = src[h.start():end]
            head = chunk[: chunk.find("=>") + 2] if "=>" in chunk else ""
            body = chunk[len(head):].lstrip()
            body = body[1:] if body.startswith("{") else body
            body = re.sub(r"\}\s*\)\s*;?\s*(\}\s*\)\s*;?\s*)*$", "", body.rstrip())
            steps = [s for s in (_step(x) for x in _statements(body)) if s]
            tags = " ".join(re.findall(r"@\w+", head + h.group(2)))
            title = re.sub(r"\s*@\w+", "", h.group(2)).strip()
            tests[title] = (_classify(body, tags), steps)
        res[f.name] = {"tests": tests, "only": next(iter(tests.values())) if len(tests) == 1 else None}
    return res


@st.cache_data(show_spinner="Reading the test list from Playwright...", ttl=900)
def load_catalog() -> pd.DataFrame:
    npx = "npx.cmd"
    out = subprocess.run(
        [npx, "playwright", "test", "tests/sdp", "--list", "--project=chromium", "--reporter=json"],
        cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180,
    ).stdout
    data = json.loads(out[out.index("{"):])
    rows = []

    def walk(suite, trail, fname):
        here = trail + [suite["title"]] if suite.get("title") and suite["title"] != fname else trail
        for s in suite.get("suites", []):
            walk(s, here, fname)
        for sp in suite.get("specs", []):
            stem = Path(sp.get("file", fname)).name.removesuffix(".spec.ts")
            tags = sorted({*sp.get("tags", []), *[x[1:] for x in re.findall(r"@\w+", sp["title"])]})
            title = re.sub(r"\s*@\w+", "", sp["title"]).strip()
            src = parse_spec_sources().get(f"{stem}.spec.ts", {})
            kind, steps = src.get("tests", {}).get(title) or src.get("only") or ("UI", [])
            if "api" in tags and kind == "UI":
                kind = "UI + API"
            rows.append({
                "Module": nice(stem),
                "Group": " › ".join(here),
                "Test case": title,
                "Type": kind,
                "Steps": "\n".join(f"{i}. {s}" for i, s in enumerate(steps, 1)),
                "Tags": ", ".join(tags),
                "Spec file": sp.get("file", fname),
                "In full run": "no" if stem in EXCLUDED else "yes",
            })

    for s in data.get("suites", []):
        walk(s, [], s.get("title", ""))
    return pd.DataFrame(rows)


# ----------------------------------------------------------------------------- sidebar
with st.sidebar:
    st.title("🧪 SDP Test Runner")
    st.caption("Playwright regression suite")
    st.markdown(f"**Target:** `{base_url()}`")
    if not creds_present():
        st.error("config/.env has no SDP_USERNAME / SDP_PASSWORD - tests cannot log in.")
    st.info(
        "Runs are **read-only** on the live demo practice. The one exception is the opt-in "
        "'live send' in Payments, which sends a real $1.00 payment request.",
        icon="🔒",
    )
    st.caption("Only one run at a time (same login account).")

st.markdown(
    f'<div class="hero"><h1>🧪 SDP Test Runner</h1>'
    f'<p>Choose what to run, review the test cases, then start. Target: {base_url()}</p></div>',
    unsafe_allow_html=True,
)

SECURITY_MODULES = {
    "payments": "Payments (RCM)",
    "inbox": "Inbox",
    "patient-intake": "Patient Intake Form",
}


tab_run, tab_security, tab_reports, tab_catalog = st.tabs(
    ["▶ Run tests", "🔒 Security probes", "📊 Reports", "📋 Test catalog"]
)

# ----------------------------------------------------------------------------- run tab
@st.fragment(run_every=3)
def live_panel():
    run = active_run()
    if not run:
        if st.session_state.pop("was_running", False):
            st.rerun()  # run just finished: refresh the whole page so reports appear
        return
    st.session_state["was_running"] = True
    done, total, tail = log_progress(run["dir"])
    started = datetime.fromisoformat(run["started"])
    with st.container(border=True):
        st.markdown(f"#### ⏳ Running: {run['label']}")
        target = run.get("env", {}).get("SDP_BASE_URL") or base_url()
        st.caption(f"{browser_of(run)} · target `{target}` · started {started:%H:%M:%S} · "
                   f"running for {fmt_dur((datetime.now() - started).total_seconds() * 1000)}")
        if total:
            st.progress(min(done / total, 1.0), text=f"about {min(done, total)} of {total} tests finished "
                                                      "(retries make the count approximate)")
        else:
            st.progress(0.0, text="starting Playwright...")
        with st.expander("Live log", expanded=False):
            st.code(tail or "waiting for output...", language="text")
        if st.button("⏹ Stop this run", type="secondary"):
            stop_run(run)
            st.rerun()


with tab_run:
    active = active_run()
    live_panel()

    if not active:
        last = next((r for r in list_runs() if r.get("mode") != "security"), None)
        if last and last.get("summary"):
            s_ = last["summary"]
            with st.container(border=True):
                st.markdown(f"**Last run:** {last['label']} · {last['status']} · {last['started'].replace('T', ' ')}")
                a, b, c, d = st.columns(4)
                a.metric("Passed", s_["passed"]); b.metric("Failed", s_["failed"])
                c.metric("Flaky", s_["flaky"]); d.metric("Skipped", s_["skipped"])
                st.caption("Open the **Reports** tab for every case, the web report and the PDF.")

    # ---- Step 0: target
    with st.container(border=True):
        url_override, user_override, pass_override = target_picker()

    # ---- Step 1: choose
    with st.container(border=True):
        st.markdown("### 1 · What do you want to run?")
        mode = st.radio(
            "Run type", list(MODES), format_func=lambda k: MODES[k][0], horizontal=True,
            label_visibility="collapsed",
        )
        st.caption(MODES[mode][1])

        specs = available_specs()
        modules: list[str] = []
        if mode == "modules":
            modules = st.multiselect("Modules", list(specs), placeholder="Choose one or more modules")

        include_send = False
        if mode == "full" or (mode == "modules" and "Payments (RCM)" in modules):
            include_send = st.checkbox("Also run the live payment send (Payments case 5)")
            if include_send:
                st.warning(
                    "This sends a REAL $1.00 payment request to test patient 'Allen Allowed' on practice 4-1 "
                    "and adds a pending row to `mobile_payment_request`. Database access here is read-only, so "
                    "someone with write access has to clean those rows up.",
                    icon="⚠️",
                )
                include_send = st.checkbox("I understand - include the send", key="confirm_send")

        with st.expander("Advanced settings"):
            c1, c2 = st.columns(2)
            browser = c1.selectbox("Browser", ["chromium", "firefox", "webkit"])
            retries = c2.selectbox("Retries on failure", [0, 1, 2], index=1)

    invalid = mode == "modules" and not modules

    # ---- Step 2: preview
    with st.container(border=True):
        st.markdown("### 2 · These test cases will run")
        if invalid:
            st.info("Choose at least one module above to see its test cases.")
        else:
            try:
                plan = planned_cases(mode, modules, include_send)
            except Exception as exc:  # noqa: BLE001
                plan = None
                st.error(f"Could not read the test list from Playwright: {exc}")
            if plan is not None:
                n = len(plan)
                est = fmt_dur(n * 25 * 1000)
                k1, k2, k3 = st.columns(3)
                k1.metric("Test cases", n)
                k2.metric("Modules", plan["Module"].nunique())
                k3.metric("Rough time", f"~{est}", help="Based on about 25 seconds per case from the last full run.")
                if n == 0:
                    st.warning("No test cases match this choice.")
                else:
                    by = plan.groupby("Module").size().rename("Cases").reset_index()
                    left_c, right_c = st.columns([2, 3], gap="large")
                    left_c.dataframe(by, hide_index=True, use_container_width=True, height=min(420, 38 + 35 * len(by)))
                    with right_c:
                        q = st.text_input("Search these cases", key="plan_q", placeholder="type to filter...")
                        view = plan[plan["Test case"].str.contains(q, case=False, regex=False)] if q else plan
                        ev = st.dataframe(view[["Module", "Type", "Test case"]], hide_index=True,
                                          use_container_width=True, height=min(420, 38 + 35 * max(len(view), 1)),
                                          on_select="rerun", selection_mode="single-row", key="plan_table")
                    types = plan["Type"].value_counts()
                    st.caption("Types: " + " · ".join(f"{k}: {v}" for k, v in types.items())
                               + "  (UI = clicks and checks on the page, API = also checks the network calls, "
                                 "Database = also checks the database)")
                    rows_sel = ev.selection.rows if ev else []
                    if rows_sel:
                        r = view.iloc[rows_sel[0]]
                        with st.container(border=True):
                            st.markdown(f"**{r['Test case']}**  ·  {r['Type']}")
                            st.code(r["Steps"] or "(no steps could be read from the code)", language="text")
                    else:
                        st.caption("Click a row to see its steps.")

    # ---- Step 3: start
    with st.container(border=True):
        st.markdown("### 3 · Start")
        args, env = build_args(mode, modules, browser, retries, include_send) if not invalid else ([], {})
        if url_override:
            env["SDP_BASE_URL"] = url_override
        if user_override:
            env["SDP_USERNAME"] = user_override
        if pass_override:
            env["SDP_PASSWORD"] = pass_override
        if args:
            with st.expander("Command that will be run"):
                st.code("npx playwright test " + " ".join(args), language="bash")
            overrides = [k for k in ("SDP_BASE_URL", "SDP_USERNAME", "SDP_PASSWORD") if k in env]
            if overrides:
                shown = ", ".join(f"{k}={env[k]}" if k != "SDP_PASSWORD" else f"{k}=••••••" for k in overrides)
                st.caption(f"Overriding for this run only: {shown}")
        chain_security = False
        if mode == "full" and not invalid:
            st.caption("Full regression takes hours on Chromium. It keeps running if you close this page.")
            effective_target_sensitive = target_is_sensitive(url_override)
            chain_security = st.checkbox(
                "Also run the security probes (Payments, Inbox, Patient Intake) after this finishes",
                value=effective_target_sensitive,
                disabled=not effective_target_sensitive,
                help="The security probes tamper requests and only run against a dev/preview target "
                     "(same rule as the Security probes tab). Pick a dev/preview target above to enable this.",
            )
            if not effective_target_sensitive:
                st.caption("Target above is production - the security probes will be skipped "
                           "(they only run against a dev/preview target).")
        missing_login = bool(url_override) and not (user_override and pass_override) and not creds_present()
        if st.button("▶ Start execution", type="primary", disabled=bool(active) or invalid or missing_login):
            label = {"smoke": "SDP Smoke Test Report", "sanity": "SDP Sanity Test Report",
                     "modules": "SDP Module Test Report", "full": "SDP Regression Test Report"}[mode]
            if chain_security:
                env["CHAIN_SECURITY_PROBES"] = "1"
            start_run(label, mode, args, env)
            st.rerun()
        if missing_login:
            st.caption("No login available for this target - set a username/password above or in config/.env.")
        if active:
            st.caption("A run is already in progress. Wait for it to finish, or stop it above.")

# ----------------------------------------------------------------------------- security probes tab
SEV_BADGE = {"high": "🔴", "critical": "🔴", "medium": "🟠", "medium (inconclusive)": "🟡",
             "medium (needs review)": "🟡", "low": "🟢"}


def sev_badge(sev: str) -> str:
    return SEV_BADGE.get(str(sev).lower(), "⚪")


@st.fragment(run_every=3)
def security_live_panel():
    run = next((r for r in list_runs() if r.get("mode") == "security" and r.get("status") in ("running", "starting")), None)
    if not run:
        if st.session_state.pop("was_running_security", False):
            st.rerun()
        return
    st.session_state["was_running_security"] = True
    started = datetime.fromisoformat(run["started"])
    with st.container(border=True):
        chained = " (chained after full regression)" if run.get("chained_from") else ""
        st.markdown(f"#### ⏳ Running: {run['label']}{chained}")
        target = run.get("env", {}).get("SEC_BASE_URL") or run.get("env", {}).get("SDP_BASE_URL") or base_url()
        st.caption(f"target `{target}` · started {started:%H:%M:%S} · {run.get('progress', 'starting...')} · "
                   f"running for {fmt_dur((datetime.now() - started).total_seconds() * 1000)}")
        log_path = run["dir"] / "log.txt"
        tail = ""
        if log_path.exists():
            lines = log_path.read_text("utf-8", errors="replace").splitlines()
            tail = "\n".join(lines[-25:])
        with st.expander("Live log", expanded=False):
            st.code(tail or "waiting for output...", language="text")
        if st.button("⏹ Stop this run", type="secondary", key="stop_security"):
            stop_run(run)
            st.rerun()


with tab_security:
    st.markdown(
        "Tamper-tests the signed API requests Payments (RCM), Inbox and Patient Intake Form make - "
        "rewriting practice IDs and request bodies in flight to check whether the server enforces "
        "access control independently of what the client sends, the same method as "
        "`docs/security-report-round2-idor.md`. **Only runs against a dev/preview target** - the "
        "scripts refuse production on their own, regardless of what's picked below."
    )
    active = active_run()
    security_live_panel()

    if not active:
        last_sec = next((r for r in list_runs() if r.get("mode") == "security"), None)
        if last_sec and last_sec.get("summary"):
            s_ = last_sec["summary"]
            with st.container(border=True):
                st.markdown(f"**Last security run:** {last_sec['label']} · {last_sec['status']} · "
                            f"{last_sec['started'].replace('T', ' ')}")
                a, b, c = st.columns(3)
                a.metric("Modules run", s_.get("modules_run", 0))
                b.metric("Findings", s_.get("findings", 0))
                c.metric("High / Critical", s_.get("high_or_critical", 0))
                if s_.get("refused"):
                    st.warning(f"{s_['refused']} module(s) refused to run - target was not a dev/preview host, "
                               "or no login was available.", icon="⚠️")

    with st.container(border=True):
        sec_url_override, sec_user_override, sec_pass_override = target_picker(
            key_prefix="sec", heading="### 0 · Which site to test",
        )

    with st.container(border=True):
        st.markdown("### 1 · Which modules to probe")
        sec_modules = st.multiselect(
            "Modules", list(SECURITY_MODULES), default=list(SECURITY_MODULES),
            format_func=lambda k: SECURITY_MODULES[k],
        )
        sec_invalid = not sec_modules

    with st.container(border=True):
        st.markdown("### 2 · Start")
        sec_env: dict[str, str] = {}
        if sec_url_override:
            sec_env["SEC_BASE_URL"] = sec_url_override
        if sec_user_override:
            sec_env["SEC_USERNAME"] = sec_user_override
        if sec_pass_override:
            sec_env["SEC_PASSWORD"] = sec_pass_override
        sec_not_dev = not target_is_sensitive(sec_url_override)
        if sec_not_dev:
            st.error(
                "Target above is production (or not recognisably dev/preview). The security probes will "
                "refuse to run (`requireDevHost()` in `scripts/security-probe-lib.mjs`) unless the target is "
                "devsdp / a `preview-`/`.preview.` host. Pick a dev/preview target in step 0 to enable this.",
                icon="🚫",
            )
        sec_missing_login = not (sec_user_override and sec_pass_override) and not creds_present()
        if sec_modules:
            with st.expander("Scripts that will run"):
                st.code("\n".join(f"node scripts/security-probe-{m}.mjs" for m in sec_modules), language="bash")
        if st.button("▶ Start security probes", type="primary",
                     disabled=bool(active) or sec_invalid or sec_not_dev or sec_missing_login):
            rid = datetime.now().strftime("%Y%m%d-%H%M%S") + "-security"
            run_dir = RUNS_DIR / rid
            run_dir.mkdir(parents=True)
            write_meta(
                run_dir, id=rid, label="Security Probes", mode="security", modules=sec_modules, env=sec_env,
                status="starting", started=datetime.now().isoformat(timespec="seconds"),
            )
            flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW
            subprocess.Popen(
                [sys.executable, str(ROOT / "dashboard" / "security_job.py"), str(run_dir)],
                cwd=ROOT, creationflags=flags, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                stdin=subprocess.DEVNULL, close_fds=True,
            )
            st.rerun()
        if sec_missing_login:
            st.caption("No login available for this target - set a username/password above or in config/.env.")
        if active:
            st.caption("A run is already in progress. Wait for it to finish, or stop it above.")

    finished_sec = [r for r in list_runs() if r.get("mode") == "security" and (r["dir"] / "findings.json").exists()]
    if finished_sec:
        st.divider()
        st.markdown("### Findings from past security runs")
        pick_sec = st.selectbox(
            "Show findings for", finished_sec,
            format_func=lambda r: f"{r['started'].replace('T', ' ')} - {r['label']} ({r['status']})",
            key="sec_pick",
        )
        findings = json.loads((pick_sec["dir"] / "findings.json").read_text("utf-8"))
        per_module = pick_sec.get("per_module", {})
        if per_module:
            cols = st.columns(len(per_module))
            for col, (mod, info) in zip(cols, per_module.items()):
                icon = {"done": "✅", "refused": "🚫", "error": "❌"}.get(info["status"], "⚪")
                col.metric(info.get("label", mod), f"{icon} {info['status']}", f"{len(info.get('findings', []))} finding(s)")
        if not findings:
            st.success("No findings recorded in this run.")
        else:
            for f in findings:
                with st.expander(f"{sev_badge(f.get('sev', ''))} [{f.get('sev', '?')}] {f.get('module', '')} - {f.get('title', '')}"):
                    st.code(f.get("detail", "(no detail captured)"), language="text")
        log_p = pick_sec["dir"] / "log.txt"
        if log_p.exists():
            with st.expander("Full log"):
                st.code(log_p.read_text("utf-8", errors="replace"), language="text")

# ----------------------------------------------------------------------------- reports tab
with tab_reports:
    runs = [r for r in list_runs() if r.get("mode") != "security"]  # security runs have their own view in that tab
    if not runs:
        st.info("No runs yet. Start one from the **Run tests** tab.")
    else:
        st.subheader("Run history")
        hist = []
        for r in runs:
            s = r.get("summary") or {}
            hist.append({
                "Started": r["started"].replace("T", " "), "Run": r["label"],
                "Browser": next((a.split("=", 1)[1] for a in r.get("args", []) if a.startswith("--project=")), ""),
                "Status": r["status"], "Passed": s.get("passed", ""), "Failed": s.get("failed", ""),
                "Flaky": s.get("flaky", ""), "Skipped": s.get("skipped", ""),
                "Duration": fmt_dur(s["duration_ms"]) if s.get("duration_ms") is not None else "",
            })
        st.dataframe(pd.DataFrame(hist), hide_index=True, use_container_width=True)

        finished = [r for r in runs if (r["dir"] / "results.json").exists()]
        if not finished:
            st.warning("No finished run has results yet.")
        else:
            st.divider()
            pick = st.selectbox(
                "Show report for", finished,
                format_func=lambda r: f"{r['started'].replace('T', ' ')}  -  {r['label']}  ({r['status']})",
            )
            rdir: Path = pick["dir"]
            df = load_cases(str(rdir / "results.json"), (rdir / "results.json").stat().st_mtime)
            n = len(df)
            counts = df["Status"].value_counts()
            p, f_, fl, sk = (counts.get(ICON[k], 0) for k in ("passed", "failed", "flaky", "skipped"))
            executed = n - sk
            m = st.columns(6)
            m[0].metric("Total cases", n); m[1].metric("Passed", p); m[2].metric("Failed", f_)
            m[3].metric("Flaky", fl); m[4].metric("Skipped", sk)
            m[5].metric("Pass rate", f"{((p + fl) / executed * 100):.1f}%" if executed else "-")
            if f_:
                st.error(f"{f_} test case(s) failed in this run.")
            else:
                st.success("No failed test cases in this run.")

            rep = rdir / "report"
            html_p, pdf_p = rep / "regression-report.html", rep / "regression-report.pdf"
            d1, d2, d3, _ = st.columns([1, 1, 1, 3])
            if html_p.exists():
                d1.download_button("⬇ Web report (HTML)", html_p.read_bytes(), "sdp-test-report.html", "text/html", use_container_width=True)
            if pdf_p.exists():
                d2.download_button("⬇ PDF report", pdf_p.read_bytes(), "sdp-test-report.pdf", "application/pdf", use_container_width=True)
            d3.download_button("⬇ Raw JSON", (rdir / "results.json").read_bytes(), "results.json", "application/json", use_container_width=True)
            if not html_p.exists():
                st.warning("The formatted report was not built for this run. See report-build.txt in the run folder.")

            sub_all, sub_fail, sub_web = st.tabs(["All test cases", "Failures", "Formatted web report"])
            with sub_all:
                f1, f2, f3 = st.columns([2, 3, 3])
                sel_status = f1.multiselect("Status", list(ICON.values()), default=list(ICON.values()))
                sel_mod = f2.multiselect("Module", sorted(df["Module"].unique()))
                query = f3.text_input("Search test case")
                view = df[df["Status"].isin(sel_status)]
                if sel_mod:
                    view = view[view["Module"].isin(sel_mod)]
                if query:
                    view = view[view["Test case"].str.contains(query, case=False, regex=False)]
                st.caption(f"{len(view)} of {n} cases")
                st.dataframe(view, hide_index=True, use_container_width=True, height=520)
                st.markdown("**Summary by module**")
                by = df.pivot_table(index="Module", columns="Status", values="Test case", aggfunc="count", fill_value=0)
                by.insert(0, "Total", by.sum(axis=1))
                st.dataframe(by, use_container_width=True)
            with sub_fail:
                bad = df[df["Status"].isin([ICON["failed"], ICON["flaky"]])]
                if bad.empty:
                    st.success("Nothing failed or flaky.")
                for _, row in bad.head(100).iterrows():
                    with st.expander(f"{row['Status']}  {row['Module']}  -  {row['Test case']}"):
                        st.caption(row["Group"])
                        st.code(row["Details"] or "(no error text captured)", language="text")
                if len(bad) > 100:
                    st.caption(f"Showing the first 100 of {len(bad)}. Use the HTML/PDF report for all of them.")
            with sub_web:
                if html_p.exists():
                    components.html(html_p.read_text("utf-8"), height=900, scrolling=True)
                else:
                    st.info("No formatted report for this run.")
            st.caption(f"Run folder: `{rdir}`  (Playwright's own HTML report is in `playwright-html`)")

# ----------------------------------------------------------------------------- catalog tab
with tab_catalog:
    st.subheader("All test cases in the suite")
    st.caption("Read from Playwright itself, so it always matches the real tests.")
    if st.button("Refresh list"):
        load_catalog.clear()
    try:
        cat = load_catalog()
        k1, k2, k3 = st.columns(3)
        k1.metric("Test cases", len(cat)); k2.metric("Modules", cat["Module"].nunique())
        k3.metric("Tagged smoke / sanity", int(cat["Tags"].str.contains("smoke|sanity").sum()))
        c1, c2, c3 = st.columns([3, 2, 3])
        mods = c1.multiselect("Module", sorted(cat["Module"].unique()), key="cat_mod")
        tag = c2.selectbox("Tag", ["(any)", "smoke", "sanity", "api"], key="cat_tag")
        q = c3.text_input("Search", key="cat_q")
        v = cat
        if mods:
            v = v[v["Module"].isin(mods)]
        if tag != "(any)":
            v = v[v["Tags"].str.contains(tag)]
        if q:
            v = v[v["Test case"].str.contains(q, case=False, regex=False)]
        st.caption(f"{len(v)} of {len(cat)} cases")
        st.dataframe(v, hide_index=True, use_container_width=True, height=560)
    except Exception as exc:  # noqa: BLE001
        st.error(f"Could not read the test list from Playwright: {exc}")
