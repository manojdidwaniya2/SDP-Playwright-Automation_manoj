# Website Builder — Regression Test Cases

**Page:** Website Builder (`/website-builder`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/website-builder.spec.ts`
**Page object:** `pages/WebsiteBuilderPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Context

The page is organized by a **tablist (Dashboard / Website)** rather than an h1.

- **Dashboard tab:** a practice banner ("amazing dental - 3" + published-address
  note + "Edit website"), a "Take bookings from your site" card with an
  "Add booking page" button, and a "Payment Page" (Coming soon) card.
- **Website tab:** a "Website Builder" heading, a "Template Gallery", and build
  actions ("Continue Edit Website", "Resume AI Build", per-template "Preview").

## Safety / scope

All cases are **read-only and non-destructive**:

- The suite NEVER clicks "Edit website", "Add booking page", "Continue Edit
  Website", "Resume AI Build", or "Preview" (these open/modify or publish the
  site builder).
- It only switches tabs and asserts structure.

## Case list (16 tests)

### A — Access & Page Load (3)
A1 authenticated load (anchored on Dashboard tab), A2 auth redirect, A3 practice banner.

### B — Tabs (3)
B1 Dashboard tab, B2 Website tab, B3 tab-switch stability.

### C — Dashboard tab content (3)
C1 practice banner, C2 "Take bookings from your site" card, C3 "Payment Page" (Coming soon) card.

### D — Website tab content (3)
D1 Template Gallery, D2 Website Builder heading, D3 template Preview actions present.

### E — Safety (3)
E1 Edit website (not clicked), E2 Add booking page (not clicked), E3 Website-tab
build actions present (not clicked).

### F — Navigation (1)
F1 AI Cockpit button navigates.

## Notes

- The practice has **no published website** on the demo ("No published address
  yet"); tests assert the dashboard/website structure, not a live URL.
- Payment Page is marked "Coming soon".
