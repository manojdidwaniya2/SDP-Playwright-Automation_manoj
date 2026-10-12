# Claims — Regression Test Cases

**Page:** Claims (`/claims`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/claims.spec.ts`
**Page object:** `pages/ClaimsPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope

All cases are **read-only and non-destructive**:

- The **Export claim** download is **never triggered**.
- No claim is ever **processed or submitted**.
- **Configure** navigates to `/settings`; the test asserts the URL change and
  **changes no settings**.
- Switching tabs, opening How to Setup, and typing in the search box only affect
  what is displayed.
- Claim counts and dollar amounts vary, so tests assert **structure and labels**
  (and the empty-state), not numeric values.

## Case list

### Group A — Access & Page Load
| ID | Title | Expectation |
|----|-------|-------------|
| A1 | Authenticated user reaches Claims | URL `/claims`, heading "Claims" |
| A2 | Unauthenticated access redirects to login | Logged-out visit redirects to `/login` |
| A3 | Subtitle context line present | Practice / Location / Data refreshed / Refresh Interval line visible |

### Group B — Header
| ID | Title | Expectation |
|----|-------|-------------|
| B1 | Page heading | "Claims" |
| B2 | How to Setup button | Visible and enabled |
| B3 | Configure button | Visible and enabled |

### Group C — Tabs
| ID | Title | Expectation |
|----|-------|-------------|
| C1 | "Ready to Process" tab | Present |
| C2 | "Processed" tab | Present |
| C3 | Switch to Processed | Activates the tab and keeps the page stable |

### Group D — Toolbar / filters
| ID | Title | Expectation |
|----|-------|-------------|
| D1 | Date-range control | Present |
| D2 | Search input | Present and editable (type + clear) |
| D3 | Expand All | Present when the list renders; else no-claims state confirmed |
| D4 | Export claim button | Present; download **not triggered** |

### Group E — Results region
| ID | Title | Expectation |
|----|-------|-------------|
| E1 | Results region renders | A claims list or an empty-state ("No claims found") |
| E2 | Empty-state references practice | When no claims, message names the practice (skips if claims exist) |

### Group F — How to Setup modal
| ID | Title | Expectation |
|----|-------|-------------|
| F1 | Open | "Claims — How to Setup" modal opens |
| F2 | Close | Closes back to the page |

### Group G — Configure navigation
| ID | Title | Expectation |
|----|-------|-------------|
| G1 | Configure → Settings | Navigates to `/settings`; no settings changed |

### Group H — Navigation
| ID | Title | Expectation |
|----|-------|-------------|
| H1 | AI Cockpit button | Navigates to the AI Cockpit route |

## Notes

- **"Show Summary"** and **"Expand All"** are conditional toolbar controls that
  appear depending on data/render state. On the no-claims demo they may be
  absent; the suite handles this tolerantly rather than hard-asserting presence.
- The demo practice currently has **0 claims** for the default date range, so the
  Results region shows an empty-state and E2 is skipped.
