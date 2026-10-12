import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * AgentManagementPage - Page object for the SDP "Agent Management" page.
 *
 * Route: /agent-management (sidebar -> Growth & Acquisition). Heading is
 * "Agent Management" (h1).
 *
 * Layout: header + subtitle, three view tabs (Recurring Agents / One-Time Agents
 * / Agent Insights), an Active/Inactive status filter, an agents table (Agent
 * Name, Agent Type, Created Date, Message Type, Status, Last Run Date, Next
 * Reachout, Details) with pagination. The "Agent Insights" tab shows metric cards
 * (Agents Created, Active Agents, Emails Sent, Texts Sent, Open Rate, Book Rate,
 * Adjusted Production).
 *
 * SAFETY: Read-only. The suite switches tabs/filters and may open a row's
 * read-only "Details" view, but NEVER edits, activates/deactivates, or deletes an
 * agent. Counts vary — tests assert structure/labels, not numbers.
 */
export class AgentManagementPage extends BasePage {
  static readonly ROUTE = '/agent-management';

  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly aiCockpitButton: Locator;

  // View tabs
  readonly recurringAgentsTab: Locator;
  readonly oneTimeAgentsTab: Locator;
  readonly agentInsightsTab: Locator;

  // Status filter
  readonly activeFilter: Locator;
  readonly inactiveFilter: Locator;

  // Table
  readonly agentsTable: Locator;
  readonly detailsButtons: Locator;

  static readonly TABLE_COLUMNS = [
    'Agent Name',
    'Agent',
    'Created Date',
    'Message Type',
    'Status',
    'Last Run Date',
    'Next Reachout',
  ];

  static readonly INSIGHTS_CARDS = [
    'Agents Created',
    'Active Agents',
    'Emails Sent',
    'Texts Sent',
    'Open Rate',
    'Book Rate',
    'Adjusted Production',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Agent Management', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.recurringAgentsTab = page.getByRole('button', { name: 'Recurring Agents' });
    this.oneTimeAgentsTab = page.getByRole('button', { name: 'One-Time Agents' });
    this.agentInsightsTab = page.getByRole('button', { name: 'Agent Insights' });

    this.activeFilter = page.getByRole('button', { name: 'Active', exact: true });
    this.inactiveFilter = page.getByRole('button', { name: 'Inactive', exact: true });

    this.agentsTable = page.getByRole('table').first();
    this.detailsButtons = page.getByRole('button', { name: /Details|View details/i });
  }

  async goto() {
    await this.navigate(AgentManagementPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  async openTab(tab: 'Recurring Agents' | 'One-Time Agents' | 'Agent Insights') {
    await this.page
      .getByRole('button', { name: tab, exact: true })
      .click({ force: true })
      .catch(() => {});
    await this.page.waitForTimeout(500);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click({ force: true }).catch(() => {});
    await this.page.waitForLoadState('domcontentloaded');
  }
}
