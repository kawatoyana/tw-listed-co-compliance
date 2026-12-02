import { ComplianceItem } from '../types/compliance';

export interface MeetingEntry {
  id: string;
  date: string; // 'YYYY-MM-DD'
}

export interface MeetingSchedule {
  boardMeetings: MeetingEntry[];
  shareholderMeetings: MeetingEntry[];
  investorConferenceMeetings: MeetingEntry[];
}

export const MEETING_SCHEDULE_STORAGE_KEY = 'twse_compliance_meeting_schedule';

export const DEFAULT_MEETING_SCHEDULE: MeetingSchedule = {
  boardMeetings: [],
  shareholderMeetings: [],
  investorConferenceMeetings: [],
};

/**
 * Core items strictly tied to Board Meetings (董事會相關項目，不含股東會會前/會後項目).
 */
export const BOARD_MEETING_LINKED_ITEM_IDS = new Set<string>([
  'IRREG-24-MATERIAL-INFO',          // 重大訊息輸入公開資訊觀測站 (董事會決議次一營業日開盤前2小時)
  'IRREG-05-AGM-PRE-1',              // (1) 董事會決議開會日期前：事前登記作業
  'IRREG-05-AGM-PRE-2',              // (2) 董事會決議開會日及股利：次一營業日開盤前2小時重訊
  'IRREG-05-AGM-PRE-3',              // (3) 停止過戶前至少12個營業日前：公告開會事由及停止過戶並上傳董事會議事錄
  'IRREG-05-AGM-PRE-5',              // (5) 董事會決議候選人名單後2日內或開會40日前：公告候選人名單及未列入理由
]);

/**
 * Items triggered in month M-1 before a Shareholders' Meeting (e.g., 30-day pre-AGM notice/handbook & nomination/proposal announcement).
 */
const AGM_NEXT_MONTH_PRE_ITEM_IDS = new Set<string>([
  'IRREG-05-AGM-PRE-4',              // (4) 受理提名與股東提案截止後2日內：公告被提名人與提案內容
  'IRREG-05-AGM-PRE-6',              // (6) 股東會開會30日前：上傳開會通知書、委託書、議事手冊(含英文版)
]);

/**
 * Core items strictly tied to Shareholders' Meetings (股東會相關項目，不含董事會決議項目).
 */
export const SHAREHOLDER_MEETING_LINKED_ITEM_IDS = new Set<string>([
  'IRREG-05-AGM-PRE-4',              // (4) 受理提名與股東提案截止後2日內：公告被提名人與提案內容
  'IRREG-05-AGM-PRE-6',              // (6) 股東會開會30日前：上傳開會通知書、委託書、議事手冊(含英文版)
  'IRREG-05-AGM-PRE-7',              // (7) 股東會開會14日前：上傳股東會年報(含英文版)及前十大股東相互關係表
  'IRREG-05-AGM-PRE-8',              // (8) 股東會前2個營業日：申報僑外投資持股情形
  'IRREG-05-AGM-POST',               // 股東常會閉會後法定申報 (次一營業日重訊、當日決議、20日內議事錄)
  'IRREG-24-MATERIAL-INFO',          // 股東會重要決議重大訊息
]);

/**
 * Core routine compliance item IDs that apply to an Investor Conference (法人說明會) held in that month.
 */
export const INVESTOR_CONFERENCE_LINKED_ITEM_IDS = new Set<string>([
  'IRREG-33-INVESTOR-CONF',          // 法人說明會（法說會）申報轉重訊、簡報上傳及錄音影音揭露
]);

export interface ItemMeetingTrigger {
  boardDatesInMonth: string[];
  shareholderDatesInMonth: string[];
  investorConferenceDatesInMonth: string[];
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
        investorConferenceMeetings: Array.isArray(parsed.investorConferenceMeetings)
          ? parsed.investorConferenceMeetings
          : [],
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
): { boardDates: string[]; shareholderDates: string[]; investorConferenceDates: string[] } {
  const boardDates = (schedule.boardMeetings || [])
    .map(m => m.date)
    .filter(d => matchesYearMonth(d, year, month))
    .sort();
  const shareholderDates = (schedule.shareholderMeetings || [])
    .map(m => m.date)
    .filter(d => matchesYearMonth(d, year, month))
    .sort();
  const investorConferenceDates = (schedule.investorConferenceMeetings || [])
    .map(m => m.date)
    .filter(d => matchesYearMonth(d, year, month))
    .sort();
  return { boardDates, shareholderDates, investorConferenceDates };
}

export function getItemMeetingTrigger(
  itemId: string,
  year: number,
  month: number,
  schedule: MeetingSchedule
): ItemMeetingTrigger {
  const { boardDates, shareholderDates, investorConferenceDates } = getMeetingDatesInMonth(
    schedule,
    year,
    month
  );

  // Also check if a Shareholder Meeting is in the next month (for 30-40 day pre-AGM filing like 議事手冊上傳)
  const nextMonthDate = new Date(year, month, 1); // month is 1-based so (year, month, 1) is next month
  const nextY = nextMonthDate.getFullYear();
  const nextM = nextMonthDate.getMonth() + 1;
  const nextShareholderDates = (schedule.shareholderMeetings || [])
    .map(m => m.date)
    .filter(d => matchesYearMonth(d, nextY, nextM))
    .sort();

  const matchedBoard = BOARD_MEETING_LINKED_ITEM_IDS.has(itemId) ? boardDates : [];
  const matchedShareholder = SHAREHOLDER_MEETING_LINKED_ITEM_IDS.has(itemId) ? shareholderDates : [];
  const matchedInvestorConf = INVESTOR_CONFERENCE_LINKED_ITEM_IDS.has(itemId)
    ? investorConferenceDates
    : [];
  const matchedNextPre = AGM_NEXT_MONTH_PRE_ITEM_IDS.has(itemId) ? nextShareholderDates : [];

  return {
    boardDatesInMonth: matchedBoard,
    shareholderDatesInMonth: matchedShareholder,
    investorConferenceDatesInMonth: matchedInvestorConf,
    upcomingNextMonthShareholderDates: matchedNextPre,
    isTriggered:
      matchedBoard.length > 0 ||
      matchedShareholder.length > 0 ||
      matchedInvestorConf.length > 0 ||
      matchedNextPre.length > 0,
  };
}

/**
 * Unified single source of truth for whether an item belongs to the target month's "當月申報項目":
 * Includes regular monthly/quarterly/annual items scheduled for `month` PLUS any Board/Shareholder/Investor Conference
 * meeting items triggered by meeting dates in `(year, month)`.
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
