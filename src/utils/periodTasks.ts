import { ComplianceItem, TaskStatus } from '../types/compliance';
import {
  MeetingSchedule,
  DEFAULT_MEETING_SCHEDULE,
  isItemDueInMonth,
} from './meetingSchedule';

export type PeriodTaskMap = Record<string, TaskStatus>;

export const PERIOD_TASKS_STORAGE_KEY = 'twse_compliance_period_tasks';
export const LEGACY_TASKS_STORAGE_KEY = 'twse_compliance_tasks';
export const MIN_START_YEAR = 2026;

/**
 * Statuses that automatically carry forward to subsequent months/quarters/years:
 * - 'exempt': 免 (免申報 / 本公司不適用)
 * - 'finance': 財 (財務部自行申報)
 * - 'audit': 稽 (稽核部自行申報)
 */
export const CARRY_OVER_STATUSES: ReadonlySet<TaskStatus> = new Set<TaskStatus>([
  'exempt',
  'finance',
  'audit',
]);

export function isCarryOverStatus(status: TaskStatus): boolean {
  return CARRY_OVER_STATUSES.has(status);
}

/**
 * Determine the period-scoped storage key for a compliance item at a given (year, month).
 * - Monthly, Daily/Weekly, and Irregular items: scoped to YYYY-MM (e.g. "2026-12:REG-M-10-1")
 * - Quarterly items: scoped to YYYY-Q# (e.g. "2026-Q4:REG-Q-FIN-Q3")
 * - Annual & Pre-IPO items: scoped to YYYY (e.g. "2026:REG-Y-03-31")
 */
export function getItemPeriodKey(
  item: Pick<ComplianceItem, 'id' | 'category'>,
  year: number,
  month: number
): string {
  if (
    item.category === '定期辦理-每月' ||
    item.category === '定期辦理-每日每週' ||
    item.category === '不定期辦理事項'
  ) {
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
  if (
    item.category === '定期辦理-每月' ||
    item.category === '定期辦理-每日每週' ||
    item.category === '不定期辦理事項'
  ) {
    return `${year}年${month}月`;
  }
  if (item.category === '定期辦理-每季') {
    const quarter = Math.ceil(month / 3);
    return `${year}年第${quarter}季`;
  }
  return `${year}年度`;
}

/**
 * Convert a period prefix ("YYYY-MM", "YYYY-Q#", or "YYYY") into a comparable month ordinal.
 */
function parsePeriodPrefixOrdinal(prefix: string): number | null {
  const ym = prefix.match(/^(\d{4})-(\d{2})$/);
  if (ym) {
    return parseInt(ym[1], 10) * 12 + parseInt(ym[2], 10);
  }
  const yq = prefix.match(/^(\d{4})-Q([1-4])$/);
  if (yq) {
    const qStartMonth = (parseInt(yq[2], 10) - 1) * 3 + 1;
    return parseInt(yq[1], 10) * 12 + qStartMonth;
  }
  const yr = prefix.match(/^(\d{4})$/);
  if (yr) {
    return parseInt(yr[1], 10) * 12 + 1;
  }
  return null;
}

/**
 * Retrieve task status for a specific item at (year, month).
 * Automatically carries forward 'exempt' (免), 'finance' (財), and 'audit' (稽)
 * from earlier periods unless overridden in the target period or an intermediate period.
 */
export function getTaskStatusForPeriod(
  periodTasks: PeriodTaskMap,
  item: Pick<ComplianceItem, 'id' | 'category'>,
  year: number,
  month: number
): TaskStatus {
  const exactKey = getItemPeriodKey(item, year, month);
  if (exactKey in periodTasks) {
    return periodTasks[exactKey];
  }

  const targetOrdinal = year * 12 + month;
  const suffix = `:${item.id}`;
  let latestOrdinal = -1;
  let latestStatus: TaskStatus | null = null;

  for (const [key, val] of Object.entries(periodTasks)) {
    if (!key.endsWith(suffix)) continue;
    const prefix = key.slice(0, key.length - suffix.length);
    const ord = parsePeriodPrefixOrdinal(prefix);
    if (ord !== null && ord <= targetOrdinal && ord > latestOrdinal) {
      latestOrdinal = ord;
      latestStatus = val;
    }
  }

  if (latestStatus && isCarryOverStatus(latestStatus)) {
    return latestStatus;
  }

  return 'pending';
}

/**
 * Check whether an item's status at (year, month) is inherited (auto carried over from an earlier period)
 * rather than explicitly set in this exact period.
 */
export function isStatusCarriedOver(
  periodTasks: PeriodTaskMap,
  item: Pick<ComplianceItem, 'id' | 'category'>,
  year: number,
  month: number
): boolean {
  const exactKey = getItemPeriodKey(item, year, month);
  if (exactKey in periodTasks) return false;
  const resolved = getTaskStatusForPeriod(periodTasks, item, year, month);
  return isCarryOverStatus(resolved);
}

/**
 * Return an updated PeriodTaskMap with the new status for the item at (year, month).
 * Preserves an explicit 'pending' entry when overriding an earlier carry-over status ('exempt'/'finance'/'audit').
 */
export function setTaskStatusForPeriod(
  periodTasks: PeriodTaskMap,
  item: Pick<ComplianceItem, 'id' | 'category'>,
  year: number,
  month: number,
  status: TaskStatus
): PeriodTaskMap {
  const exactKey = getItemPeriodKey(item, year, month);
  const next = { ...periodTasks };

  if (status === 'pending') {
    delete next[exactKey];
    // If deleting exactKey causes an earlier carry-over status to surface, store explicit 'pending' override
    const fallbackStatus = getTaskStatusForPeriod(next, item, year, month);
    if (isCarryOverStatus(fallbackStatus)) {
      next[exactKey] = 'pending';
    }
  } else {
    next[exactKey] = status;
  }

  return next;
}

/**
 * Load period tasks from localStorage.
 * Migrates legacy flat tasks cleanly if present.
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

    const legacyRaw = localStorage.getItem(LEGACY_TASKS_STORAGE_KEY);
    if (legacyRaw) {
      const legacyMap = JSON.parse(legacyRaw) as Record<string, TaskStatus>;
      const migrated: PeriodTaskMap = {};

      const prevMonthDate = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 1, 1);
      const migYear = Math.max(MIN_START_YEAR, prevMonthDate.getFullYear());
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
  finance: number;
  audit: number;
  pending: number;
  completionRate: number;
  hasAnyRecord: boolean;
  recordedItems: {
    item: ComplianceItem;
    status: TaskStatus;
  }[];
}

/**
 * Compute per-month compliance summary across 1..12 for a given year,
 * including regular scheduled items and Board/Shareholder meeting triggered items.
 */
export function getMonthlyComplianceSummary(
  periodTasks: PeriodTaskMap,
  items: ComplianceItem[],
  year: number,
  meetingSchedule: MeetingSchedule = DEFAULT_MEETING_SCHEDULE
): MonthlySummaryRow[] {
  const rows: MonthlySummaryRow[] = [];

  for (let m = 1; m <= 12; m++) {
    const dueItems = items.filter(i => isItemDueInMonth(i, year, m, meetingSchedule));
    let completed = 0;
    let inProgress = 0;
    let exempt = 0;
    let finance = 0;
    let audit = 0;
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
      } else if (st === 'finance') {
        finance++;
        recordedItems.push({ item, status: st });
      } else if (st === 'audit') {
        audit++;
        recordedItems.push({ item, status: st });
      } else {
        pending++;
      }
    });

    const dueTotal = dueItems.length;
    const effectiveDone = completed + exempt + finance + audit;
    const completionRate = dueTotal > 0 ? Math.round((effectiveDone / dueTotal) * 100) : 0;

    rows.push({
      month: m,
      dueTotal,
      completed,
      inProgress,
      exempt,
      finance,
      audit,
      pending,
      completionRate,
      hasAnyRecord: recordedItems.length > 0,
      recordedItems,
    });
  }

  return rows;
}
