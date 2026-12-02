import React from 'react';
import { CalendarDays, History, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { ComplianceItem } from '../types/compliance';
import { PeriodTaskMap, MIN_START_YEAR, getAvailableYears, getMonthlyComplianceSummary } from '../utils/periodTasks';

interface PeriodSelectorBarProps {
  selectedYear: number;
  selectedMonth: number;
  onChangePeriod: (year: number, month: number) => void;
  periodTasks: PeriodTaskMap;
  items: ComplianceItem[];
  onOpenHistoryModal: () => void;
}

export const PeriodSelectorBar: React.FC<PeriodSelectorBarProps> = ({
  selectedYear,
  selectedMonth,
  onChangePeriod,
  periodTasks,
  items,
  onOpenHistoryModal,
}) => {
  const now = new Date();
  const realYear = now.getFullYear();
  const realMonth = now.getMonth() + 1;
  const isCurrentPeriod = selectedYear === realYear && selectedMonth === realMonth;
  const isPastPeriod =
    selectedYear < realYear || (selectedYear === realYear && selectedMonth < realMonth);
  const isAtMinBoundary = selectedYear <= MIN_START_YEAR && selectedMonth <= 1;

  const availableYears = getAvailableYears(periodTasks, realYear, selectedYear);
  const monthlySummaries = getMonthlyComplianceSummary(periodTasks, items, selectedYear);

  const handleStepMonth = (delta: number) => {
    const d = new Date(selectedYear, selectedMonth - 1 + delta, 1);
    if (d.getFullYear() < MIN_START_YEAR) return;
    onChangePeriod(d.getFullYear(), d.getMonth() + 1);
  };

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
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                  ● 當期本月 ({realYear}/{realMonth})
                </span>
              ) : isPastPeriod ? (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-600 text-white shadow-2xs">
                  歷史紀錄檢視 ({selectedYear}年{selectedMonth}月)
                </span>
              ) : (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-600 text-white shadow-2xs">
                  未來期別預覽 ({selectedYear}年{selectedMonth}月)
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-500 mt-1">
              每月／每季／每年勾選進度皆獨立封存紀錄，換月與跨年會自動開啟新期別待辦，並可隨時切回查詢歷月與歷年申報紀錄。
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
          const hasDone = row.completed + row.exempt > 0;
          const hasInProg = row.inProgress > 0;

          return (
            <button
              key={row.month}
              type="button"
              onClick={() => onChangePeriod(selectedYear, row.month)}
              title={`${selectedYear}年${row.month}月：已完成 ${row.completed} / 應辦 ${row.dueTotal} 項`}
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
              <div className="text-[11px] font-mono leading-tight">{row.month}月</div>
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
                    className={`text-[9px] font-mono leading-none ${
                      isSelected ? 'text-emerald-200' : 'text-emerald-700'
                    }`}
                  >
                    {row.completed + row.exempt}/{row.dueTotal}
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
    </div>
  );
};
