import React, { useState, useMemo } from 'react';
import { Ticket } from '../types';
import { formatToFullCustomDate } from '../utils/dateUtils';
import { 
  getQuarterStats, 
  generateQuarterWiseDelayPrintHTML, 
  exportQuarterWiseDelayExcel, 
  QuarterScheme,
  getTicketYearAndMonth,
  QuarterStats
} from '../utils/quarterDelayUtils';
import { 
  Printer, 
  Download, 
  X, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  Layers, 
  CheckCircle2, 
  Search,
  ExternalLink,
  Copy
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface QuarterDelayReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  tickets: Ticket[];
  systemMode?: string;
  onNavigateToTicket?: (ticket: Ticket) => void;
  showToast?: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const QuarterDelayReportModal: React.FC<QuarterDelayReportModalProps> = ({
  isOpen,
  onClose,
  tickets,
  systemMode = 'Gujarat',
  onNavigateToTicket,
  showToast
}) => {
  // 1. Year list extraction
  const uniqueYears = useMemo(() => {
    const yearsSet = new Set<string>();
    tickets.forEach(t => {
      const ym = getTicketYearAndMonth(t);
      if (ym) yearsSet.add(ym.year);
    });
    const currentYear = new Date().getFullYear().toString();
    yearsSet.add(currentYear);
    return Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
  }, [tickets]);

  const [selectedYear, setSelectedYear] = useState<string>(() => {
    const currentYear = new Date().getFullYear().toString();
    return uniqueYears.includes(currentYear) ? currentYear : (uniqueYears[0] || '2026');
  });

  const [scheme, setScheme] = useState<QuarterScheme>('amc');
  const [selectedQuarterId, setSelectedQuarterId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedToast, setCopiedToast] = useState(false);

  // Calculate Quarter Stats
  const quarterStats: QuarterStats[] = useMemo(() => {
    return getQuarterStats(tickets, selectedYear, scheme);
  }, [tickets, selectedYear, scheme]);

  // Active statistics for the selected quarter(s)
  const activeStats = useMemo(() => {
    if (selectedQuarterId === 'all') return quarterStats;
    return quarterStats.filter(s => s.quarter.id === selectedQuarterId);
  }, [quarterStats, selectedQuarterId]);

  // Aggregate values
  const totalCalls = useMemo(() => activeStats.reduce((acc, s) => acc + s.totalCalls, 0), [activeStats]);
  const totalClosed = useMemo(() => activeStats.reduce((acc, s) => acc + s.closedCalls, 0), [activeStats]);
  const totalDelayClose = useMemo(() => activeStats.reduce((acc, s) => acc + s.delayCloseCount, 0), [activeStats]);
  const totalDelayHold = useMemo(() => activeStats.reduce((acc, s) => acc + s.delayHoldCount, 0), [activeStats]);
  const totalDelayed = useMemo(() => activeStats.reduce((acc, s) => acc + s.totalDelayedCount, 0), [activeStats]);

  const allDelayedTickets = useMemo(() => {
    const items = activeStats.flatMap(s => s.delayedItems.map(item => ({ ...item, quarterName: s.quarter.name })));
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();
    return items.filter(i => 
      (i.ticket.ticket_id && i.ticket.ticket_id.toLowerCase().includes(q)) ||
      (i.ticket.location && i.ticket.location.toLowerCase().includes(q)) ||
      (i.ticket.username && i.ticket.username.toLowerCase().includes(q)) ||
      (i.ticket.engineer && i.ticket.engineer.toLowerCase().includes(q)) ||
      (i.ticket.problem && i.ticket.problem.toLowerCase().includes(q)) ||
      (i.ticket.action_taken && i.ticket.action_taken.toLowerCase().includes(q))
    );
  }, [activeStats, searchQuery]);

  const avgDelayDays = useMemo(() => {
    const all = activeStats.flatMap(s => s.delayedItems);
    if (all.length === 0) return '0';
    const totalDays = all.reduce((acc, i) => acc + i.days, 0);
    return (totalDays / all.length).toFixed(1);
  }, [activeStats]);

  // Print Action
  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showToast?.('Popup blocked. Please allow popups to open the printable quarter-wise delay report.', 'error');
      return;
    }

    const html = generateQuarterWiseDelayPrintHTML({
      quarterStats,
      year: selectedYear,
      scheme,
      selectedQuarterId,
      systemMode
    });

    printWindow.document.write(html);
    printWindow.document.close();
  };

  // Excel Export Action
  const handleExportExcel = () => {
    exportQuarterWiseDelayExcel({
      quarterStats,
      year: selectedYear,
      scheme,
      selectedQuarterId
    });
  };

  // Copy Tabular Data
  const handleCopy = () => {
    if (allDelayedTickets.length === 0) return;
    const headers = [
      'Quarter',
      'Ticket ID',
      'Status',
      'Log Date',
      'Visit Date',
      'Hold Date',
      'Close Date',
      'Duration',
      'User',
      'Location',
      'Product',
      'Engineer',
      'Problem',
      'Action Taken'
    ].join('\t');

    const rows = allDelayedTickets.map(item => {
      const t = item.ticket;
      return [
        item.quarterName,
        t.ticket_id || '',
        t.status || '',
        formatToFullCustomDate(t.date),
        formatToFullCustomDate(t.first_visit_date),
        formatToFullCustomDate(t.hold_date),
        formatToFullCustomDate(t.close_date),
        item.text,
        t.username || '',
        t.location || '',
        t.product || '',
        t.engineer || '',
        t.problem || '',
        t.action_taken || t.engineer_remark || ''
      ].join('\t');
    });

    navigator.clipboard.writeText([headers, ...rows].join('\n'))
      .then(() => {
        setCopiedToast(true);
        setTimeout(() => setCopiedToast(false), 2500);
      })
      .catch(() => showToast?.('Failed to copy to clipboard.', 'error'));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.2 }}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-6xl w-full h-[90vh] flex flex-col overflow-hidden relative"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-amber-500/10 via-amber-600/5 to-transparent shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center font-bold text-lg shrink-0 border border-amber-500/30">
              📊
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                  Comprehensive Quarter-Wise Delay Close &amp; Delay Hold Report
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                  &gt; 1 Day Resolution
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Detailed quarterly performance breakdown of calls taking more than 1 day from first visit to closure and active hold duration.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar & Filters */}
        <div className="px-6 py-3.5 bg-slate-50/80 dark:bg-slate-950/40 border-b border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Year Selector */}
            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5 shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Year:</span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="text-xs font-black bg-transparent text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer pr-1"
              >
                {uniqueYears.map(yr => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
                <option value="all">All Years</option>
              </select>
            </div>

            {/* Quarter Scheme Toggle */}
            <div className="flex items-center bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-300/40 dark:border-slate-700/60 text-xs">
              <button
                type="button"
                onClick={() => setScheme('amc')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  scheme === 'amc'
                    ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
                title="AMC Hospital Contract Quarters: Feb-Apr, May-Jul, Aug-Oct, Nov-Jan"
              >
                AMC Quarters (Feb – Jan)
              </button>
              <button
                type="button"
                onClick={() => setScheme('calendar')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  scheme === 'calendar'
                    ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
                title="Standard Calendar Quarters: Jan-Mar, Apr-Jun, Jul-Sep, Oct-Dec"
              >
                Calendar Quarters (Jan – Dec)
              </button>
            </div>

            {/* Quarter Tabs */}
            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0.5 rounded-xl shadow-2xs">
              <button
                onClick={() => setSelectedQuarterId('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  selectedQuarterId === 'all'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                All Quarters
              </button>
              {quarterStats.map(qs => (
                <button
                  key={qs.quarter.id}
                  onClick={() => setSelectedQuarterId(qs.quarter.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    selectedQuarterId === qs.quarter.id
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{qs.quarter.shortName}</span>
                  <span className={`text-[10px] ${selectedQuarterId === qs.quarter.id ? 'text-amber-100' : 'text-slate-400'}`}>
                    ({qs.quarter.monthsLabel})
                  </span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold ${
                    selectedQuarterId === qs.quarter.id ? 'bg-amber-700 text-amber-100' : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                  }`}>
                    {qs.totalDelayedCount}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              title="Copy delayed tickets tabular data"
            >
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>{copiedToast ? 'Copied!' : 'Copy Data'}</span>
            </button>

            <button
              onClick={handleExportExcel}
              className="px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              title="Export formatted Excel report with summary & detailed sheets"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export Excel</span>
            </button>

            <button
              onClick={handlePrint}
              className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white text-xs font-black flex items-center gap-1.5 transition-all shadow-md shadow-amber-600/20 cursor-pointer"
              title="Print official Comprehensive Quarter-Wise Report (Landscape PDF)"
            >
              <Printer className="w-4 h-4" />
              <span>Print Comprehensive Report</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Executive KPI Metric Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 bg-slate-50 dark:bg-slate-950/50 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-1">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Quarter Calls</div>
              <div className="text-xl font-black text-slate-800 dark:text-slate-100">{totalCalls}</div>
              <div className="text-[10px] text-slate-400">{totalClosed} Closed Calls</div>
            </div>

            <div className="p-3.5 bg-amber-500/10 dark:bg-amber-950/30 rounded-2xl border border-amber-300/60 dark:border-amber-800/60 space-y-1">
              <div className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Total Delayed Calls</div>
              <div className="text-xl font-black text-amber-600 dark:text-amber-400">{totalDelayed}</div>
              <div className="text-[10px] text-amber-600/80 font-medium">&gt; 1 Day Duration</div>
            </div>

            <div className="p-3.5 bg-emerald-500/10 dark:bg-emerald-950/30 rounded-2xl border border-emerald-300/60 dark:border-emerald-800/60 space-y-1">
              <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Delay Close (Closed)</div>
              <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">{totalDelayClose}</div>
              <div className="text-[10px] text-emerald-600/80 font-medium">
                {totalClosed > 0 ? ((totalDelayClose / totalClosed) * 100).toFixed(0) : 0}% of closed
              </div>
            </div>

            <div className="p-3.5 bg-purple-500/10 dark:bg-purple-950/30 rounded-2xl border border-purple-300/60 dark:border-purple-800/60 space-y-1">
              <div className="text-[10px] font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wider">Delay Hold (On Hold)</div>
              <div className="text-xl font-black text-purple-600 dark:text-purple-400">{totalDelayHold}</div>
              <div className="text-[10px] text-purple-600/80 font-medium">Pending &gt; 1 Day</div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-950/50 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-1">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Avg Delay Duration</div>
              <div className="text-xl font-black text-slate-800 dark:text-slate-100">{avgDelayDays} Days</div>
              <div className="text-[10px] text-slate-400">Mean duration</div>
            </div>

            <div className="p-3.5 bg-rose-500/10 dark:bg-rose-950/30 rounded-2xl border border-rose-300/60 dark:border-rose-800/60 space-y-1">
              <div className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">Extreme Delays (&ge;5d)</div>
              <div className="text-xl font-black text-rose-600 dark:text-rose-400">
                {allDelayedTickets.filter(i => i.days >= 5).length}
              </div>
              <div className="text-[10px] text-rose-600/80 font-medium">Critical attention</div>
            </div>
          </div>

          {/* Quarter Comparative Summary Cards */}
          <div className="space-y-2">
            <h4 className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-500" />
              <span>Quarter-by-Quarter Matrix Overview ({selectedYear})</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {quarterStats.map(stat => {
                const isSelected = selectedQuarterId === stat.quarter.id || selectedQuarterId === 'all';
                return (
                  <div
                    key={stat.quarter.id}
                    onClick={() => setSelectedQuarterId(stat.quarter.id === selectedQuarterId ? 'all' : stat.quarter.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                      selectedQuarterId === stat.quarter.id
                        ? 'bg-amber-500/10 border-amber-500 shadow-md ring-2 ring-amber-500/20'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>{stat.quarter.name}</span>
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          stat.totalDelayedCount > 0 
                            ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                            : 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                        }`}>
                          {stat.totalDelayedCount} Delayed
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs py-1.5 border-y border-slate-100 dark:border-slate-800/80 my-2">
                        <div>
                          <div className="text-[10px] text-slate-400">Delay Close</div>
                          <div className="font-extrabold text-emerald-600 dark:text-emerald-400">{stat.delayCloseCount} Calls</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Delay Hold</div>
                          <div className="font-extrabold text-purple-600 dark:text-purple-400">{stat.delayHoldCount} Calls</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Delay Rate</div>
                          <div className="font-bold text-slate-700 dark:text-slate-300">{stat.delayPercentageOfClosed}% of closed</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Avg Duration</div>
                          <div className="font-bold text-amber-600 dark:text-amber-400">{stat.avgDelayDays} Days</div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span>Total Logged: <strong>{stat.totalCalls}</strong></span>
                      {stat.longestDelayed && (
                        <span className="text-amber-600 font-semibold truncate max-w-[140px]">
                          Max: {stat.longestDelayed.text}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ticket Logs Table Preview */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/20">
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <span>Delayed Service Calls Log ({allDelayedTickets.length} Calls)</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Showing calls taking &gt; 1 day for selected period. Click print button above for official printable landscape sheet.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter ticket, site, user, eng..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {allDelayedTickets.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 font-medium">
                No delayed calls found matching criteria in this period.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200/80 dark:border-slate-800 text-[10px] font-bold text-slate-500 uppercase">
                      <th className="py-2.5 px-3 text-center w-10">#</th>
                      <th className="py-2.5 px-3">Quarter</th>
                      <th className="py-2.5 px-3">Ticket ID</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3">Log Date</th>
                      <th className="py-2.5 px-3">Visit Date</th>
                      <th className="py-2.5 px-3 text-center">Hold Date</th>
                      <th className="py-2.5 px-3">Close Date</th>
                      <th className="py-2.5 px-3 text-center">Duration</th>
                      <th className="py-2.5 px-3">User / Contact</th>
                      <th className="py-2.5 px-3">Location</th>
                      <th className="py-2.5 px-3">Product / Model</th>
                      <th className="py-2.5 px-3">Engineer</th>
                      <th className="py-2.5 px-3">Problem / Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {allDelayedTickets.map((item, idx) => {
                      const t = item.ticket;
                      const hasHold = Boolean(t.hold_date && t.hold_date.trim() !== '' && t.hold_date.trim().toLowerCase() !== 'n/a' && t.hold_date.trim() !== '-');
                      const isHold = item.isHold;
                      return (
                        <tr 
                          key={t.id || t.ticket_id || idx}
                          className="hover:bg-amber-50/40 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-2 px-3 text-center font-mono text-[11px] text-slate-400 font-bold">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap text-[11px]">
                            {item.quarterName}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                            #{t.ticket_id}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                              isHold 
                                ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                            }`}>
                              {t.status || 'Open'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap text-[11px]">{t.date || '-'}</td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap text-[11px]">{t.first_visit_date || '-'}</td>
                          <td className="py-2 px-3 text-center whitespace-nowrap text-[11px]">
                            {hasHold ? (
                              <span className="font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/50 px-1.5 py-0.5 rounded border border-purple-200 dark:border-purple-800">
                                {t.hold_date}
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">-</span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap text-[11px]">{t.close_date || '-'}</td>
                          <td className="py-2 px-3 text-center whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${item.badgeClass}`}>
                              {item.text}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-800 dark:text-slate-200 text-[11px] max-w-[140px] truncate">
                            <div className="font-bold truncate">{t.username || '-'}</div>
                            <div className="text-[10px] text-slate-400 truncate">{t.contact || ''}</div>
                          </td>
                          <td className="py-2 px-3 text-slate-700 dark:text-slate-300 text-[11px] max-w-[140px] truncate">{t.location || '-'}</td>
                          <td className="py-2 px-3 text-slate-700 dark:text-slate-300 text-[11px] max-w-[130px] truncate">
                            {t.product || ''} {t.model ? `(${t.model})` : ''}
                          </td>
                          <td className="py-2 px-3 font-bold text-slate-700 dark:text-slate-300 text-[11px] whitespace-nowrap">
                            {t.engineer || 'Unassigned'}
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400 text-[10px] max-w-[200px] truncate" title={t.problem || t.action_taken || ''}>
                            {t.problem || t.action_taken || t.engineer_remark || '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer info banner */}
        <div className="px-6 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>Duration threshold: Resolution &gt; 1 Day (&ge; 2 Days) or ongoing Hold &gt; 1 Day.</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="font-bold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Launch Print Window</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
