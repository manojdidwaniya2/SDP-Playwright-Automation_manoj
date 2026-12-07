/**
 * pageTabs - the tabs / view toggles on each post-login page, surveyed live on
 * sdp.sikkasoft.com. Used by the smoke suite to click through every one and check
 * that the page and its APIs still respond.
 *
 * Only VIEW switches are listed. These are deliberately NOT clicked:
 *   - Patients Now "OFF" toggles (they look like automation switches)
 *   - AI Cockpit safety-ladder rungs / driving modes (change practice behaviour)
 *   - any Run / Send / Save / Export / Verify action
 */
export interface TabDef {
  /** Accessible text of the tab/toggle (string = exact match, RegExp = pattern). */
  label: string | RegExp;
  /** Where to look: a role=tab, a plain button, or a Settings category button. */
  kind?: 'tab-or-button' | 'settings-category';
}

export interface PageTabsDef {
  name: string;
  route: string;
  tabs: TabDef[];
}

const t = (label: string | RegExp): TabDef => ({ label });

export const PAGE_TABS: PageTabsDef[] = [
  { name: 'AI Cockpit', route: '/ai-cockpit', tabs: [] },
  {
    name: 'Morning Huddle',
    route: '/morning-report',
    tabs: [t('Month To Date'), t('Week To Date'), t('Last Working Day')],
  },
  {
    name: 'Smart Scheduling',
    route: '/scheduling',
    tabs: [t('By Provider'), t('By Operatory')],
  },
  { name: 'Patients Now', route: '/patients', tabs: [] },
  { name: 'Treatment Plans', route: '/treatment', tabs: [] },
  {
    name: 'AI Clinical Scribe',
    route: '/ai-clinical-scribe',
    tabs: [t('Week'), t('Month'), t('Today')],
  },
  { name: 'Insurance Verification', route: '/insurance', tabs: [] },
  {
    name: 'Claims',
    route: '/claims',
    tabs: [t('Processed'), t('Pre-Authorization'), t('Ready to Process')],
  },
  { name: 'Payments (RCM)', route: '/payments', tabs: [] },
  { name: 'Fee Optimization', route: '/fee-optimization', tabs: [] },
  {
    name: 'Voice Agent',
    route: '/voice-agent',
    tabs: [
      t(/^Inbound: Confirmations/),
      t(/^Today's Outbound Calls/),
      t(/^Outbound: Confirmations/),
    ],
  },
  {
    name: 'Inbox',
    route: '/inbox',
    tabs: [
      t('Appointment Requests'),
      t('Done'),
      t('Confirmed'),
      t(/^Reschedule Requested/),
      t(/^Declined/),
      t('Pending'),
      t('Booking Page Requests'),
      t('Reminder Confirmations'),
      t('Eligibility Tasks'),
      t('Payment Requests'),
      t('Patient Intake'),
      t('Sent'),
      t('Received'),
    ],
  },
  {
    name: 'Patient Intake',
    route: '/intake-form-controller',
    tabs: [
      t('Custom Agent'),
      t('Search Patient'),
      t('Existing Patients Filled Forms'),
      t('New Patients Filled Forms'),
      t('Template Library'),
      t('Smart Agent'),
    ],
  },
  {
    name: 'Reputation Management',
    route: '/reputation-management',
    tabs: [
      t('Review Inbox'),
      t('Dashboard'),
      t('By Ratings'),
      t('By Sentiments'),
      t('Keywords'),
      t('Complaint Topics'),
    ],
  },
  {
    name: 'Agent Management',
    route: '/agent-management',
    tabs: [
      t('One-Time Agents'),
      t('Agent Insights'),
      t('Recurring Agents'),
      t('Inactive'),
      t('Active'),
    ],
  },
  { name: 'Growth Console', route: '/growth-console', tabs: [] },
  {
    name: 'ROI Report',
    route: '/roi-report',
    // The Daily view was removed; the report is now Weekly / Monthly only.
    tabs: [t('Monthly'), t('Weekly')],
  },
  {
    // Redesigned (confirmed via a live CI/local run on 2026-12-07): the old 8-tab
    // layout (Awaiting Patient/Done/Confirmed/Cancelled/Pending look like they
    // belonged to a since-removed booking-requests sub-view) is gone. The page
    // is now a 4-tab Dashboard/Analytics/Website/Booking layout.
    name: 'Website Builder',
    route: '/website-builder',
    tabs: [t('Dashboard'), t(/^Analytics/), t('Website'), t('Booking')],
  },
  {
    name: 'Settings',
    route: '/settings',
    tabs: [
      'Insurance Verification',
      'Fee Optimization',
      'Payments (RCM)',
      'OTC Payments Mapping',
      'Users & roles',
      'Voice Agent',
      'Campaign Templates',
      'Application Settings',
      'Claim Enrollments',
      'Write-back Controls',
      'Reputation',
      'HMO-PPO',
      'ROI Report',
      'Practice Profile',
    ].map((label): TabDef => ({ label, kind: 'settings-category' })),
  },
];
