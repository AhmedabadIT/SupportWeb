export type PatchItemType = 'fix' | 'polish' | 'feature';

export interface PatchNoteItem {
  type: PatchItemType;
  area: string;
  summary: string;
}

export interface ReleaseEntry {
  version: string;
  date: string;
  title: string;
  overview: string;
  items: PatchNoteItem[];
}

export const CURRENT_APP_VERSION = '2.4.0';
export const LAST_SEEN_VERSION_KEY = 'gurmyst_last_seen_version';

export const RELEASE_NOTES: ReleaseEntry[] = [
  {
    version: '2.4.0',
    date: '02 December 2026',
    title: 'Stability, Date-Filter Accuracy & UI Polish Patch',
    overview:
      'Resolves date-matching inconsistencies across KPIs and table filters, removes blocking browser alert dialogs in favor of non-blocking toasts, and refines dual-theme visual consistency across desktop and mobile.',
    items: [
      {
        type: 'fix',
        area: 'Dashboard & Filters',
        summary:
          'Unified date parsing for Today, Last 7 Days, and This Month filters so DD-MM-YYYY, YYYY-MM-DD, and full month dates match accurately in local time.'
      },
      {
        type: 'fix',
        area: 'Notifications & Downloads',
        summary:
          'Replaced blocking browser alert popups and popup file downloads across dashboards, GPS maps, and delay reports with non-blocking toast notifications and direct downloads.'
      },
      {
        type: 'fix',
        area: 'Delay Report Print',
        summary:
          'Prevented blank print tabs from opening when zero delayed tickets match the active dataset.'
      },
      {
        type: 'polish',
        area: 'Engineer & Admin UI',
        summary:
          'Fixed invalid border and hover color tokens in Engineer Portal forms, Roster cards, and Dashboard sync panels, and aligned dark mode variants with Tailwind v4.'
      },
      {
        type: 'polish',
        area: 'Mobile Layout & Copy',
        summary:
          'Adjusted toast notification positioning above the mobile bottom navigation bar and cleaned up sidebar help copy and page metadata.'
      },
      {
        type: 'feature',
        area: 'Release Visibility',
        summary:
          'Added a compact Version Badge in the navigation sidebar and an interactive What\'s New modal with categorized patch history.'
      }
    ]
  },
  {
    version: '2.3.0',
    date: '09 September 2026',
    title: 'Standardized Full-Month Date Format for Copied Logs',
    overview:
      'Standardized log date formatting across clipboard copy, Excel workbooks, CSV exports, and printable ticket reports.',
    items: [
      {
        type: 'feature',
        area: 'Clipboard & Exports',
        summary:
          'All copied ticket logs, tabular rows, Excel sheets, and CSV exports now format dates cleanly as DD Month YYYY (e.g., 09 September 2026).'
      },
      {
        type: 'polish',
        area: 'Ticket Tables & Print',
        summary:
          'Updated period log displays and printouts to render Log Date, First Visit Date, Hold Date, and Close Date consistently.'
      }
    ]
  },
  {
    version: '2.2.0',
    date: '08 September 2026',
    title: 'AMC Quarter-Wise Delay Close & Hold Reporting',
    overview:
      'Introduced comprehensive quarterly delay auditing aligned with the AMC fiscal quarter calendar.',
    items: [
      {
        type: 'feature',
        area: 'Quarterly Delay Matrix',
        summary:
          'Added Quarter 1 (Feb – Apr), Quarter 2 (May – Jul), Quarter 3 (Aug – Oct), and Quarter 4 (Nov – Jan) delay close & hold tracking with year-boundary support.'
      },
      {
        type: 'feature',
        area: 'Print & Excel Reports',
        summary:
          'Added landscape PDF printouts and multi-sheet Excel workbooks summarizing quarterly delay averages, hold counts, and longest pending calls.'
      }
    ]
  }
];
