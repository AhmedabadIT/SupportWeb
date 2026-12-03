export const parseDateString = (dateStr?: string | number): Date | null => {
  if (dateStr === undefined || dateStr === null) return null;
  const s = String(dateStr).trim();
  if (!s || s === 'N/A' || s === 'undefined' || s === 'null') return null;

  // Check Excel serial number (e.g. 45000+)
  if (/^\d{5}$/.test(s)) {
    const num = parseInt(s, 10);
    const parsed = new Date((num - (25567 + 2)) * 86400 * 1000);
    if (!isNaN(parsed.getTime())) {
      parsed.setHours(0, 0, 0, 0);
      return parsed;
    }
  }

  // Handle YYYY-MM-DD or YYYY-MM-DDTHH:mm
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const parts = s.split('T')[0].split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const d = new Date(year, month, day);
    if (!isNaN(d.getTime())) {
      d.setHours(0, 0, 0, 0);
      return d;
    }
  }

  // Handle DD-MM-YYYY or DD/MM/YYYY
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}/.test(s)) {
    const parts = s.split(/[-/]/);
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const year = parseInt(parts[2], 10);
    const d = new Date(year, month, day);
    if (!isNaN(d.getTime())) {
      d.setHours(0, 0, 0, 0);
      return d;
    }
  }

  // Fallback to standard Date parsing (e.g. "20 July 2026")
  const fallbackDate = new Date(s);
  if (!isNaN(fallbackDate.getTime())) {
    fallbackDate.setHours(0, 0, 0, 0);
    return fallbackDate;
  }

  return null;
};

export interface DateDiffResult {
  days: number | null;
  text: string;
  badgeClass: string;
  isSameDay: boolean;
  isClosed: boolean;
  isOpen: boolean;
  isHold: boolean;
  isDelayClose: boolean;
  isDelayHold: boolean;
}

export const calculateDaysBetweenVisitAndClose = (
  firstVisitDate?: string | number,
  closeDate?: string | number,
  ticketDate?: string | number,
  status?: string
): DateDiffResult => {
  // Determine if ticket is closed
  const isClosedStatus = status
    ? (status.trim().toLowerCase() === 'closed' || status.trim().toLowerCase() === 'close')
    : false;
  
  const end = parseDateString(closeDate);
  const isClosed = isClosedStatus || !!end;

  const isHoldStatus = status
    ? status.trim().toLowerCase() === 'hold'
    : false;

  // Primary start date: first visit date. Fallback start date: ticket creation date.
  const startVisit = parseDateString(firstVisitDate);
  const startCreated = parseDateString(ticketDate);
  const start = startVisit || startCreated;

  if (!start && !end) {
    return {
      days: null,
      text: 'N/A',
      badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
      isSameDay: false,
      isClosed: false,
      isOpen: !isClosed && !isHoldStatus,
      isHold: isHoldStatus,
      isDelayClose: false,
      isDelayHold: false
    };
  }

  // If closed:
  if (isClosed) {
    if (!start && end) {
      return {
        days: null,
        text: 'No Visit Date',
        badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
        isSameDay: false,
        isClosed: true,
        isOpen: false,
        isHold: false,
        isDelayClose: false,
        isDelayHold: false
      };
    }

    if (start && end) {
      const diffMs = end.getTime() - start.getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) {
        return {
          days: 0,
          text: '0 Days (Same Day)',
          badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/50',
          isSameDay: true,
          isClosed: true,
          isOpen: false,
          isHold: false,
          isDelayClose: false,
          isDelayHold: false
        };
      }

      if (diffDays === 1) {
        return {
          days: 1,
          text: '1 Day',
          badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50',
          isSameDay: false,
          isClosed: true,
          isOpen: false,
          isHold: false,
          isDelayClose: false,
          isDelayHold: false
        };
      }

      const isFast = diffDays <= 3;
      return {
        days: diffDays,
        text: `${diffDays} Days`,
        badgeClass: isFast
          ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50'
          : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/50',
        isSameDay: false,
        isClosed: true,
        isOpen: false,
        isHold: false,
        isDelayClose: true,
        isDelayHold: false
      };
    }
  }

  // If ticket is STILL OPEN / HOLD (not closed):
  if (start && !isClosed) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const pendingMs = today.getTime() - start.getTime();
    const pendingDays = Math.max(0, Math.round(pendingMs / (1000 * 60 * 60 * 24)));

    if (isHoldStatus) {
      let badgeClass = 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-900/50';
      if (pendingDays >= 5) {
        badgeClass = 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800';
      }

      const text = pendingDays === 0
        ? '0 Days Hold (Today)'
        : pendingDays === 1
        ? '1 Day Hold'
        : `${pendingDays} Days Hold`;

      return {
        days: pendingDays,
        text,
        badgeClass,
        isSameDay: false,
        isClosed: false,
        isOpen: false,
        isHold: true,
        isDelayClose: false,
        isDelayHold: pendingDays > 1
      };
    }

    let badgeClass = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50';
    if (pendingDays >= 5) {
      badgeClass = 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/50';
    } else if (pendingDays >= 2) {
      badgeClass = 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-400 dark:border-orange-900/50';
    }

    const text = pendingDays === 0
      ? '0 Days Open (Today)'
      : pendingDays === 1
      ? '1 Day Open'
      : `${pendingDays} Days Open`;

    return {
      days: pendingDays,
      text,
      badgeClass,
      isSameDay: false,
      isClosed: false,
      isOpen: true,
      isHold: false,
      isDelayClose: false,
      isDelayHold: false
    };
  }

  return {
    days: null,
    text: 'N/A',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
    isSameDay: false,
    isClosed: false,
    isOpen: !isClosed && !isHoldStatus,
    isHold: isHoldStatus,
    isDelayClose: false,
    isDelayHold: false
  };
};

export const isTicketDelayClose = (
  firstVisitDate?: string | number,
  closeDate?: string | number,
  ticketDate?: string | number,
  status?: string
): boolean => {
  const res = calculateDaysBetweenVisitAndClose(firstVisitDate, closeDate, ticketDate, status);
  return !!res.isClosed && res.days !== null && res.days > 1;
};

export const isTicketDelayHold = (
  firstVisitDate?: string | number,
  closeDate?: string | number,
  ticketDate?: string | number,
  status?: string
): boolean => {
  const isHold = status ? status.trim().toLowerCase() === 'hold' : false;
  if (!isHold) return false;
  const res = calculateDaysBetweenVisitAndClose(firstVisitDate, closeDate, ticketDate, status);
  return res.days !== null && res.days > 1;
};

export const isTicketDelayed = (
  firstVisitDate?: string | number,
  closeDate?: string | number,
  ticketDate?: string | number,
  status?: string
): boolean => {
  return isTicketDelayClose(firstVisitDate, closeDate, ticketDate, status) ||
         isTicketDelayHold(firstVisitDate, closeDate, ticketDate, status);
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/**
 * Formats any input date string/number to the standardized format: "09 September 2026"
 * with a 2-digit day, full month name, and 4-digit year.
 */
export const formatToFullCustomDate = (dateVal?: string | number | null): string => {
  if (dateVal === undefined || dateVal === null) return '';
  const s = String(dateVal).trim();
  if (!s || s === 'N/A' || s === 'undefined' || s === 'null' || s === '-') return '';

  // If already in "09 September 2026" or "9 September 2026" format
  const alreadyFormatted = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (alreadyFormatted) {
    const day = alreadyFormatted[1].padStart(2, '0');
    const month = alreadyFormatted[2];
    const year = alreadyFormatted[3];
    return `${day} ${month} ${year}`;
  }

  // Handle DD-MM-YYYY or DD/MM/YYYY specifically (e.g. 09-09-2026 or 9-9-2026)
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const monthIdx = parseInt(dmy[2], 10) - 1;
    const year = dmy[3];
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
    }
  }

  // Handle YYYY-MM-DD or YYYY/MM/DD specifically (e.g. 2026-09-09)
  const ymd = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymd) {
    const year = ymd[1];
    const monthIdx = parseInt(ymd[2], 10) - 1;
    const day = ymd[3].padStart(2, '0');
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
    }
  }

  // Fallback to parseDateString
  const d = parseDateString(s);
  if (d && !isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, '0');
    const monthName = MONTH_NAMES[d.getMonth()];
    const year = d.getFullYear();
    return `${day} ${monthName} ${year}`;
  }

  return s;
};

export const isTicketDateToday = (dateVal?: string | number | null): boolean => {
  if (dateVal === undefined || dateVal === null) return false;
  const parsed = parseDateString(dateVal);
  if (!parsed) return false;
  const now = new Date();
  return (
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate()
  );
};

export const isTicketWithinLastDays = (dateVal: string | number | undefined | null, days: number): boolean => {
  if (dateVal === undefined || dateVal === null) return false;
  const parsed = parseDateString(dateVal);
  if (!parsed) return false;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const diffDays = (todayStart.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= days;
};

