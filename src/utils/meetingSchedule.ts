import { ComplianceItem } from '../types/compliance';

export interface MeetingEntry {
  id: string;
  date: string; // 'YYYY-MM-DD'
}

export interface MeetingSchedule {
  boardMeetings: MeetingEntry[];
  shareholderMeetings: MeetingEntry[];
}

export const MEETING_SCHEDULE_STORAGE_KEY = 'twse_compliance_meeting_schedule';

export const DEFAULT_MEETING_SCHEDULE: MeetingSchedule = {
  boardMeetings: [],
  shareholderMeetings: [],
};

/**
 * Compliance item IDs that must be reviewed/filed/announced when a Board Meeting (董事會) is held in that month.
 */
export const BOARD_MEETING_LINKED_ITEM_IDS = new Set<string>([
  'IRREG-24-MATERIAL-INFO',          // 重大訊息輸入公開資訊觀測站 (董事會決議次一營業日開盤前2小時)
  'IRREG-MAT-DIRECTOR-OPINION',      // 獨立董事或審計委員會成員反對或保留意見及議事錄揭露 (召開日起2日內)
  'IRREG-37-38-GOVERNANCE-OFFICER',  // 董事會組成、功能性委員會及公司治理主管設置異動申報 (變動後2日內)
  'IRREG-35-36-EXECUTIVE-CHANGE',    // 會計主管、內部稽核主管任免異動申報 (經董事會決議2日內)
  'IRREG-48-54-EMPLOYEE-COMP',       // 員工酬勞、董監事酬勞及基層員工調薪分派資訊申報 (董事會決議後2日內)
  'IRREG-22-ASSET-ACQUISITION',      // 取得或處分重大資產、併購及衍生性商品損失申報
  'IRREG-MAT-KEY-MANAGEMENT',        // 董事長、總經理、發言人及重要主管變動重大訊息
  'IRREG-MAT-AUDITOR-CHANGE',        // 更換主辦簽證會計師重大訊息
  'IRREG-05-AGM-PRE',                // 召開股東常會前置作業 (董事會決議開會日期及股利)
  'IRREG-08-DIV-RIGHT',              // 除權除息公告及停止過戶手續 (董事會決議基準日)
  'IRREG-34-PRIVATE-PLACEMENT',      // 私募有價證券申報作業 (董事會決議私募)
  'IRREG-42-BUYBACK',                // 買回本公司股份 (實施庫藏股) 決議申報
  'IRREG-MAT-CAPITAL-REDUCTION',     // 董事會決議減資申報
  'IRREG-25-26-PRESS-HALT',          // 重大訊息說明記者會及暫停／恢復交易申請
]);

/**
 * Compliance item IDs that must be reviewed/filed/announced when a Shareholders' Meeting (股東會) is held in that month.
 */
export const SHAREHOLDER_MEETING_LINKED_ITEM_IDS = new Set<string>([
  'IRREG-05-AGM-PRE',                // 股東常會前置作業 (開會14日前年報、開會前2營業日僑外投資持股)
  'IRREG-05-AGM-POST',               // 股東常會閉會後法定申報 (次一營業日重訊、當日決議當選、20日內議事錄、10日內董監聲明書)
  'IRREG-06-07-EGM',                 // 召開股東臨時會洽辦及會後申報
  'IRREG-08-DIV-RIGHT',              // 除權公告、除息公告、發放股利及停止過戶手續
  'IRREG-24-MATERIAL-INFO',          // 股東會重要決議重大訊息
  'IRREG-37-38-GOVERNANCE-OFFICER',  // 改選後董事會組成及功能性委員會異動申報
]);

export interface ItemMeetingTrigger {
  boardDatesInMonth: string[];
  shareholderDatesInMonth: string[];
  upcomingNextMonthShareholderDates: string[];
  isTriggered: boolean;
}

export function loadMeetingSchedule(): MeetingSchedule {
  if (typeof window === 'undefined') return DEFAULT_MEETING_SCHEDULE;
  try {
    const raw = localStorage.getItem(MEETING_SCHEDULE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MeetingSchedule>;
      return {
        boardMeetings: Array.isArray(parsed.boardMeetings) ? parsed.boardMeetings : [],
        shareholderMeetings: Array.isArray(parsed.shareholderMeetings) ? parsed.shareholderMeetings : [],
      };
    }
  } catch (e) {
    console.error('Failed to load meeting schedule', e);
  }
  return DEFAULT_MEETING_SCHEDULE;
}

function matchesYearMonth(dateStr: string, year: number, month: number): boolean {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [yStr, mStr] = dateStr.split('-');
  return Number(yStr) === year && Number(mStr) === month;
}

export function getMeetingDatesInMonth(
  schedule: MeetingSchedule,
  year: number,
  month: number
): { boardDates: string[]; shareholderDates: string[] } {
  const boardDates = schedule.boardMeetings
    .map(m => m.date)
    .filter(d => matchesYearMonth(d, year, month))
    .sort();
  const shareholderDates = schedule.shareholderMeetings
    .map(m => m.date)
    .filter(d => matchesYearMonth(d, year, month))
    .sort();
  return { boardDates, shareholderDates };
}

export function getItemMeetingTrigger(
  itemId: string,
  year: number,
  month: number,
  schedule: MeetingSchedule
): ItemMeetingTrigger {
  const { boardDates, shareholderDates } = getMeetingDatesInMonth(schedule, year, month);

  // Also check if a Shareholder Meeting is in the next month (for 30-day pre-AGM filing like 議事手冊上傳)
  const nextMonthDate = new Date(year, month, 1); // month is 1-based so (year, month, 1) is next month
  const nextY = nextMonthDate.getFullYear();
  const nextM = nextMonthDate.getMonth() + 1;
  const nextShareholderDates = schedule.shareholderMeetings
    .map(m => m.date)
    .filter(d => matchesYearMonth(d, nextY, nextM))
    .sort();

  const matchedBoard = BOARD_MEETING_LINKED_ITEM_IDS.has(itemId) ? boardDates : [];
  const matchedShareholder = SHAREHOLDER_MEETING_LINKED_ITEM_IDS.has(itemId) ? shareholderDates : [];
  const matchedNextPre =
    (itemId === 'IRREG-05-AGM-PRE' || itemId === 'IRREG-06-07-EGM') ? nextShareholderDates : [];

  return {
    boardDatesInMonth: matchedBoard,
    shareholderDatesInMonth: matchedShareholder,
    upcomingNextMonthShareholderDates: matchedNextPre,
    isTriggered:
      matchedBoard.length > 0 || matchedShareholder.length > 0 || matchedNextPre.length > 0,
  };
}

/**
 * Unified single source of truth for whether an item belongs to the target month's "當月申報項目":
 * Includes regular monthly/quarterly/annual items scheduled for `month` PLUS any Board/Shareholder meeting items
 * triggered by meeting dates in `(year, month)`.
 */
export function isItemDueInMonth(
  item: ComplianceItem,
  year: number,
  month: number,
  schedule: MeetingSchedule
): boolean {
  if (item.regularMonth && item.regularMonth.includes(month)) {
    return true;
  }
  const trigger = getItemMeetingTrigger(item.id, year, month, schedule);
  return trigger.isTriggered;
}
