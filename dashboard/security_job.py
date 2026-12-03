"""Runs the security probe scripts for the dashboard's Security probes tab, in their own process.

    python dashboard/security_job.py <run_dir>

Reads <run_dir>/meta.json (written by the dashboard or by job.py when chaining from a full
regression run) for which modules to probe and what env overrides (SEC_BASE_URL/SEC_USERNAME/
SEC_PASSWORD) to use, then runs each module's scripts/security-probe-<module>.mjs in turn,
streaming combined output to <run_dir>/log.txt and collecting each script's own
reports/security-probe-<module>.json (written by security-probe-lib.mjs's makeLogger) into
<run_dir>/findings.json.

Unlike job.py, this never calls npx playwright - these are plain Node scripts that tamper
signed API requests, not spec files. scripts/security-probe-lib.mjs's requireDevHost() is the
real enforcement: it refuses to run against anything that doesn't look like a dev/preview host
unless ALLOW_PROD_SECURITY_PROBE=1 is explicitly set, which the dashboard never sets.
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

MODULE_SCRIPTS = {
    "payments": "security-probe-payments.mjs",
    "inbox": "security-probe-inbox.mjs",
    "patient-intake": "security-probe-patient-intake.mjs",
}
MODULE_LABELS = {
    "payments": "Payments (RCM)",
    "inbox": "Inbox",
    "patient-intake": "Patient Intake Form",
}


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def main(run_dir_arg: str) -> int:
    run_dir = Path(run_dir_arg)
    meta_path = run_dir / "meta.json"
    meta = json.loads(meta_path.read_text("utf-8"))

    def save(**changes) -> None:
        try:
            current = json.loads(meta_path.read_text("utf-8"))
        except Exception:
            current = meta
        if current.get("status") == "stopped" and changes.get("status") not in (None, "stopped"):
            changes.pop("status")
        current.update(changes)
        meta.update(current)
        meta_path.write_text(json.dumps(current, indent=2), "utf-8")

    node = shutil.which("node")
    if not node:
        save(status="error", error="node was not found on PATH", finished=now())
        return 1

    modules: list[str] = meta.get("modules") or list(MODULE_SCRIPTS)
    env = os.environ.copy()
    env.update(meta.get("env", {}))
    env["FORCE_COLOR"] = "0"

    save(status="running", job_pid=os.getpid())

    all_findings: list[dict] = []
    per_module: dict[str, dict] = {}
    log_path = run_dir / "log.txt"
    with open(log_path, "w", encoding="utf-8", errors="replace") as log:
        for i, module in enumerate(modules, start=1):
            script = MODULE_SCRIPTS.get(module)
            if not script:
                log.write(f"\n[skip] unknown module '{module}'\n")
                continue
            label = MODULE_LABELS.get(module, module)
            log.write(f"\n{'=' * 70}\n[{i}/{len(modules)}] {label}  ({script})\n{'=' * 70}\n")
            log.flush()
            save(progress=f"{i - 1}/{len(modules)} - running {label}")
            proc = subprocess.Popen(
                [node, str(ROOT / "scripts" / script)], cwd=ROOT, env=env,
                stdout=log, stderr=subprocess.STDOUT,
            )
            save(pw_pid=proc.pid)
            code = proc.wait()
            log.write(f"\n[{label}] exit code {code}\n")

            report_json = ROOT / "reports" / f"security-probe-{module}.json"
            status = "error" if code not in (0,) else "done"
            findings: list[dict] = []
            if report_json.exists():
                try:
                    data = json.loads(report_json.read_text("utf-8"))
                    findings = data.get("findings", [])
                    status = "done"
                except Exception as exc:  # noqa: BLE001
                    log.write(f"[{label}] could not read {report_json.name}: {exc}\n")
            elif code == 2:
                status = "refused"  # requireDevHost()/missing-creds exit(2): not an error, a deliberate refusal
                log.write(f"[{label}] refused to run - see log above (likely target is not dev/preview, or no login set)\n")
            per_module[module] = {"label": label, "status": status, "exit_code": code, "findings": findings}
            all_findings.extend({**f, "module": label} for f in findings)

    save(
        status="done",
        finished=now(),
        per_module=per_module,
        summary={
            "modules_run": len(per_module),
            "findings": len(all_findings),
            "high_or_critical": sum(1 for f in all_findings if str(f.get("sev", "")).lower().startswith(("high", "critical"))),
            "refused": sum(1 for m in per_module.values() if m["status"] == "refused"),
        },
    )
    (run_dir / "findings.json").write_text(json.dumps(all_findings, indent=2), "utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
