import { Ticket } from '../types';
import { calculateDaysBetweenVisitAndClose, parseDateString, isTicketDelayClose, isTicketDelayHold, isTicketDelayed, formatToFullCustomDate } from './dateUtils';
import * as XLSX from 'xlsx';

export type QuarterScheme = 'amc' | 'calendar';

export interface QuarterDefinition {
  id: string;
  name: string; // e.g. "Q1: Feb – Apr"
  shortName: string; // e.g. "Q1"
  monthsLabel: string; // e.g. "Feb – Apr"
  months: number[]; // 0-indexed months: 0 = Jan, 1 = Feb, etc.
}

export const AMC_QUARTERS: QuarterDefinition[] = [
  { id: 'q1-amc', name: 'Quarter 1 (Feb – Apr)', shortName: 'Quarter 1', monthsLabel: 'Feb – Apr', months: [1, 2, 3] },
  { id: 'q2-amc', name: 'Quarter 2 (May – Jul)', shortName: 'Quarter 2', monthsLabel: 'May – Jul', months: [4, 5, 6] },
  { id: 'q3-amc', name: 'Quarter 3 (Aug – Oct)', shortName: 'Quarter 3', monthsLabel: 'Aug – Oct', months: [7, 8, 9] },
  { id: 'q4-amc', name: 'Quarter 4 (Nov – Jan)', shortName: 'Quarter 4', monthsLabel: 'Nov – Jan', months: [10, 11, 0] },
];

export const CALENDAR_QUARTERS: QuarterDefinition[] = [
  { id: 'q1-cal', name: 'Q1 (Jan – Mar)', shortName: 'Q1', monthsLabel: 'Jan – Mar', months: [0, 1, 2] },
  { id: 'q2-cal', name: 'Q2 (Apr – Jun)', shortName: 'Q2', monthsLabel: 'Apr – Jun', months: [3, 4, 5] },
  { id: 'q3-cal', name: 'Q3 (Jul – Sep)', shortName: 'Q3', monthsLabel: 'Jul – Sep', months: [6, 7, 8] },
  { id: 'q4-cal', name: 'Q4 (Oct – Dec)', shortName: 'Q4', monthsLabel: 'Oct – Dec', months: [9, 10, 11] },
];

/**
 * Extract Year and 0-indexed Month from Ticket using ticket_id, date, or first_visit_date
 */
export const getTicketYearAndMonth = (t: Ticket): { year: string; monthIndex: number } | null => {
  // 1. Check ticket_id (e.g. 202602001 -> 2026, month 02)
  if (t.ticket_id) {
    const cleanId = String(t.ticket_id).trim();
    if (/^\d{9}$/.test(cleanId)) {
      const year = cleanId.substring(0, 4);
      const monthStr = cleanId.substring(4, 6);
      const monthIndex = parseInt(monthStr, 10) - 1;
      if (monthIndex >= 0 && monthIndex <= 11) {
        return { year, monthIndex };
      }
    }
  }

  // 2. Check t.date with parseDateString
  if (t.date) {
    const d = parseDateString(t.date);
    if (d) {
      return { year: d.getFullYear().toString(), monthIndex: d.getMonth() };
    }
  }

  // 3. Check first_visit_date
  if (t.first_visit_date) {
    const d = parseDateString(t.first_visit_date);
    if (d) {
      return { year: d.getFullYear().toString(), monthIndex: d.getMonth() };
    }
  }

  // 4. Check close_date
  if (t.close_date) {
    const d = parseDateString(t.close_date);
    if (d) {
      return { year: d.getFullYear().toString(), monthIndex: d.getMonth() };
    }
  }

  return null;
};

export interface QuarterDelayedItem {
  ticket: Ticket;
  days: number;
  text: string;
  badgeClass: string;
  isHold: boolean;
  isClosed: boolean;
}

export interface QuarterStats {
  quarter: QuarterDefinition;
  year: string;
  quarterLabel: string;
  totalCalls: number;
  closedCalls: number;
  openCalls: number;
  holdCalls: number;
  delayCloseCount: number;
  delayHoldCount: number;
  totalDelayedCount: number;
  delayPercentageOfClosed: number;
  avgDelayDays: number;
  longestDelayed: QuarterDelayedItem | null;
  delayedItems: QuarterDelayedItem[];
}

export const getQuarterStats = (
  tickets: Ticket[],
  year: string,
  scheme: QuarterScheme = 'amc'
): QuarterStats[] => {
  const definitions = scheme === 'amc' ? AMC_QUARTERS : CALENDAR_QUARTERS;

  return definitions.map(qDef => {
    // Filter tickets that match this quarter and year
    const quarterTickets = tickets.filter(t => {
      const ym = getTicketYearAndMonth(t);
      if (!ym) return false;
      if (year !== 'all') {
        if (scheme === 'amc' && qDef.id === 'q4-amc') {
          const nextYr = (parseInt(year, 10) + 1).toString();
          const matchesNovDecThisYear = (ym.monthIndex === 10 || ym.monthIndex === 11) && ym.year === year;
          const matchesJanNextYear = ym.monthIndex === 0 && ym.year === nextYr;
          const matchesJanThisYear = ym.monthIndex === 0 && ym.year === year;
          if (!(matchesNovDecThisYear || matchesJanNextYear || matchesJanThisYear)) return false;
        } else {
          if (ym.year !== year) return false;
        }
      }
      return qDef.months.includes(ym.monthIndex);
    });

    const totalCalls = quarterTickets.length;
    const closedCalls = quarterTickets.filter(t => t.status?.trim().toLowerCase() === 'closed').length;
    const openCalls = quarterTickets.filter(t => t.status?.trim().toLowerCase() === 'open').length;
    const holdCalls = quarterTickets.filter(t => t.status?.trim().toLowerCase() === 'hold').length;

    const delayCloseTickets = quarterTickets.filter(t => isTicketDelayClose(t.first_visit_date, t.close_date, t.date, t.status));
    const delayHoldTickets = quarterTickets.filter(t => isTicketDelayHold(t.first_visit_date, t.close_date, t.date, t.status));
    const delayedTickets = quarterTickets.filter(t => isTicketDelayed(t.first_visit_date, t.close_date, t.date, t.status));

    const delayedItems: QuarterDelayedItem[] = delayedTickets.map(t => {
      const res = calculateDaysBetweenVisitAndClose(t.first_visit_date, t.close_date, t.date, t.status);
      return {
        ticket: t,
        days: res.days || 0,
        text: res.text,
        badgeClass: res.badgeClass,
        isHold: res.isHold,
        isClosed: res.isClosed
      };
    }).sort((a, b) => b.days - a.days);

    const totalDays = delayedItems.reduce((acc, item) => acc + item.days, 0);
    const avgDelayDays = delayedItems.length > 0 ? parseFloat((totalDays / delayedItems.length).toFixed(1)) : 0;
    const delayPercentageOfClosed = closedCalls > 0 ? parseFloat(((delayCloseTickets.length / closedCalls) * 100).toFixed(1)) : 0;

    return {
      quarter: qDef,
      year,
      quarterLabel: `${qDef.name} ${year !== 'all' ? year : ''}`.trim(),
      totalCalls,
      closedCalls,
      openCalls,
      holdCalls,
      delayCloseCount: delayCloseTickets.length,
      delayHoldCount: delayHoldTickets.length,
      totalDelayedCount: delayedTickets.length,
      delayPercentageOfClosed,
      avgDelayDays,
      longestDelayed: delayedItems.length > 0 ? delayedItems[0] : null,
      delayedItems
    };
  });
};

/**
 * Generate Comprehensive Printable HTML Document for Quarter-wise Delay Close & Hold Report
 */
export const generateQuarterWiseDelayPrintHTML = (options: {
  quarterStats: QuarterStats[];
  year: string;
  scheme: QuarterScheme;
  selectedQuarterId?: string; // 'all' or specific quarter id
  systemMode?: string;
}): string => {
  const { quarterStats, year, scheme, selectedQuarterId = 'all', systemMode = 'Gujarat' } = options;

  const filteredStats = selectedQuarterId === 'all'
    ? quarterStats
    : quarterStats.filter(s => s.quarter.id === selectedQuarterId);

  const grandTotalCalls = filteredStats.reduce((acc, s) => acc + s.totalCalls, 0);
  const grandTotalClosed = filteredStats.reduce((acc, s) => acc + s.closedCalls, 0);
  const grandTotalDelayClose = filteredStats.reduce((acc, s) => acc + s.delayCloseCount, 0);
  const grandTotalDelayHold = filteredStats.reduce((acc, s) => acc + s.delayHoldCount, 0);
  const grandTotalDelayed = filteredStats.reduce((acc, s) => acc + s.totalDelayedCount, 0);
  const allDelayedItems = filteredStats.flatMap(s => s.delayedItems);
  const grandTotalDays = allDelayedItems.reduce((acc, i) => acc + i.days, 0);
  const grandAvgDelay = allDelayedItems.length > 0 ? (grandTotalDays / allDelayedItems.length).toFixed(1) : '0';
  const grandDelayRate = grandTotalClosed > 0 ? ((grandTotalDelayClose / grandTotalClosed) * 100).toFixed(1) : '0';

  const schemeTitle = scheme === 'amc' ? 'AMC Contract Quarters (Feb – Jan)' : 'Standard Calendar Quarters (Jan – Dec)';
  const yearTitle = year === 'all' ? 'All Fiscal Years' : `Calendar / Contract Year ${year}`;

  // Executive Summary Table Rows
  const summaryTableRows = filteredStats.map(stat => `
    <tr>
      <td style="font-weight: 700; color: #1e3a8a;">${stat.quarter.name}</td>
      <td style="text-align: center;">${stat.totalCalls}</td>
      <td style="text-align: center; font-weight: 600;">${stat.closedCalls}</td>
      <td style="text-align: center; color: #047857; font-weight: 700; background-color: #f0fdf4;">${stat.delayCloseCount}</td>
      <td style="text-align: center; color: #7e22ce; font-weight: 700; background-color: #faf5ff;">${stat.delayHoldCount}</td>
      <td style="text-align: center; font-weight: 800; color: #b45309; background-color: #fffbeb;">${stat.totalDelayedCount}</td>
      <td style="text-align: center; font-weight: 600;">${stat.delayPercentageOfClosed}%</td>
      <td style="text-align: center; font-weight: 700; color: #1e293b;">${stat.avgDelayDays} Days</td>
      <td style="font-size: 9px; color: #475569;">
        ${stat.longestDelayed ? `<strong>#${stat.longestDelayed.ticket.ticket_id}</strong> (${stat.longestDelayed.text}) – ${stat.longestDelayed.ticket.location || '-'}` : '-'}
      </td>
    </tr>
  `).join('');

  // Quarter-by-Quarter Detailed Tables
  const quarterDetailSections = filteredStats.map(stat => {
    if (stat.delayedItems.length === 0) {
      return `
        <div class="quarter-block" style="page-break-inside: avoid; margin-bottom: 20px;">
          <div class="quarter-header">
            <div class="quarter-tag">${stat.quarter.name}</div>
            <div class="quarter-desc">No delayed calls recorded in this period (100% resolved ≤ 1 day).</div>
          </div>
        </div>
      `;
    }

    const detailRows = stat.delayedItems.map((item, idx) => {
      const t = item.ticket;
      const isHold = item.isHold;
      const hasHoldDate = Boolean(t.hold_date && t.hold_date.trim() !== '' && t.hold_date.trim().toLowerCase() !== 'n/a' && t.hold_date.trim() !== '-');
      const engineerName = t.engineer ? t.engineer.split(/\s+/)[0] : 'Unassigned';

      return `
        <tr>
          <td style="text-align: center; font-weight: 600;">${idx + 1}</td>
          <td style="font-family: monospace; font-weight: 700; color: #1e40af;">${t.ticket_id || '-'}</td>
          <td style="text-align: center;">
            <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 8.5px; font-weight: 800; ${isHold ? 'background: #f3e8ff; color: #6b21a8; border: 1px solid #d8b4fe;' : 'background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0;'}">
              ${t.status || 'Open'}
            </span>
          </td>
          <td>${formatToFullCustomDate(t.date) || '-'}</td>
          <td>${formatToFullCustomDate(t.first_visit_date) || '-'}</td>
          <td style="text-align: center; ${hasHoldDate ? 'font-weight: 700; color: #7e22ce; background-color: #faf5ff;' : 'color: #9ca3af;'}">
            ${hasHoldDate ? (formatToFullCustomDate(t.hold_date) || '-') : '-'}
          </td>
          <td style="font-weight: 600;">${formatToFullCustomDate(t.close_date) || '-'}</td>
          <td style="text-align: center; font-weight: 800; ${isHold ? 'color: #7e22ce; background-color: #faf5ff;' : 'color: #b45309; background-color: #fffbeb;'}">
            ${item.text}
          </td>
          <td><strong>${t.username || '-'}</strong> ${t.contact ? `<br/><span style="color: #64748b; font-size: 8.5px;">${t.contact}</span>` : ''}</td>
          <td>${t.location || '-'}</td>
          <td>${t.product || ''} ${t.model ? `(${t.model})` : ''}</td>
          <td style="font-weight: 600; color: #334155;">${engineerName}</td>
          <td style="max-width: 140px; word-break: break-word;">${t.problem || '-'}</td>
          <td style="max-width: 150px; word-break: break-word;">${t.action_taken || t.engineer_remark || '-'}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="quarter-block">
        <div class="quarter-header">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span class="quarter-tag">${stat.quarter.name}</span>
            <span style="font-size: 11px; font-weight: 700; color: #1e293b;">
              ${stat.totalDelayedCount} Delayed Calls (${stat.delayCloseCount} Closed, ${stat.delayHoldCount} On Hold)
            </span>
          </div>
          <div style="display: flex; gap: 10px; font-size: 10px; color: #475569;">
            <span>Avg Delay: <strong style="color: #b45309;">${stat.avgDelayDays} Days</strong></span>
            <span>·</span>
            <span>Quarter Total Calls: <strong>${stat.totalCalls}</strong></span>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 25px; text-align: center;">#</th>
              <th style="width: 75px;">Ticket ID</th>
              <th style="width: 55px; text-align: center;">Status</th>
              <th style="width: 65px;">Log Date</th>
              <th style="width: 65px;">Visit Date</th>
              <th style="width: 65px; text-align: center;">Hold Date</th>
              <th style="width: 65px;">Close Date</th>
              <th style="width: 80px; text-align: center;">Duration</th>
              <th style="width: 105px;">User / Contact</th>
              <th style="width: 90px;">Location</th>
              <th style="width: 90px;">Product / Model</th>
              <th style="width: 70px;">Engineer</th>
              <th>Problem</th>
              <th>Action Taken / Remark</th>
            </tr>
          </thead>
          <tbody>
            ${detailRows}
          </tbody>
        </table>
      </div>
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Comprehensive Quarter-Wise Delay Close &amp; Hold Report - ${yearTitle}</title>
        <style>
          @page {
            size: landscape;
            margin: 7mm 9mm;
          }
          @media print {
            body {
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .quarter-block {
              page-break-inside: auto;
            }
            tr {
              page-break-inside: avoid;
            }
            thead {
              display: table-header-group;
            }
          }
          * {
            box-sizing: border-box;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
            font-size: 10px;
            color: #0f172a;
            margin: 0;
            padding: 4px;
            background-color: #fff;
          }
          .header-bar {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2.5px solid #d97706;
            padding-bottom: 8px;
            margin-bottom: 12px;
          }
          .title {
            font-size: 17px;
            font-weight: 800;
            color: #78350f;
            margin: 0;
            letter-spacing: -0.2px;
          }
          .subtitle {
            font-size: 11px;
            color: #64748b;
            margin-top: 3px;
          }
          .meta-box {
            text-align: right;
            font-size: 9.5px;
            color: #475569;
            line-height: 1.4;
          }
          .summary-card {
            background-color: #fffbeb;
            border: 1px solid #fcd34d;
            border-radius: 8px;
            padding: 10px 14px;
            margin-bottom: 16px;
          }
          .summary-card-title {
            font-size: 11px;
            font-weight: 800;
            color: #92400e;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 8px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .kpi-row {
            display: flex;
            gap: 12px;
            flex-wrap: wrap;
            margin-bottom: 10px;
          }
          .kpi-item {
            flex: 1;
            min-width: 100px;
            background: #ffffff;
            border: 1px solid #fde68a;
            border-radius: 6px;
            padding: 6px 10px;
          }
          .kpi-label {
            font-size: 9px;
            color: #92400e;
            font-weight: 600;
            text-transform: uppercase;
          }
          .kpi-value {
            font-size: 15px;
            font-weight: 800;
            color: #78350f;
            margin-top: 2px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 9.5px;
            margin-bottom: 14px;
          }
          th {
            background-color: #f1f5f9;
            color: #1e293b;
            font-weight: 700;
            text-align: left;
            padding: 5px 6px;
            border: 1px solid #cbd5e1;
            font-size: 9px;
            text-transform: uppercase;
          }
          td {
            padding: 4px 6px;
            border: 1px solid #e2e8f0;
            vertical-align: middle;
          }
          tr:nth-child(even) {
            background-color: #f8fafc;
          }
          .quarter-block {
            margin-bottom: 22px;
            border-top: 2px dashed #e2e8f0;
            padding-top: 14px;
          }
          .quarter-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-left: 4px solid #d97706;
            padding: 6px 10px;
            border-radius: 4px;
            margin-bottom: 8px;
          }
          .quarter-tag {
            font-size: 12px;
            font-weight: 800;
            color: #92400e;
          }
          .quarter-desc {
            font-size: 10px;
            color: #64748b;
            font-style: italic;
          }
          .signatures-area {
            display: flex;
            justify-content: space-between;
            margin-top: 28px;
            padding-top: 16px;
            border-top: 1px solid #cbd5e1;
            page-break-inside: avoid;
          }
          .sig-box {
            text-align: center;
            width: 180px;
          }
          .sig-line {
            border-bottom: 1px solid #94a3b8;
            margin-bottom: 6px;
            height: 32px;
          }
          .sig-label {
            font-size: 9px;
            color: #475569;
            font-weight: 600;
            text-transform: uppercase;
          }
        </style>
      </head>
      <body>
        <div class="header-bar">
          <div>
            <h1 class="title">📊 COMPREHENSIVE QUARTER-WISE DELAY CLOSE &amp; DELAY HOLD REPORT</h1>
            <div class="subtitle">
              Official Resolution Audit: Calls Requiring &gt; 1 Day (&ge; 2 Days) for First Visit to Closure &amp; Pending Hold Duration
            </div>
            <div style="font-size: 9.5px; color: #b45309; font-weight: 700; margin-top: 3px;">
              Interval Scheme: ${schemeTitle} · ${yearTitle} · Region: ${systemMode}
            </div>
          </div>
          <div class="meta-box">
            <div>Printed On: <strong>${new Date().toLocaleString()}</strong></div>
            <div>Total Delayed Calls: <strong style="color: #b45309;">${grandTotalDelayed}</strong></div>
            <div>Delay Close: <strong>${grandTotalDelayClose}</strong> | Delay Hold: <strong>${grandTotalDelayHold}</strong></div>
          </div>
        </div>

        <!-- Executive Multi-Quarter Matrix Card -->
        <div class="summary-card">
          <div class="summary-card-title">
            <span>Executive Quarter-Wise Performance Summary Matrix</span>
            <span style="font-size: 9px; font-weight: normal; color: #78350f;">Threshold: Duration &gt; 1 Day</span>
          </div>

          <div class="kpi-row">
            <div class="kpi-item">
              <div class="kpi-label">Total Logged Calls</div>
              <div class="kpi-value">${grandTotalCalls}</div>
            </div>
            <div class="kpi-item">
              <div class="kpi-label">Total Delayed Calls</div>
              <div class="kpi-value" style="color: #b45309;">${grandTotalDelayed}</div>
            </div>
            <div class="kpi-item">
              <div class="kpi-label">Delay Close (Closed)</div>
              <div class="kpi-value" style="color: #047857;">${grandTotalDelayClose}</div>
            </div>
            <div class="kpi-item">
              <div class="kpi-label">Delay Hold (On Hold)</div>
              <div class="kpi-value" style="color: #7e22ce;">${grandTotalDelayHold}</div>
            </div>
            <div class="kpi-item">
              <div class="kpi-label">Overall Delay Rate</div>
              <div class="kpi-value">${grandDelayRate}%</div>
            </div>
            <div class="kpi-item">
              <div class="kpi-label">Avg Delay Duration</div>
              <div class="kpi-value">${grandAvgDelay} Days</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 140px;">Quarter Period</th>
                <th style="width: 75px; text-align: center;">Total Calls</th>
                <th style="width: 75px; text-align: center;">Closed Calls</th>
                <th style="width: 90px; text-align: center;">Delay Close (&gt;1d)</th>
                <th style="width: 90px; text-align: center;">Delay Hold (&gt;1d)</th>
                <th style="width: 85px; text-align: center;">Total Delayed</th>
                <th style="width: 75px; text-align: center;">% of Closed</th>
                <th style="width: 90px; text-align: center;">Avg Duration</th>
                <th>Peak Delayed Call Details</th>
              </tr>
            </thead>
            <tbody>
              ${summaryTableRows}
              <tr style="background-color: #fef3c7; font-weight: 800; border-top: 2px solid #d97706;">
                <td>GRAND TOTAL / SUMMARY</td>
                <td style="text-align: center;">${grandTotalCalls}</td>
                <td style="text-align: center;">${grandTotalClosed}</td>
                <td style="text-align: center; color: #047857;">${grandTotalDelayClose}</td>
                <td style="text-align: center; color: #7e22ce;">${grandTotalDelayHold}</td>
                <td style="text-align: center; color: #b45309;">${grandTotalDelayed}</td>
                <td style="text-align: center;">${grandDelayRate}%</td>
                <td style="text-align: center;">${grandAvgDelay} Days</td>
                <td style="font-size: 8.5px; color: #78350f;">Across ${filteredStats.length} Reporting Quarters</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Quarter-by-Quarter Detailed Call Breakdowns -->
        <div>
          <div style="font-size: 13px; font-weight: 800; color: #1e3a8a; margin-bottom: 8px; text-transform: uppercase; border-bottom: 1.5px solid #94a3b8; padding-bottom: 4px;">
            📑 Comprehensive Quarter-Wise Detailed Ticket Logs
          </div>
          ${quarterDetailSections}
        </div>

        <!-- Formal Audit & Sign-off Area -->
        <div class="signatures-area">
          <div class="sig-box">
            <div class="sig-line"></div>
            <div class="sig-label">Prepared By (IT Support Lead)</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div class="sig-label">Verified By (Service Coordinator)</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div class="sig-label">AMC Project Manager</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div class="sig-label">ESIC Competent Authority</div>
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
    </html>
  `;
};

/**
 * Export Quarter-Wise Delay Data to an Excel Spreadsheet (.xlsx)
 */
export const exportQuarterWiseDelayExcel = (options: {
  quarterStats: QuarterStats[];
  year: string;
  scheme: QuarterScheme;
  selectedQuarterId?: string;
}) => {
  const { quarterStats, year, scheme, selectedQuarterId = 'all' } = options;

  const filteredStats = selectedQuarterId === 'all'
    ? quarterStats
    : quarterStats.filter(s => s.quarter.id === selectedQuarterId);

  // 1. Sheet 1: Quarter Summary Matrix
  const summarySheetData = [
    ['COMPREHENSIVE QUARTER-WISE DELAY CLOSE & DELAY HOLD REPORT'],
    [`Year: ${year}`, `Scheme: ${scheme === 'amc' ? 'AMC Contract Quarters' : 'Calendar Quarters'}`, `Export Date: ${new Date().toLocaleString()}`],
    [],
    [
      'Quarter Name',
      'Months',
      'Total Calls Logged',
      'Closed Calls',
      'Open Calls',
      'Hold Calls',
      'Delay Close Calls (>1d)',
      'Delay Hold Calls (>1d)',
      'Total Delayed Calls',
      'Delay Rate (% of Closed)',
      'Average Delay (Days)',
      'Longest Delayed Ticket ID',
      'Longest Delay Duration',
      'Longest Delay Location'
    ],
    ...filteredStats.map(stat => [
      stat.quarter.name,
      stat.quarter.monthsLabel,
      stat.totalCalls,
      stat.closedCalls,
      stat.openCalls,
      stat.holdCalls,
      stat.delayCloseCount,
      stat.delayHoldCount,
      stat.totalDelayedCount,
      `${stat.delayPercentageOfClosed}%`,
      stat.avgDelayDays,
      stat.longestDelayed ? stat.longestDelayed.ticket.ticket_id : '-',
      stat.longestDelayed ? stat.longestDelayed.text : '-',
      stat.longestDelayed ? stat.longestDelayed.ticket.location || '-' : '-'
    ])
  ];

  // 2. Sheet 2: All Detailed Delayed Tickets tagged by Quarter
  const detailHeaders = [
    'Quarter',
    'Sr No',
    'Ticket ID',
    'Status',
    'Log Date',
    'First Visit Date',
    'Hold Date',
    'Close Date',
    'Delay Duration Text',
    'Delay Days Numeric',
    'User Name',
    'Contact',
    'Location / Address',
    'Product',
    'Model',
    'Serial Number',
    'Engineer',
    'Problem',
    'Action Taken',
    'Engineer Remark'
  ];

  const detailRows: any[][] = [];
  let globalIndex = 1;

  filteredStats.forEach(stat => {
    stat.delayedItems.forEach(item => {
      const t = item.ticket;
      detailRows.push([
        stat.quarter.name,
        globalIndex++,
        t.ticket_id || '',
        t.status || '',
        formatToFullCustomDate(t.date),
        formatToFullCustomDate(t.first_visit_date),
        formatToFullCustomDate(t.hold_date),
        formatToFullCustomDate(t.close_date),
        item.text,
        item.days,
        t.username || '',
        t.contact || '',
        t.location || '',
        t.product || '',
        t.model || '',
        t.serial_number || '',
        t.engineer || '',
        t.problem || '',
        t.action_taken || '',
        t.engineer_remark || ''
      ]);
    });
  });

  const detailSheetData = [
    ['QUARTER-WISE DELAYED TICKETS AUDIT LOG (> 1 DAY DURATION)'],
    [`Generated: ${new Date().toLocaleString()}`],
    [],
    detailHeaders,
    ...detailRows
  ];

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet(summarySheetData);
  const wsDetail = XLSX.utils.aoa_to_sheet(detailSheetData);

  // Set column widths for summary
  wsSummary['!cols'] = [
    { wch: 18 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 12 },
    { wch: 12 }, { wch: 22 }, { wch: 22 }, { wch: 18 }, { wch: 22 },
    { wch: 18 }, { wch: 22 }, { wch: 20 }, { wch: 22 }
  ];

  // Set column widths for details
  wsDetail['!cols'] = [
    { wch: 16 }, { wch: 6 }, { wch: 14 }, { wch: 10 }, { wch: 12 },
    { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 18 }, { wch: 14 },
    { wch: 18 }, { wch: 14 }, { wch: 22 }, { wch: 16 }, { wch: 14 },
    { wch: 16 }, { wch: 18 }, { wch: 28 }, { wch: 28 }, { wch: 28 }
  ];

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Quarter Summary');
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Quarterly Delayed Calls');

  const fileName = `Delay_Close_Hold_Quarter_Report_${year}_${scheme}.xlsx`;
  XLSX.writeFile(wb, fileName);
};
