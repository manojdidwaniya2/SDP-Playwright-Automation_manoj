/**
 * Data-driven map of the SDP post-login pages reachable from the Manual Drive
 * sidebar (plus the AI Cockpit landing page).
 *
 * Each entry captures:
 *  - route:       the SPA path
 *  - name:        human-readable page name (matches the report/case list)
 *  - navText:     the sidebar link text used to reach it (undefined for
 *                 AI Cockpit, which is not a sidebar link)
 *  - identifier:  a stable piece of visible text that proves the page rendered
 *  - hasTable:    whether the page renders at least one <table> (spot check)
 *
 * Identifiers are matched as visible text (getByText) rather than by heading
 * level, because several pages use h2/h3 or plain text for their title.
 */
export interface SidebarPageDef {
  route: string;
  name: string;
  navText?: string;
  identifier: string;
  hasTable?: boolean;
}

export const SIDEBAR_PAGES: SidebarPageDef[] = [
  {
    route: '/ai-cockpit',
    name: 'AI Cockpit',
    // Cockpit redesign: the page heading is now "Live Atlas" (the old
    // "Your Driving Mode" section no longer exists).
    identifier: 'Live Atlas',
  },
  {
    route: '/morning-report',
    name: 'Morning Huddle',
    navText: 'Morning Huddle',
    identifier: 'Morning Huddle',
    hasTable: true,
  },
  {
    route: '/scheduling',
    name: 'Smart Scheduling',
    navText: 'Smart Scheduling',
    identifier: 'Smart Scheduling',
  },
  {
    route: '/patients',
    name: 'Patients Now',
    navText: 'Patients Now',
    identifier: 'Patients Now',
    hasTable: true,
  },
  {
    route: '/treatment',
    name: 'Treatment Plans',
    navText: 'Treatment Plans',
    identifier: 'Treatment Plan Analysis',
  },
  {
    route: '/insurance',
    name: 'Insurance Verification',
    navText: 'Insurance Verification',
    identifier: 'Insurance Verification',
  },
  {
    route: '/claims',
    name: 'Claims',
    navText: 'Claims',
    identifier: 'Claims',
  },
  {
    route: '/payments',
    name: 'Payments (RCM)',
    navText: 'Payments (RCM)',
    identifier: 'Payments (RCM)',
  },
  {
    route: '/fee-optimization',
    name: 'Fee Optimization',
    navText: 'Fee Optimization',
    identifier: 'Fee Optimization',
    hasTable: true,
  },
  {
    route: '/voice-agent',
    name: 'Voice Agent',
    navText: 'Voice Agent',
    identifier: 'AI Voice Agent (Call Center)',
    hasTable: true,
  },
  {
    route: '/inbox',
    name: 'Inbox',
    navText: 'Inbox',
    identifier: 'Inbox',
  },
  {
    route: '/reputation-management',
    name: 'Reputation Management',
    navText: 'Reputation Management',
    identifier: 'Reputation Management',
  },
  {
    route: '/agent-management',
    name: 'Agent Management',
    navText: 'Agent Management',
    identifier: 'Agent Management',
    hasTable: true,
  },
  {
    route: '/growth-console',
    name: 'Growth Console',
    navText: 'Growth Console',
    identifier: 'Growth Console',
  },
  {
    route: '/roi-report',
    name: 'ROI Report',
    navText: 'ROI Report',
    identifier: 'ROI Report',
  },
  {
    route: '/website-builder',
    name: 'Website Builder',
    navText: 'Website Builder',
    identifier: 'Website Builder',
  },
  {
    route: '/settings',
    name: 'Settings',
    navText: 'Settings',
    identifier: 'Settings',
  },
];
