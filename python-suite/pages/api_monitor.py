"""ApiMonitor - records every SDP API call a page makes (sdp.sikkasoft.com/api,
api.sikkasoft.com, ds.sikkasoft.com) with its status and duration, so a test
can assert that nothing returned an error while it loaded a page or clicked
through its tabs.

Python port of utils/apiMonitor.ts.

Passive: it only listens. It never sends, modifies or blocks a request.
"""
from __future__ import annotations

import re
import time
from dataclasses import dataclass, field

from playwright.sync_api import Page, Request

API_RE = re.compile(r"(sdp\.sikkasoft\.com/api|api\.sikkasoft\.com|ds\.sikkasoft\.com)")


@dataclass
class ApiCall:
    step: str
    method: str
    url: str  # host + path, query string removed
    status: int  # 0 = request failed before a response
    ms: float


@dataclass
class _EndpointRow:
    endpoint: str
    calls: int = 0
    statuses: list[int] = field(default_factory=list)
    slowest_ms: float = 0.0


class ApiMonitor:
    def __init__(self, page: Page):
        self.calls: list[ApiCall] = []
        # Label of the UI step currently running, stamped onto each call.
        self.step = "page load"
        self._started: dict[Request, float] = {}

        page.on("request", self._on_request)
        page.on("response", self._on_response)
        page.on("requestfailed", self._on_request_failed)

    def _on_request(self, request: Request) -> None:
        if API_RE.search(request.url):
            self._started[request] = time.monotonic()

    def _on_response(self, response) -> None:
        request = response.request
        if not API_RE.search(request.url):
            return
        started = self._started.get(request, time.monotonic())
        self.calls.append(
            ApiCall(
                step=self.step,
                method=request.method,
                url=self.clean(request.url),
                status=response.status,
                ms=(time.monotonic() - started) * 1000,
            )
        )

    def _on_request_failed(self, request: Request) -> None:
        if not API_RE.search(request.url):
            return
        failure = request.failure
        error_text = (failure or {}).get("errorText", "") if isinstance(failure, dict) else (failure or "")
        # Navigations/refetches cancelled by the app are not API failures.
        if re.search("ERR_ABORTED", str(error_text), re.IGNORECASE):
            return
        started = self._started.get(request, time.monotonic())
        self.calls.append(
            ApiCall(
                step=self.step,
                method=request.method,
                url=self.clean(request.url),
                status=0,
                ms=(time.monotonic() - started) * 1000,
            )
        )

    @staticmethod
    def clean(url: str) -> str:
        url = re.sub(r"^https?://", "", url)
        return re.sub(r"\?.*$", "", url)

    def failures(self) -> list[ApiCall]:
        """Calls that returned >= 400 or failed outright."""
        return [c for c in self.calls if c.status == 0 or c.status >= 400]

    def inventory(self) -> list[dict]:
        """One row per distinct endpoint with its worst status and slowest time."""
        rows: dict[str, _EndpointRow] = {}
        for c in self.calls:
            key = f"{c.method} {c.url}"
            row = rows.setdefault(key, _EndpointRow(endpoint=key))
            row.calls += 1
            if c.status not in row.statuses:
                row.statuses.append(c.status)
            row.slowest_ms = max(row.slowest_ms, c.ms)

        def bad(s: int) -> bool:
            return s == 0 or s >= 400

        result = []
        for row in rows.values():
            worst = 0
            for i, status in enumerate(row.statuses):
                if i == 0:
                    worst = status
                elif bad(status) and not bad(worst):
                    worst = status
            result.append(
                {
                    "endpoint": row.endpoint,
                    "calls": row.calls,
                    "worstStatus": worst,
                    "slowestMs": row.slowest_ms,
                }
            )
        return sorted(result, key=lambda r: r["endpoint"])
