# Reputation Management — Regression Test Cases

**Page:** Reputation Management (`/reputation-management`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/reputation-management.spec.ts`
**Page object:** `pages/ReputationManagementPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope

All cases are **read-only and non-destructive**:

- **Create Business** is asserted for presence only — **never clicked** (it
  creates a business profile for the practice so reviews can be collected).
- The suite **never responds to a review** in the Review Inbox.
- Switching tabs, changing filters, and toggling chart views only affect what is
  displayed.
- Ratings/counts are demo data — tests assert structure/labels, not values.

## Case list (29 tests)

### A — Access & Page Load (3)
A1 authenticated load, A2 auth redirect, A3 subtitle.

### B — Header (3)
B1 heading "Reputation Management", B2 "Demo" badge, B3 How it works enabled.

### C — KPI Stat Cards (6)
Average Rating, Reviews, Response Rate, Avg Response Time, 4+ Star Reviews,
Negative Backlog.

### D — Tabs (4)
D1 Dashboard, D2 Review Inbox, D3 switch to Review Inbox, D4 switch back to Dashboard.

### E — Filters (2)
E1 Period filter (Last 12 Months), E2 Platform filter (All Platforms).

### F — Charts (3)
F1 Rating Trend, F2 Distribution by Platform, F3 Review Insights.

### G — Chart toggles (4)
G1 By Sentiments / By Ratings, G2 Complaint Topics / Keywords, G3 toggle By
Ratings stability, G4 toggle Keywords stability.

### H — Safety (1)
H1 Create Business present, **never clicked**.

### I — How it works modal (2)
I1 opens "How Reputation Management works", I2 closes back.

### J — Navigation (1)
J1 AI Cockpit button navigates.

## Notes

- The page carries a **"Demo"** badge and shows seeded demo data (Average Rating
  4.3, 533 reviews, etc.). Tests assert the card labels and chart headings rather
  than the demo numbers.
- The subscription block exposes Master ID / Cust ID / Practice ID and the
  **Create Business** CTA; the suite leaves the profile uncreated.
