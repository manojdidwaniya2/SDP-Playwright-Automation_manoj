"""Data-driven map of the SDP post-login pages reachable from the Manual Drive
sidebar (plus the AI Cockpit landing page).

Python port of pages/sidebarPages.ts. A plain list of dicts here, since the
TypeScript original is pure data (an array of objects), not a class.

Each entry captures:
    route:      the SPA path
    name:       human-readable page name (matches the report/case list)
    nav_text:   the sidebar link text used to reach it (None for AI Cockpit,
                which is not a sidebar link)
    identifier: a stable piece of visible text that proves the page rendered
    has_table:  whether the page renders at least one <table> (spot check)
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class SidebarPageDef:
    route: str
    name: str
    identifier: str
    nav_text: str | None = None
    has_table: bool = False


SIDEBAR_PAGES: list[SidebarPageDef] = [
    SidebarPageDef(
        route="/ai-cockpit",
        name="AI Cockpit",
        # Cockpit redesign: the page heading is now "Live Atlas" (the old
        # "Your Driving Mode" section no longer exists).
        identifier="Live Atlas",
    ),
    SidebarPageDef(
        route="/morning-report",
        name="Morning Huddle",
        nav_text="Morning Huddle",
        identifier="Morning Huddle",
        has_table=True,
    ),
    SidebarPageDef(
        route="/scheduling",
        name="Smart Scheduling",
        nav_text="Smart Scheduling",
        identifier="Smart Scheduling",
    ),
    SidebarPageDef(
        route="/patients",
        name="Patients Now",
        nav_text="Patients Now",
        identifier="Patients Now",
        has_table=True,
    ),
    SidebarPageDef(
        route="/treatment",
        name="Treatment Plans",
        nav_text="Treatment Plans",
        identifier="Treatment Plan Analysis",
    ),
    SidebarPageDef(
        route="/insurance",
        name="Insurance Verification",
        nav_text="Insurance Verification",
        identifier="Insurance Verification",
    ),
    SidebarPageDef(
        route="/claims",
        name="Claims",
        nav_text="Claims",
        identifier="Claims",
    ),
    SidebarPageDef(
        route="/payments",
        name="Payments (RCM)",
        nav_text="Payments (RCM)",
        identifier="Payments (RCM)",
    ),
    SidebarPageDef(
        route="/fee-optimization",
        name="Fee Optimization",
        nav_text="Fee Optimization",
        identifier="Fee Optimization",
        has_table=True,
    ),
    SidebarPageDef(
        route="/voice-agent",
        name="Voice Agent",
        nav_text="Voice Agent",
        identifier="AI Voice Agent (Call Center)",
        has_table=True,
    ),
    SidebarPageDef(
        route="/inbox",
        name="Inbox",
        nav_text="Inbox",
        identifier="Inbox",
    ),
    SidebarPageDef(
        route="/reputation-management",
        name="Reputation Management",
        nav_text="Reputation Management",
        identifier="Reputation Management",
    ),
    SidebarPageDef(
        route="/agent-management",
        name="Agent Management",
        nav_text="Agent Management",
        identifier="Agent Management",
        has_table=True,
    ),
    SidebarPageDef(
        route="/growth-console",
        name="Growth Console",
        nav_text="Growth Console",
        identifier="Growth Console",
    ),
    SidebarPageDef(
        route="/roi-report",
        name="ROI Report",
        nav_text="ROI Report",
        identifier="ROI Report",
    ),
    SidebarPageDef(
        route="/website-builder",
        name="Website Builder",
        nav_text="Website Builder",
        identifier="Website Builder",
    ),
    SidebarPageDef(
        route="/settings",
        name="Settings",
        nav_text="Settings",
        identifier="Settings",
    ),
]
