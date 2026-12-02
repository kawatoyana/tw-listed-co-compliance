import { ComplianceItem, TaskStatus } from '../types/compliance';

export type PeriodTaskMap = Record<string, TaskStatus>;

export const PERIOD_TASKS_STORAGE_KEY = 'twse_compliance_period_tasks';
export const LEGACY_TASKS_STORAGE_KEY = 'twse_compliance_tasks';

/**
 * Determine the period-scoped storage key for a compliance item at a given (year, month).
 * - Monthly & Daily/Weekly items: scoped to YYYY-MM (e.g. "2026-12:REG-M-10-1")
 *   -> Automatically resets to unchecked in a new month (e.g. 12月 vs 11月) and new year,
 *      while preserving historical records for every past month!
 * - Quarterly items: scoped to YYYY-Q# (e.g. "2026-Q4:REG-Q-FIN-Q3")
 *   -> Resets every quarter and every year, preserving quarterly history.
 * - Annual, Irregular & Pre-IPO items: scoped to YYYY (e.g. "2026:REG-Y-03-31")
 *   -> Resets every new year (明年 vs 今年), preserving annual history.
 */
export function getItemPeriodKey(
  item: Pick<ComplianceItem, 'id' | 'category'>,
  year: number,
  month: number
): string {
  if (item.category === '定期辦理-每月' || item.category === '定期辦理-每日每週') {
    return `${year}-${String(month).padStart(2, '0')}:${item.id}`;
  }
  if (item.category === '定期辦理-每季') {
    const quarter = Math.ceil(month / 3);
    return `${year}-Q${quarter}:${item.id}`;
  }
  return `${year}:${item.id}`;
}

/**
 * Human-readable period label for a given item's tracking scope.
 */
export function getPeriodLabelForItem(
  item: Pick<ComplianceItem, 'category'>,
  year: number,
  month: number
): string {
  if (item.category === '定期辦理-每月' || item.category === '定期辦理-每日每週') {
    return `${year}年${month}月`;
  }
  if (item.category === '定期辦理-每季') {
    const quarter = Math.ceil(month / 3);
    return `${year}年第${quarter}季`;
  }
  return `${year}年度`;
}

/**
 * Retrieve task status for a specific item at (year, month).
 */
export function getTaskStatusForPeriod(
  periodTasks: PeriodTaskMap,
  item: Pick<ComplianceItem, 'id' | 'category'>,
  year: number,
  month: number
): TaskStatus {
  const key = getItemPeriodKey(item, year, month);
  return periodTasks[key] || 'pending';
}

/**
 * Return an updated PeriodTaskMap with the new status for the item at (year, month).
 * Deletes key when set back to 'pending' to keep storage clean.
 */
export function setTaskStatusForPeriod(
  periodTasks: PeriodTaskMap,
  item: Pick<ComplianceItem, 'id' | 'category'>,
  year: number,
  month: number,
  status: TaskStatus
): PeriodTaskMap {
  const key = getItemPeriodKey(item, year, month);
  const next = { ...periodTasks };
  if (status === 'pending') {
    delete next[key];
  } else {
    next[key] = status;
  }
  return next;
}

/**
 * Load period tasks from localStorage.
 * If only legacy flat tasks exist (`twse_compliance_tasks`), migrate them cleanly
 * to the previous month (for monthly/daily items) or current year/quarter so that
 * transitioning into a new month/year starts unchecked while preserving prior records.
 */
export function loadPeriodTasks(
  items: ComplianceItem[],
  referenceDate: Date = new Date()
): PeriodTaskMap {
  if (typeof window === 'undefined') return {};

  try {
    const savedPeriod = localStorage.getItem(PERIOD_TASKS_STORAGE_KEY);
    if (savedPeriod) {
      return JSON.parse(savedPeriod) as PeriodTaskMap;
    }

    // One-time migration from legacy flat task map
    const legacyRaw = localStorage.getItem(LEGACY_TASKS_STORAGE_KEY);
    if (legacyRaw) {
      const legacyMap = JSON.parse(legacyRaw) as Record<string, TaskStatus>;
      const migrated: PeriodTaskMap = {};

      // Assign legacy monthly checkmarks to the previous month so the new month starts fresh
      const prevMonthDate = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 1, 1);
      const migYear = prevMonthDate.getFullYear();
      const migMonth = prevMonthDate.getMonth() + 1;

      Object.entries(legacyMap).forEach(([itemId, status]) => {
        if (!status || status === 'pending') return;
        const matched = items.find(i => i.id === itemId);
        if (matched) {
          const key = getItemPeriodKey(matched, migYear, migMonth);
          migrated[key] = status;
        }
      });

      localStorage.setItem(PERIOD_TASKS_STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch (e) {
    console.error('Failed to load or migrate period tasks', e);
  }

  return {};
}

export const MIN_START_YEAR = 2026;

/**
 * Collect all available years starting from 2026 up to (baseYear + 1) or selectedYear,
 * automatically adding new future years as calendar time progresses.
 */
export function getAvailableYears(
  periodTasks: PeriodTaskMap,
  baseYear: number,
  selectedYear?: number
): number[] {
  const maxYear = Math.max(baseYear + 1, selectedYear ?? baseYear, MIN_START_YEAR);
  const years = new Set<number>();
  for (let y = MIN_START_YEAR; y <= maxYear; y++) {
    years.add(y);
  }
  Object.keys(periodTasks).forEach(key => {
    const match = key.match(/^(\d{4})/);
    if (match) {
      const yr = parseInt(match[1], 10);
      if (!isNaN(yr) && yr >= MIN_START_YEAR && yr <= 2100) {
        years.add(yr);
      }
    }
  });
  return Array.from(years).sort((a, b) => a - b);
}

export interface MonthlySummaryRow {
  month: number;
  dueTotal: number;
  completed: number;
  inProgress: number;
  exempt: number;
  pending: number;
  completionRate: number;
  hasAnyRecord: boolean;
  recordedItems: {
    item: ComplianceItem;
    status: TaskStatus;
  }[];
}

/**
 * Compute per-month compliance summary across 1..12 for a given year.
 * Focuses on items scheduled in that month (regularMonth includes month) plus any item with a recorded status in that month.
 */
export function getMonthlyComplianceSummary(
  periodTasks: PeriodTaskMap,
  items: ComplianceItem[],
  year: number
): MonthlySummaryRow[] {
  const rows: MonthlySummaryRow[] = [];

  for (let m = 1; m <= 12; m++) {
    const dueItems = items.filter(i => i.regularMonth && i.regularMonth.includes(m));
    let completed = 0;
    let inProgress = 0;
    let exempt = 0;
    let pending = 0;
    const recordedItems: { item: ComplianceItem; status: TaskStatus }[] = [];

    dueItems.forEach(item => {
      const st = getTaskStatusForPeriod(periodTasks, item, year, m);
      if (st === 'completed') {
        completed++;
        recordedItems.push({ item, status: st });
      } else if (st === 'in_progress') {
        inProgress++;
        recordedItems.push({ item, status: st });
      } else if (st === 'exempt') {
        exempt++;
        recordedItems.push({ item, status: st });
      } else {
        pending++;
      }
    });

    // Also include any monthly/daily item recorded in that month even if regularMonth wasn't set
    items.forEach(item => {
      if (dueItems.some(d => d.id === item.id)) return;
      if (item.category === '定期辦理-每月' || item.category === '定期辦理-每日每週') {
        const st = getTaskStatusForPeriod(periodTasks, item, year, m);
        if (st !== 'pending') {
          recordedItems.push({ item, status: st });
        }
      }
    });

    const dueTotal = dueItems.length;
    const effectiveDone = completed + exempt;
    const completionRate = dueTotal > 0 ? Math.round((effectiveDone / dueTotal) * 100) : 0;

    rows.push({
      month: m,
      dueTotal,
      completed,
      inProgress,
      exempt,
      pending,
      completionRate,
      hasAnyRecord: recordedItems.length > 0,
      recordedItems,
    });
  }

  return rows;
}
