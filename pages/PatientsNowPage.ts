import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * PatientsNowPage - Page object for the SDP "Patients Now" page.
 *
 * Route: /patients (sidebar -> Operations & Care -> Patients Now).
 *
 * Layout: header (How to Use), a pre-built Segment Library, a Results panel
 * (search + Add Patient Filter), a patient table with row checkboxes, and the
 * footer actions Preview / Export CSV / Run Agent.
 *
 * SAFETY: Read-only. Selecting a segment, toggling the filter panel, and
 * selecting a patient row only change what is displayed / enabled. The suite
 * verifies that selecting a patient ENABLES "Run Agent" but NEVER clicks it
 * (it would send a real outreach campaign), and never triggers the Export CSV
 * download.
 */
export class PatientsNowPage extends BasePage {
  static readonly ROUTE = '/patients';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly howToUseButton: Locator;
  readonly practiceName: Locator;
  readonly aiCockpitButton: Locator;

  // Segment Library
  readonly segmentLibraryHeading: Locator;

  // Results panel
  readonly resultsHeading: Locator;
  readonly searchInput: Locator;
  readonly addFilterButton: Locator;

  // Table
  readonly patientTable: Locator;
  readonly selectAllCheckbox: Locator;

  // Footer actions
  readonly previewButton: Locator;
  readonly exportCsvButton: Locator;
  readonly runAgentButton: Locator;

  // How to Use modal
  readonly howToUseHeading: Locator;
  readonly modalCloseButton: Locator;

  static readonly SEGMENTS = [
    'Re-activate Inactive Patients',
    'Remaining Insurance Benefits',
    'Follow-Up Due',
    'Perio Maintenance Due',
    'Adult Invisible Aligners Offer',
    'Refer Friends & Family',
    'Implant Offer',
    'Hygiene Recall Due',
    'Patient Going Inactive',
  ];

  static readonly TABLE_COLUMNS = [
    'Patient Name',
    'Email',
    'Cell',
    'Best Fit',
    'Last Reachout',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Patients Now', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.howToUseButton = page.getByRole('button', { name: 'How to Use' });
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.segmentLibraryHeading = page.getByRole('heading', {
      name: /Segment Library/i,
    });

    this.resultsHeading = page.getByRole('heading', { name: /^Results:/ });
    this.searchInput = page.getByPlaceholder('Search patient, email, phone...');
    this.addFilterButton = page.getByRole('button', { name: 'Add Patient Filter' });

    this.patientTable = page.locator('table').first();
    this.selectAllCheckbox = page.getByRole('checkbox', {
      name: 'Select all across all pages',
    });

    this.previewButton = page.getByRole('button', { name: 'Preview', exact: true });
    this.exportCsvButton = page.getByRole('button', { name: 'Export CSV' });
    this.runAgentButton = page.getByRole('button', { name: 'Run Agent' });

    this.howToUseHeading = page.getByRole('heading', { name: /Patients Now — How to Use/ });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');
  }

  /** Navigate directly to the Patients Now route. */
  async goto() {
    await this.navigate(PatientsNowPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /** Current "Results: …" heading text (reflects the selected segment). */
  async getResultsHeading(): Promise<string> {
    return (await this.resultsHeading.textContent())?.trim() ?? '';
  }

  /** Click a segment card by name (safe: only changes the Results view). */
  async selectSegment(name: string) {
    await this.page.getByText(name, { exact: true }).first().click();
    await this.page.waitForTimeout(600);
  }

  /**
   * Name of the first currently-selectable segment. Segment cards use the
   * class `segment-info`; an enabled one (patient count > 0) renders with a
   * pointer cursor, while empty segments are `not-allowed`. Which segments are
   * enabled varies day to day, so tests pick one dynamically. Returns null if
   * none are selectable.
   */
  async getFirstSelectableSegment(): Promise<string | null> {
    return await this.page.evaluate(() => {
      const names = [
        'Re-activate Inactive Patients',
        'Remaining Insurance Benefits',
        'Follow-Up Due',
        'Perio Maintenance Due',
        'Adult Invisible Aligners Offer',
        'Refer Friends & Family',
        'Implant Offer',
        'Hygiene Recall Due',
        'Patient Going Inactive',
      ];
      const cards = Array.from(document.querySelectorAll('.segment-info'));
      for (const card of cards) {
        if (getComputedStyle(card as Element).cursor !== 'pointer') continue;
        const text = (card.textContent || '').trim();
        const match = names.find((n) => text.startsWith(n));
        if (match) return match;
      }
      return null;
    });
  }

  /** Click a selectable `.segment-info` card by name (uses the card element). */
  async selectSegmentCard(name: string) {
    const card = this.page.locator('.segment-info', { hasText: name }).first();
    await card.click();
    await this.page.waitForTimeout(600);
  }

  /** Column header text of the patient table. */
  async getTableColumns(): Promise<string[]> {
    const headers = this.patientTable.locator('thead th');
    await headers.first().waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
    return await headers.allInnerTexts();
  }

  /** Number of patient rows currently rendered. */
  async getRowCount(): Promise<number> {
    return await this.patientTable.locator('tbody tr').count();
  }

  /** Toggle the first patient row's checkbox. */
  async toggleFirstPatient() {
    const cb = this.patientTable.locator('tbody tr input[type="checkbox"]').first();
    await cb.click();
    await this.page.waitForTimeout(300);
  }

  async openHowToUse() {
    await this.howToUseButton.click();
    await this.howToUseHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async closeModal() {
    await this.modalCloseButton.first().click().catch(() => {});
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
