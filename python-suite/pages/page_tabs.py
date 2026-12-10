"""page_tabs - the tabs / view toggles on each post-login page, surveyed live
on sdp.sikkasoft.com. Used by the smoke suite to click through every one and
check that the page and its APIs still respond.

Python port of pages/pageTabs.ts.

Only VIEW switches are listed. These are deliberately NOT clicked:
  - Patients Now "OFF" toggles (they look like automation switches)
  - AI Cockpit safety-ladder rungs / driving modes (change practice behaviour)
  - any Run / Send / Save / Export / Verify action
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Literal, Pattern, Union

LabelType = Union[str, Pattern[str]]
TabKind = Literal["tab-or-button", "settings-category"]


@dataclass
class TabDef:
    # Accessible text of the tab/toggle (str = prefix match, Pattern = regex).
    label: LabelType
    kind: TabKind = "tab-or-button"


@dataclass
class PageTabsDef:
    name: str
    route: str
    tabs: list[TabDef] = field(default_factory=list)


def _t(label: LabelType) -> TabDef:
    return TabDef(label=label)


def _settings_category(label: str) -> TabDef:
    return TabDef(label=label, kind="settings-category")


PAGE_TABS: list[PageTabsDef] = [
    PageTabsDef(name="AI Cockpit", route="/ai-cockpit", tabs=[]),
    PageTabsDef(
        name="Morning Huddle",
        route="/morning-report",
        tabs=[_t("Month To Date"), _t("Week To Date"), _t("Last Working Day")],
    ),
    PageTabsDef(
        name="Smart Scheduling",
        route="/scheduling",
        tabs=[_t("By Provider"), _t("By Operatory")],
    ),
    PageTabsDef(name="Patients Now", route="/patients", tabs=[]),
    PageTabsDef(name="Treatment Plans", route="/treatment", tabs=[]),
    PageTabsDef(
        name="AI Clinical Scribe",
        route="/ai-clinical-scribe",
        tabs=[_t("Week"), _t("Month"), _t("Today")],
    ),
    PageTabsDef(name="Insurance Verification", route="/insurance", tabs=[]),
    PageTabsDef(
        name="Claims",
        route="/claims",
        tabs=[_t("Processed"), _t("Pre-Authorization"), _t("Ready to Process")],
    ),
    PageTabsDef(name="Payments (RCM)", route="/payments", tabs=[]),
    PageTabsDef(name="Fee Optimization", route="/fee-optimization", tabs=[]),
    PageTabsDef(
        name="Voice Agent",
        route="/voice-agent",
        tabs=[
            _t(re.compile(r"^Inbound: Confirmations")),
            _t(re.compile(r"^Today's Outbound Calls")),
            _t(re.compile(r"^Outbound: Confirmations")),
        ],
    ),
    PageTabsDef(
        name="Inbox",
        route="/inbox",
        tabs=[
            _t("Appointment Requests"),
            _t("Done"),
            _t("Confirmed"),
            _t(re.compile(r"^Reschedule Requested")),
            _t(re.compile(r"^Declined")),
            _t("Pending"),
            _t("Booking Page Requests"),
            _t("Reminder Confirmations"),
            _t("Eligibility Tasks"),
            _t("Payment Requests"),
            _t("Patient Intake"),
            _t("Sent"),
            _t("Received"),
        ],
    ),
    PageTabsDef(
        name="Patient Intake",
        route="/intake-form-controller",
        tabs=[
            _t("Custom Agent"),
            _t("Search Patient"),
            _t("Existing Patients Filled Forms"),
            _t("New Patients Filled Forms"),
            _t("Template Library"),
            _t("Smart Agent"),
        ],
    ),
    PageTabsDef(
        name="Reputation Management",
        route="/reputation-management",
        tabs=[
            _t("Review Inbox"),
            _t("Dashboard"),
            _t("By Ratings"),
            _t("By Sentiments"),
            _t("Keywords"),
            _t("Complaint Topics"),
        ],
    ),
    PageTabsDef(
        name="Agent Management",
        route="/agent-management",
        tabs=[
            _t("One-Time Agents"),
            _t("Agent Insights"),
            _t("Recurring Agents"),
            _t("Inactive"),
            _t("Active"),
        ],
    ),
    PageTabsDef(name="Growth Console", route="/growth-console", tabs=[]),
    PageTabsDef(
        name="ROI Report",
        route="/roi-report",
        # The Daily view was removed; the report is now Weekly / Monthly only.
        tabs=[_t("Monthly"), _t("Weekly")],
    ),
    PageTabsDef(
        # Redesigned (confirmed live): the old 8-tab layout is gone. The page
        # is now a 4-tab Dashboard/Analytics/Website/Booking layout.
        name="Website Builder",
        route="/website-builder",
        tabs=[_t("Dashboard"), _t(re.compile(r"^Analytics")), _t("Website"), _t("Booking")],
    ),
    PageTabsDef(
        name="Settings",
        route="/settings",
        tabs=[
            _settings_category(label)
            for label in [
                "Insurance Verification",
                "Fee Optimization",
                "Payments (RCM)",
                "OTC Payments Mapping",
                "Users & roles",
                "Voice Agent",
                "Campaign Templates",
                "Application Settings",
                "Claim Enrollments",
                "Write-back Controls",
                "Reputation",
                "HMO-PPO",
                "ROI Report",
                "Practice Profile",
            ]
        ],
    ),
]
