# Payments (RCM) — Regression Test Cases

**Page:** Payments (RCM) (`/payments`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/payments.spec.ts`
**Page object:** `pages/PaymentsPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope — HIGH SENSITIVITY

This is a live **payment-collection** page. All cases are strictly **read-only
and non-destructive**:

- The payment-method buttons (**ACH / Bank Transfer**, **Payment Plan**,
  **Text2Pay / Email2Pay**) are asserted for presence only — **never clicked**.
- **Preview** and **AR Bulk Payment Request** are asserted for presence only —
  **never clicked** (AR Bulk sends real payment requests to patients).
- The **Amount Due** field is **never typed into** (it is disabled until a
  patient is selected anyway).
- The **patient search** field is read-only (opens a picker), so the test asserts
  presence + `readonly` rather than typing.
- **Configure** navigates to `/settings`; the test asserts the URL change and
  **changes no settings**.
- Dollar values and counts vary daily, so tests assert **structure and labels**,
  not amounts.

## Case list

### Group A — Access & Page Load
| ID | Title | Expectation |
|----|-------|-------------|
| A1 | Authenticated user reaches Payments (RCM) | URL `/payments`, heading "Payments (RCM)" |
| A2 | Unauthenticated access redirects to login | Logged-out visit redirects to `/login` |
| A3 | Subtitle context line present | Practice / Location / Data refreshed / Refresh Interval line visible |

### Group B — Header
| ID | Title | Expectation |
|----|-------|-------------|
| B1 | Page heading | "Payments (RCM)" |
| B2 | How to Setup button | Visible and enabled |
| B3 | Configure button | Visible and enabled |

### Group C — AR Balance filter
| ID | Title | Expectation |
|----|-------|-------------|
| C1 | AR Balance combobox | Present |
| C2 | Options + stability | All Patients, Last 6/12/18/24 months; selecting keeps page stable |

### Group D — KPI Stat Cards
| ID | Card | Expectation |
|----|------|-------------|
| D1 | Payments Today | Present + "transactions" sub-label |
| D2 | Total A/R | Present + "in 30 days" sub-label |
| D3 | Payment Plans Active | Present + "remaining" sub-label |

### Group E — Checkout: Patient Balance Collection
| ID | Title | Expectation |
|----|-------|-------------|
| E1 | Panel heading | "Checkout: Patient Balance Collection" visible |
| E2 | Patient search | Visible and `readonly` (opens picker) |
| E3 | Patient detail labels | Patient / DOB / Email / Cell / Provider present |
| E4 | Amount Due input | Present and **disabled** until a patient is selected |
| E5 | Payment Method buttons | Card **disabled**; ACH / Payment Plan / Text2Pay present (**not clicked**) |

### Group F — RCM Operations (safety)
| ID | Title | Expectation |
|----|-------|-------------|
| F1 | Headings | "RCM Operations" + "A/R Aging" present |
| F2 | Preview | Present; **not clicked** |
| F3 | AR Bulk Payment Request | Present; **not clicked** (never sends requests) |

### Group G — Transactions modal
| ID | Title | Expectation |
|----|-------|-------------|
| G1 | Open | "View All Transactions" opens "Reporting - Transaction History" modal |
| G2 | Close | Modal closes back to the page |

### Group H — How to Setup modal
| ID | Title | Expectation |
|----|-------|-------------|
| H1 | Open | "Payments (RCM) — How to Setup" modal opens |
| H2 | Close | Closes back to the page |

### Group I — Configure navigation
| ID | Title | Expectation |
|----|-------|-------------|
| I1 | Configure → Settings | Navigates to `/settings`; no settings changed |

### Group J — Navigation
| ID | Title | Expectation |
|----|-------|-------------|
| J1 | AI Cockpit button | Navigates to the AI Cockpit route |

## Notes

- The **Card (Swipe/Chip/Tap)** method is disabled on the demo (no reader
  attached); the other methods are enabled but intentionally never exercised.
- The demo practice shows **$0.00 payments today** and **0 active payment plans**;
  tests assert the card structure/labels rather than these values.
