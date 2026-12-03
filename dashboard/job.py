"""Runs ONE Playwright job for the dashboard, in its own process.

    python dashboard/job.py <run_dir>

It reads <run_dir>/meta.json (written by the dashboard), runs `npx playwright test ...`
with the arguments stored there, streams output to <run_dir>/log.txt, then builds the
formatted HTML + PDF report from the JSON results. Because it is a separate process, a run
keeps going if the dashboard page is refreshed or closed.

Arguments come only from allow-listed values the dashboard builds (spec file names,
browser name, retries, a fixed tag). No shell is used.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def main(run_dir_arg: str) -> int:
    run_dir = Path(run_dir_arg)
    meta_path = run_dir / "meta.json"
    meta = json.loads(meta_path.read_text("utf-8"))

    def save(**changes) -> None:
        # Re-read first so a "stopped" status set by the dashboard is never overwritten.
        try:
            current = json.loads(meta_path.read_text("utf-8"))
        except Exception:
            current = meta
        if current.get("status") == "stopped" and changes.get("status") not in (None, "stopped"):
            changes.pop("status")
        current.update(changes)
        meta.update(current)
        meta_path.write_text(json.dumps(current, indent=2), "utf-8")

    results = run_dir / "results.json"
    pw_html = run_dir / "playwright-html"

    env = os.environ.copy()
    env.update(meta.get("env", {}))
    env.update(
        {
            "PLAYWRIGHT_JSON_OUTPUT_FILE": str(results),
            "PLAYWRIGHT_HTML_OUTPUT_DIR": str(pw_html),
            "PLAYWRIGHT_HTML_REPORT": str(pw_html),
            "PLAYWRIGHT_HTML_OPEN": "never",  # never start the report server
            "FORCE_COLOR": "0",
            "REPORT_TITLE": meta.get("label", "SDP Test Report"),
        }
    )

    npx = shutil.which("npx.cmd") or shutil.which("npx")
    if not npx:
        save(status="error", error="npx was not found on PATH", finished=now())
        return 1

    cmd = [npx, "playwright", "test", *meta["args"], "--reporter=list,json,html"]
    save(status="running", job_pid=os.getpid(), command=" ".join(["npx", "playwright", "test", *meta["args"]]))

    with open(run_dir / "log.txt", "w", encoding="utf-8", errors="replace") as log:
        proc = subprocess.Popen(cmd, cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT)
        save(pw_pid=proc.pid)
        code = proc.wait()

    summary = None
    report_ok = False
    if results.exists():
        try:
            stats = json.loads(results.read_text("utf-8")).get("stats", {})
            summary = {
                "passed": stats.get("expected", 0),
                "failed": stats.get("unexpected", 0),
                "flaky": stats.get("flaky", 0),
                "skipped": stats.get("skipped", 0),
                "duration_ms": stats.get("duration", 0),
            }
        except Exception:
            summary = None
        node = shutil.which("node")
        if node:
            gen = subprocess.run(
                [node, str(ROOT / "scripts" / "gen-regression-report.mjs"), str(results), str(run_dir / "report")],
                cwd=ROOT,
                env=env,
                capture_output=True,
                text=True,
            )
            report_ok = gen.returncode == 0
            (run_dir / "report-build.txt").write_text((gen.stdout or "") + (gen.stderr or ""), "utf-8")

    save(
        status="done" if results.exists() else "failed",
        exit_code=code,
        finished=now(),
        summary=summary,
        report_ok=report_ok,
    )

    # Full regression can optionally chain the security probes afterwards
    # (dashboard "Also run the security probes..." checkbox). Only ever set
    # when the dashboard already confirmed the target is a dev/preview host;
    # security_job.py's own requireDevHost() check is the real enforcement.
    if env.get("CHAIN_SECURITY_PROBES") == "1" and meta.get("status") != "stopped":
        chained_dir = run_dir.parent / (run_dir.name + "-security")
        chained_dir.mkdir(exist_ok=True)
        chained_env = {k: v for k, v in meta.get("env", {}).items() if k != "CHAIN_SECURITY_PROBES"}
        chained_meta = {
            "id": chained_dir.name, "label": "Security Probes (chained after full regression)",
            "mode": "security", "modules": ["payments", "inbox", "patient-intake"], "env": chained_env,
            "status": "starting", "started": now(), "chained_from": meta.get("id"),
        }
        (chained_dir / "meta.json").write_text(json.dumps(chained_meta, indent=2), "utf-8")
        subprocess.Popen(
            [sys.executable, str(ROOT / "dashboard" / "security_job.py"), str(chained_dir)],
            cwd=ROOT, creationflags=subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL, close_fds=True,
        )

    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
