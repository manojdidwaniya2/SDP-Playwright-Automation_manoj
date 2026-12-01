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

MODES = {
    "smoke": "Smoke: every page loads (19 tests, ~5 min)",
    "sanity": "Sanity: quick login + key pages (3 tests, ~1 min)",
    "tabs_api": "Tabs + API: click every tab on every page, check every API (19 pages, ~10 min)",
    "payments": "Payments (RCM): UI + database checks",
    "modules": "Specific modules: choose which ones",
    "full": "Full regression: everything (~3.5 hours)",
}
ICON = {"passed": "✅ PASS", "failed": "❌ FAIL", "flaky": "⚠️ FLAKY", "skipped": "⏭ SKIP"}

st.set_page_config(page_title="SDP Test Runner", page_icon="🧪", layout="wide")


# ----------------------------------------------------------------------------- helpers
def nice(stem: str) -> str:
    overrides = {"pages-tabs-api": "Pages, Tabs & API Smoke", "sidebar-pages": "Sidebar Pages (smoke)"}
    if stem in overrides:
        return overrides[stem]
    out = " ".join(w[:1].upper() + w[1:] for w in stem.split("-"))
    for a, b in (("Ai", "AI"), ("Roi", "ROI"), ("Rcm", "RCM"), ("Db", "DB")):
        out = re.sub(rf"\b{a}\b", b, out)
    return out


def available_specs() -> dict[str, str]:
    """{friendly name: 'tests/sdp/<file>.spec.ts'} for specs offered in the UI."""
    found = {}
    for f in sorted(SPEC_DIR.glob("*.spec.ts")):
        stem = f.name.removesuffix(".spec.ts")
        if stem not in EXCLUDED:
            found[nice(stem)] = f"tests/sdp/{f.name}"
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
    return next((r for r in list_runs() if r.get("status") in ("running", "starting")), None)


def build_args(mode: str, modules: list[str], browser: str, retries: int, include_send: bool):
    specs = available_specs()
    args = [f"--project={browser}", "--workers=1", f"--retries={retries}"]
    if mode == "smoke":
        args = ["tests/sdp", "--grep", "@smoke"] + args
    elif mode == "sanity":
        args = ["tests/sdp", "--grep", "@sanity"] + args
    elif mode == "tabs_api":
        args = ["tests/sdp/pages-tabs-api.spec.ts"] + args
    elif mode == "payments":
        files = [specs["Payments"], specs["Payments DB"]] + ([SEND_SPEC] if include_send else [])
        args = files + args
    elif mode == "modules":
        args = [specs[m] for m in modules] + args
    else:  # full
        files = list(specs.values()) + ([SEND_SPEC] if include_send else [])
        args = files + args
    env = {"RUN_PAYMENT_SEND": "1"} if include_send and mode in ("payments", "full") else {}
    return args, env


def start_run(label: str, mode: str, args: list[str], env: dict) -> str:
    rid = datetime.now().strftime("%Y%m%d-%H%M%S") + f"-{mode}"
    run_dir = RUNS_DIR / rid
    run_dir.mkdir(parents=True)
    write_meta(
        run_dir, id=rid, label=label, mode=mode, args=args, env=env,
        status="starting", started=datetime.now().isoformat(timespec="seconds"),
    )
    flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW
    subprocess.Popen(
        [sys.executable, str(ROOT / "dashboard" / "job.py"), str(run_dir)],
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
                    "Module": nice(sp.get("file", fname).removesuffix(".spec.ts")),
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
            stem = sp.get("file", fname).removesuffix(".spec.ts")
            tags = sorted({*sp.get("tags", []), *[x[1:] for x in re.findall(r"@\w+", sp["title"])]})
            rows.append({
                "Module": nice(stem),
                "Group": " › ".join(here),
                "Test case": re.sub(r"\s*@\w+", "", sp["title"]).strip(),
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

tab_run, tab_reports, tab_catalog = st.tabs(["▶ Run tests", "📊 Reports", "📋 Test catalog"])

# ----------------------------------------------------------------------------- run tab
with tab_run:
    active = active_run()
    left, right = st.columns([5, 6], gap="large")

    with left:
        st.subheader("What do you want to run?")
        mode = st.radio("Run type", list(MODES), format_func=MODES.get, label_visibility="collapsed")

        specs = available_specs()
        modules: list[str] = []
        if mode == "modules":
            modules = st.multiselect("Modules", list(specs), placeholder="Choose one or more modules")

        c1, c2 = st.columns(2)
        browser = c1.selectbox("Browser", ["chromium", "firefox", "webkit"])
        retries = c2.selectbox("Retries on failure", [0, 1, 2], index=1)

        include_send = False
        if mode in ("payments", "full"):
            include_send = st.checkbox("Include the live payment send (case 5)")
            if include_send:
                st.warning(
                    "This sends a REAL $1.00 payment request to test patient 'Allen Allowed' on practice 4-1 "
                    "and adds a pending row to `mobile_payment_request`. My database access is read-only, so "
                    "someone with write access has to clean those rows up.",
                    icon="⚠️",
                )
                include_send = st.checkbox("I understand - send it", key="confirm_send")

        invalid = mode == "modules" and not modules
        args, env = build_args(mode, modules, browser, retries, include_send) if not invalid else ([], {})
        if mode == "full" and not invalid:
            st.caption("Full regression takes about 3.5 hours on Chromium. It can be left running.")
        if args:
            st.code("npx playwright test " + " ".join(args), language="bash")

        if st.button("▶ Start run", type="primary", disabled=bool(active) or invalid, use_container_width=True):
            label = {"smoke": "SDP Smoke Test Report", "sanity": "SDP Sanity Test Report",
                     "tabs_api": "SDP Pages, Tabs & API Report", "payments": "SDP Payments (RCM) Test Report",
                     "modules": "SDP Module Test Report", "full": "SDP Regression Test Report"}[mode]
            start_run(label, mode, args, env)
            st.rerun()
        if active:
            st.caption("A run is already in progress - wait for it to finish, or stop it on the right.")

    with right:
        st.subheader("Current run")

        @st.fragment(run_every=3)
        def live_panel():
            run = active_run()
            if not run:
                if st.session_state.pop("was_running", False):
                    st.rerun()  # run just finished: refresh the whole page so reports appear
                last = next(iter(list_runs()), None)
                if last:
                    s = last.get("summary") or {}
                    st.write(f"Last run: **{last['label']}** - {last['status']}")
                    if s:
                        a, b, c, d = st.columns(4)
                        a.metric("Passed", s["passed"]); b.metric("Failed", s["failed"])
                        c.metric("Flaky", s["flaky"]); d.metric("Skipped", s["skipped"])
                    st.caption("Open the **Reports** tab for the full case list, the web report and the PDF.")
                else:
                    st.caption("No runs yet. Choose what to run on the left and press **Start run**.")
                return
            st.session_state["was_running"] = True
            done, total, tail = log_progress(run["dir"])
            started = datetime.fromisoformat(run["started"])
            st.write(f"**{run['label']}** - {browser_of(run)} - started {started:%H:%M:%S}, "
                     f"running for {fmt_dur((datetime.now() - started).total_seconds() * 1000)}")
            if total:
                st.progress(min(done / total, 1.0), text=f"about {min(done, total)} of {total} tests finished "
                                                          "(retries make the count approximate)")
            else:
                st.progress(0.0, text="starting Playwright...")
            st.code(tail or "waiting for output...", language="text")
            if st.button("⏹ Stop this run", type="secondary"):
                stop_run(run)
                st.rerun()

        def browser_of(run: dict) -> str:
            return next((a.split("=", 1)[1] for a in run.get("args", []) if a.startswith("--project=")), "chromium")

        live_panel()

# ----------------------------------------------------------------------------- reports tab
with tab_reports:
    runs = list_runs()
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
                "Duration": fmt_dur(s["duration_ms"]) if s else "",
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
