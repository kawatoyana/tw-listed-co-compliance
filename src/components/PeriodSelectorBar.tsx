import React, { useState } from 'react';
import {
  CalendarDays,
  History,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Users,
  Landmark,
  Presentation,
  Plus,
  X,
} from 'lucide-react';
import { ComplianceItem } from '../types/compliance';
import {
  PeriodTaskMap,
  MIN_START_YEAR,
  getAvailableYears,
  getMonthlyComplianceSummary,
} from '../utils/periodTasks';
import {
  MeetingSchedule,
  MeetingEntry,
  getMeetingDatesInMonth,
} from '../utils/meetingSchedule';

interface PeriodSelectorBarProps {
  selectedYear: number;
  selectedMonth: number;
  onChangePeriod: (year: number, month: number) => void;
  periodTasks: PeriodTaskMap;
  items: ComplianceItem[];
  onOpenHistoryModal: () => void;
  meetingSchedule: MeetingSchedule;
  onUpdateMeetingSchedule: (next: MeetingSchedule) => void;
}

export const PeriodSelectorBar: React.FC<PeriodSelectorBarProps> = ({
  selectedYear,
  selectedMonth,
  onChangePeriod,
  periodTasks,
  items,
  onOpenHistoryModal,
  meetingSchedule,
  onUpdateMeetingSchedule,
}) => {
  const now = new Date();
  const realYear = now.getFullYear();
  const realMonth = now.getMonth() + 1;
  const isCurrentPeriod = selectedYear === realYear && selectedMonth === realMonth;
  const isPastPeriod =
    selectedYear < realYear || (selectedYear === realYear && selectedMonth < realMonth);
  const isAtMinBoundary = selectedYear <= MIN_START_YEAR && selectedMonth <= 1;

  const availableYears = getAvailableYears(periodTasks, realYear, selectedYear);
  const monthlySummaries = getMonthlyComplianceSummary(
    periodTasks,
    items,
    selectedYear,
    meetingSchedule
  );

  // Draft inputs for adding new meeting dates without partial-date glitches
  const defaultDraftMonth = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  const [boardDraftDate, setBoardDraftDate] = useState<string>('');
  const [shareholderDraftDate, setShareholderDraftDate] = useState<string>('');
  const [investorConferenceDraftDate, setInvestorConferenceDraftDate] = useState<string>('');
  const [showOtherYearMeetings, setShowOtherYearMeetings] = useState(false);

  const isValidMeetingDate = (dateStr: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
    const year = Number(dateStr.split('-')[0]);
    return year >= MIN_START_YEAR && year <= 2100;
  };

  const addBoardMeeting = (dateStr: string) => {
    if (!isValidMeetingDate(dateStr)) return;
    if (meetingSchedule.boardMeetings.some(m => m.date === dateStr)) {
      setBoardDraftDate('');
      return;
    }
    const newEntry: MeetingEntry = { id: `board_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, date: dateStr };
    const sorted = [...meetingSchedule.boardMeetings, newEntry].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    onUpdateMeetingSchedule({
      ...meetingSchedule,
      boardMeetings: sorted,
    });
    setBoardDraftDate('');
  };

  const addShareholderMeeting = (dateStr: string) => {
    if (!isValidMeetingDate(dateStr)) return;
    if (meetingSchedule.shareholderMeetings.some(m => m.date === dateStr)) {
      setShareholderDraftDate('');
      return;
    }
    const newEntry: MeetingEntry = { id: `agm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, date: dateStr };
    const sorted = [...meetingSchedule.shareholderMeetings, newEntry].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    onUpdateMeetingSchedule({
      ...meetingSchedule,
      shareholderMeetings: sorted,
    });
    setShareholderDraftDate('');
  };

  const addInvestorConferenceMeeting = (dateStr: string) => {
    if (!isValidMeetingDate(dateStr)) return;
    const existing = meetingSchedule.investorConferenceMeetings || [];
    if (existing.some(m => m.date === dateStr)) {
      setInvestorConferenceDraftDate('');
      return;
    }
    const newEntry: MeetingEntry = { id: `ir_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, date: dateStr };
    const sorted = [...existing, newEntry].sort((a, b) => a.date.localeCompare(b.date));
    onUpdateMeetingSchedule({
      ...meetingSchedule,
      investorConferenceMeetings: sorted,
    });
    setInvestorConferenceDraftDate('');
  };

  const removeBoardEntry = (id: string) => {
    onUpdateMeetingSchedule({
      ...meetingSchedule,
      boardMeetings: meetingSchedule.boardMeetings.filter(m => m.id !== id),
    });
  };

  const removeShareholderEntry = (id: string) => {
    onUpdateMeetingSchedule({
      ...meetingSchedule,
      shareholderMeetings: meetingSchedule.shareholderMeetings.filter(m => m.id !== id),
    });
  };

  const removeInvestorConferenceEntry = (id: string) => {
    onUpdateMeetingSchedule({
      ...meetingSchedule,
      investorConferenceMeetings: (meetingSchedule.investorConferenceMeetings || []).filter(
        m => m.id !== id
      ),
    });
  };

  const jumpToDatePeriod = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return;
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    if (y >= MIN_START_YEAR && m >= 1 && m <= 12) {
      onChangePeriod(y, m);
    }
  };

  const handleStepMonth = (delta: number) => {
    const d = new Date(selectedYear, selectedMonth - 1 + delta, 1);
    if (d.getFullYear() < MIN_START_YEAR) return;
    onChangePeriod(d.getFullYear(), d.getMonth() + 1);
  };

  const {
    boardDates: currentMonthBoardDates,
    shareholderDates: currentMonthShareholderDates,
    investorConferenceDates: currentMonthInvestorConferenceDates,
  } = getMeetingDatesInMonth(meetingSchedule, selectedYear, selectedMonth);

  const sortedBoardAll = [...meetingSchedule.boardMeetings].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const yearBoardMeetings = sortedBoardAll.filter(m => Number(m.date.split('-')[0]) === selectedYear);
  const otherYearBoardCount = sortedBoardAll.length - yearBoardMeetings.length;

  const sortedShareholderAll = [...meetingSchedule.shareholderMeetings].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const yearShareholderMeetings = sortedShareholderAll.filter(
    m => Number(m.date.split('-')[0]) === selectedYear
  );
  const otherYearShareholderCount = sortedShareholderAll.length - yearShareholderMeetings.length;

  const sortedInvestorConferenceAll = [...(meetingSchedule.investorConferenceMeetings || [])].sort(
    (a, b) => a.date.localeCompare(b.date)
  );
  const yearInvestorConferenceMeetings = sortedInvestorConferenceAll.filter(
    m => Number(m.date.split('-')[0]) === selectedYear
  );
  const otherYearInvestorConferenceCount =
    sortedInvestorConferenceAll.length - yearInvestorConferenceMeetings.length;

  const displayedBoardMeetings = showOtherYearMeetings ? sortedBoardAll : yearBoardMeetings;
  const displayedShareholderMeetings = showOtherYearMeetings
    ? sortedShareholderAll
    : yearShareholderMeetings;
  const displayedInvestorConferenceMeetings = showOtherYearMeetings
    ? sortedInvestorConferenceAll
    : yearInvestorConferenceMeetings;

  const totalOtherYearMeetings =
    otherYearBoardCount + otherYearShareholderCount + otherYearInvestorConferenceCount;

  return (
    <div
      className={`rounded-2xl border p-3.5 sm:p-4 shadow-2xs transition-colors ${
        isCurrentPeriod
          ? 'bg-white border-slate-200'
          : isPastPeriod
          ? 'bg-indigo-50/60 border-indigo-200'
          : 'bg-sky-50/50 border-sky-200'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Active Period & Year Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              isCurrentPeriod
                ? 'bg-blue-50 text-blue-600 border border-blue-200'
                : 'bg-indigo-100 text-indigo-700 border border-indigo-200'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-800">申報歸屬期別：</span>

              {/* Year Select + Stepper */}
              <div className="inline-flex items-center bg-slate-100 rounded-lg border border-slate-200 p-0.5">
                <button
                  type="button"
                  disabled={isAtMinBoundary}
                  onClick={() => handleStepMonth(-1)}
                  title={isAtMinBoundary ? '已達系統起始期別 (2026年1月)' : '上一個月'}
                  className={`p-1 rounded transition-colors ${
                    isAtMinBoundary
                      ? 'text-slate-300 cursor-not-allowed'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-white'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <select
                  value={selectedYear}
                  onChange={(e) => onChangePeriod(Number(e.target.value), selectedMonth)}
                  aria-label="選擇年份"
                  className="bg-transparent text-xs font-bold font-mono text-slate-900 px-1.5 py-0.5 focus:outline-none cursor-pointer"
                >
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y} 年 (民國{y - 1911}年)
                    </option>
                  ))}
                </select>
                <span className="text-xs font-bold font-mono text-blue-700 pr-1.5">
                  {selectedMonth} 月
                </span>
                <button
                  type="button"
                  onClick={() => handleStepMonth(1)}
                  title="下一個月"
                  className="p-1 text-slate-500 hover:text-slate-900 hover:bg-white rounded transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {isCurrentPeriod ? (
                <span className="text-[11px] font-medium text-emerald-700">
                  · 當期本月 ({realYear}/{realMonth})
                </span>
              ) : isPastPeriod ? (
                <span className="text-[11px] font-semibold text-indigo-700">
                  · 歷史紀錄檢視 ({selectedYear}年{selectedMonth}月)
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-sky-700">
                  · 未來期別預覽 ({selectedYear}年{selectedMonth}月)
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-500 mt-1">
              「已完成/進行中」依各期別獨立留存；「免、財、稽」自動帶入後續月份，隨時可回查歷月紀錄。
            </p>
          </div>
        </div>

        {/* Right: Quick actions */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {!isCurrentPeriod && (
            <button
              type="button"
              onClick={() => onChangePeriod(realYear, realMonth)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              回到本月 ({realYear}年{realMonth}月)
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHistoryModal}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5 text-indigo-600" />
            歷年各月紀錄總覽
          </button>
        </div>
      </div>

      {/* 12 Months Quick Switcher Strip */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 grid grid-cols-6 sm:grid-cols-12 gap-1.5">
        {monthlySummaries.map((row) => {
          const isSelected = row.month === selectedMonth;
          const isRealNowMonth = selectedYear === realYear && row.month === realMonth;
          const handledCount = row.completed + row.exempt + row.finance + row.audit;
          const hasDone = handledCount > 0;
          const hasInProg = row.inProgress > 0;
          const {
            boardDates: mBoard,
            shareholderDates: mShare,
            investorConferenceDates: mConf,
          } = getMeetingDatesInMonth(meetingSchedule, selectedYear, row.month);
          const hasMeeting = mBoard.length > 0 || mShare.length > 0 || mConf.length > 0;

          return (
            <button
              key={row.month}
              type="button"
              onClick={() => onChangePeriod(selectedYear, row.month)}
              title={`${selectedYear}年${row.month}月：已處理 ${handledCount} / 當月應辦 ${row.dueTotal} 項${
                mBoard.length > 0 ? `（含董事會 ${mBoard.join(', ')}）` : ''
              }${mShare.length > 0 ? `（含股東會 ${mShare.join(', ')}）` : ''}${
                mConf.length > 0 ? `（含法說會 ${mConf.join(', ')}）` : ''
              }`}
              className={`relative py-1.5 px-1 rounded-lg text-center transition-all border ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-xs'
                  : isRealNowMonth
                  ? 'bg-blue-50 text-blue-700 border-blue-300 font-semibold hover:bg-blue-100'
                  : hasDone
                  ? 'bg-emerald-50/70 text-emerald-900 border-emerald-200 hover:bg-emerald-100/70 font-medium'
                  : 'bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100 font-medium'
              }`}
            >
              {hasMeeting && (
                <span
                  className={`absolute top-0.5 right-1 w-1.5 h-1.5 rounded-full ${
                    isSelected ? 'bg-amber-300' : 'bg-amber-500'
                  }`}
                />
              )}
              <div className="text-[11px] font-mono tabular-nums leading-tight">{row.month}月</div>
              <div className="flex items-center justify-center gap-0.5 mt-0.5 h-2.5">
                {isRealNowMonth ? (
                  <span
                    className={`text-[9px] leading-none font-bold ${
                      isSelected ? 'text-blue-100' : 'text-blue-600'
                    }`}
                  >
                    本月
                  </span>
                ) : hasDone ? (
                  <span
                    className={`text-[9px] font-mono tabular-nums leading-none ${
                      isSelected ? 'text-emerald-200' : 'text-emerald-700'
                    }`}
                  >
                    {handledCount}/{row.dueTotal}
                  </span>
                ) : hasInProg ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
                ) : (
                  <span
                    className={`text-[9px] leading-none ${
                      isSelected ? 'text-blue-200/80' : 'text-slate-300'
                    }`}
                  >
                    —
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Board Meeting, Shareholders' Meeting & Investor Conference Multi-Date Linking Row */}
      <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {/* Board Meetings (Multiple per year) */}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="text-xs font-bold text-slate-800">董事會日期</span>
              <span className="text-[11px] text-slate-400">·</span>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {selectedYear}年已排 {yearBoardMeetings.length} 場
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addBoardMeeting(boardDraftDate);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="date"
                min={`${MIN_START_YEAR}-01-01`}
                value={boardDraftDate}
                onChange={(e) => setBoardDraftDate(e.target.value)}
                onBlur={() => {
                  if (isValidMeetingDate(boardDraftDate)) {
                    addBoardMeeting(boardDraftDate);
                  }
                }}
                aria-label="新增董事會日期"
                placeholder={`${defaultDraftMonth}-01`}
                className="px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                onMouseDown={(e) => e.preventDefault()}
                disabled={!isValidMeetingDate(boardDraftDate)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isValidMeetingDate(boardDraftDate)
                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                加入場次
              </button>
            </form>
          </div>

          {/* Chronological Board Meeting List */}
          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
            {displayedBoardMeetings.length === 0 ? (
              <span className="text-slate-400">
                可於同一年度依序加入多場董事會日期（如 3月、5月、8月、11月），各該月將自動納入董事會重訊及董事會前置作業項目（不含股東會項目）。
              </span>
            ) : (
              displayedBoardMeetings.map((entry, idx) => {
                const [y, m, d] = entry.date.split('-').map(Number);
                const isSameMonth = y === selectedYear && m === selectedMonth;
                return (
                  <div
                    key={entry.id}
                    className={`inline-flex items-center rounded-lg border transition-colors ${
                      isSameMonth
                        ? 'bg-amber-50 text-amber-950 border-amber-400 font-semibold'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-amber-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => jumpToDatePeriod(entry.date)}
                      className="pl-2 pr-1 py-1 font-mono tabular-nums flex items-center gap-1 whitespace-nowrap"
                      title={`切換至 ${y}年${m}月 檢視該場董事會連動項目`}
                    >
                      <span className="text-[10px] text-amber-700 font-sans font-semibold">
                        第{idx + 1}次
                      </span>
                      <span>
                        {showOtherYearMeetings ? entry.date : `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBoardEntry(entry.id)}
                      className="pr-1.5 pl-0.5 py-1 text-slate-400 hover:text-rose-600"
                      title={`移除 ${entry.date}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            )}

            {totalOtherYearMeetings > 0 && (
              <button
                type="button"
                onClick={() => setShowOtherYearMeetings(!showOtherYearMeetings)}
                className="text-[11px] text-slate-500 hover:text-slate-800 underline ml-1 whitespace-nowrap"
              >
                {showOtherYearMeetings
                  ? `僅顯示 ${selectedYear} 年`
                  : `檢視全部年度 (+${totalOtherYearMeetings})`}
              </button>
            )}

            {currentMonthBoardDates.length > 0 && (
              <span className="text-[11px] font-semibold text-amber-700 ml-auto whitespace-nowrap">
                已連動 {selectedMonth} 月董事會 ({currentMonthBoardDates.length} 場)
              </span>
            )}
          </div>
        </div>

        {/* Shareholder Meetings (Annual / Extraordinary) */}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-bold text-slate-800">股東會日期</span>
              <span className="text-[11px] text-slate-400">·</span>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {selectedYear}年已排 {yearShareholderMeetings.length} 場
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addShareholderMeeting(shareholderDraftDate);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="date"
                min={`${MIN_START_YEAR}-01-01`}
                value={shareholderDraftDate}
                onChange={(e) => setShareholderDraftDate(e.target.value)}
                onBlur={() => {
                  if (isValidMeetingDate(shareholderDraftDate)) {
                    addShareholderMeeting(shareholderDraftDate);
                  }
                }}
                aria-label="新增股東會日期"
                className="px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                onMouseDown={(e) => e.preventDefault()}
                disabled={!isValidMeetingDate(shareholderDraftDate)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isValidMeetingDate(shareholderDraftDate)
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                加入場次
              </button>
            </form>
          </div>

          {/* Chronological Shareholder Meeting List */}
          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
            {displayedShareholderMeetings.length === 0 ? (
              <span className="text-slate-400">
                可設定股東會日期，開會當月及前月將自動納入股東會前置（提案、30日前手冊、14日前年報、前2營業日僑外資）及會後法定申報項目（不含董事會項目）。
              </span>
            ) : (
              displayedShareholderMeetings.map((entry, idx) => {
                const [y, m, d] = entry.date.split('-').map(Number);
                const isSameMonth = y === selectedYear && m === selectedMonth;
                return (
                  <div
                    key={entry.id}
                    className={`inline-flex items-center rounded-lg border transition-colors ${
                      isSameMonth
                        ? 'bg-indigo-50 text-indigo-950 border-indigo-400 font-semibold'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => jumpToDatePeriod(entry.date)}
                      className="pl-2 pr-1 py-1 font-mono tabular-nums flex items-center gap-1 whitespace-nowrap"
                      title={`切換至 ${y}年${m}月 檢視該場股東會連動項目`}
                    >
                      <span className="text-[10px] text-indigo-700 font-sans font-semibold">
                        第{idx + 1}場
                      </span>
                      <span>
                        {showOtherYearMeetings ? entry.date : `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeShareholderEntry(entry.id)}
                      className="pr-1.5 pl-0.5 py-1 text-slate-400 hover:text-rose-600"
                      title={`移除 ${entry.date}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            )}

            {currentMonthShareholderDates.length > 0 && (
              <span className="text-[11px] font-semibold text-indigo-700 ml-auto whitespace-nowrap">
                已連動 {selectedMonth} 月股東會 ({currentMonthShareholderDates.length} 場)
              </span>
            )}
          </div>
        </div>

        {/* Investor Conference (法說會日期 - Multiple per year) */}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3 flex flex-col gap-2 md:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Presentation className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span className="text-xs font-bold text-slate-800">法說會日期</span>
              <span className="text-[11px] text-slate-400">·</span>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {selectedYear}年已排 {yearInvestorConferenceMeetings.length} 場
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addInvestorConferenceMeeting(investorConferenceDraftDate);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="date"
                min={`${MIN_START_YEAR}-01-01`}
                value={investorConferenceDraftDate}
                onChange={(e) => setInvestorConferenceDraftDate(e.target.value)}
                onBlur={() => {
                  if (isValidMeetingDate(investorConferenceDraftDate)) {
                    addInvestorConferenceMeeting(investorConferenceDraftDate);
                  }
                }}
                aria-label="新增法說會日期"
                className="px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                type="submit"
                onMouseDown={(e) => e.preventDefault()}
                disabled={!isValidMeetingDate(investorConferenceDraftDate)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isValidMeetingDate(investorConferenceDraftDate)
                    ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                加入場次
              </button>
            </form>
          </div>

          {/* Chronological Investor Conference List */}
          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
            {displayedInvestorConferenceMeetings.length === 0 ? (
              <span className="text-slate-400">
                可依年度加入多場法人說明會日期，排定月份將自動納入法說會申報、簡報上傳與影音揭露項目。
              </span>
            ) : (
              displayedInvestorConferenceMeetings.map((entry, idx) => {
                const [y, m, d] = entry.date.split('-').map(Number);
                const isSameMonth = y === selectedYear && m === selectedMonth;
                return (
                  <div
                    key={entry.id}
                    className={`inline-flex items-center rounded-lg border transition-colors ${
                      isSameMonth
                        ? 'bg-teal-50 text-teal-950 border-teal-400 font-semibold'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => jumpToDatePeriod(entry.date)}
                      className="pl-2 pr-1 py-1 font-mono tabular-nums flex items-center gap-1 whitespace-nowrap"
                      title={`切換至 ${y}年${m}月 檢視該場法說會連動項目`}
                    >
                      <span className="text-[10px] text-teal-700 font-sans font-semibold">
                        第{idx + 1}場
                      </span>
                      <span>
                        {showOtherYearMeetings ? entry.date : `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeInvestorConferenceEntry(entry.id)}
                      className="pr-1.5 pl-0.5 py-1 text-slate-400 hover:text-rose-600"
                      title={`移除 ${entry.date}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            )}

            {currentMonthInvestorConferenceDates.length > 0 && (
              <span className="text-[11px] font-semibold text-teal-700 ml-auto whitespace-nowrap">
                已連動 {selectedMonth} 月法說會 ({currentMonthInvestorConferenceDates.length} 場)
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
