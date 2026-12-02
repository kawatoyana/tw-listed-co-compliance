import React, { useState, useMemo } from 'react';
import { X, History, CheckCircle2, Clock, FileDown, ArrowRight, Calendar } from 'lucide-react';
import { ComplianceItem, TaskStatus } from '../types/compliance';
import {
  PeriodTaskMap,
  getAvailableYears,
  getMonthlyComplianceSummary,
} from '../utils/periodTasks';
import { MeetingSchedule, DEFAULT_MEETING_SCHEDULE } from '../utils/meetingSchedule';

interface PeriodHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  periodTasks: PeriodTaskMap;
  items: ComplianceItem[];
  selectedYear: number;
  selectedMonth: number;
  onJumpToPeriod: (year: number, month: number) => void;
  onSelectItem: (item: ComplianceItem) => void;
  meetingSchedule?: MeetingSchedule;
}

export const PeriodHistoryModal: React.FC<PeriodHistoryModalProps> = ({
  isOpen,
  onClose,
  periodTasks,
  items,
  selectedYear,
  selectedMonth,
  onJumpToPeriod,
  onSelectItem,
  meetingSchedule = DEFAULT_MEETING_SCHEDULE,
}) => {
  const [inspectYear, setInspectYear] = useState<number>(selectedYear);

  // Sync inspectYear when modal opens
  React.useEffect(() => {
    if (isOpen) {
      setInspectYear(selectedYear);
    }
  }, [isOpen, selectedYear]);

  const now = new Date();
  const realYear = now.getFullYear();
  const realMonth = now.getMonth() + 1;

  const availableYears = useMemo(
    () => getAvailableYears(periodTasks, realYear, inspectYear),
    [periodTasks, realYear, inspectYear]
  );

  const monthlySummaries = useMemo(
    () => getMonthlyComplianceSummary(periodTasks, items, inspectYear, meetingSchedule),
    [periodTasks, items, inspectYear, meetingSchedule]
  );

  if (!isOpen) return null;

  const totalYearRecorded = monthlySummaries.reduce(
    (sum, row) => sum + row.completed + row.exempt + row.finance + row.audit + row.inProgress,
    0
  );

  const handleExportYearCSV = () => {
    const headers = [
      '歸屬年度',
      '月份',
      '當月應辦總數',
      '已完成數',
      '進行中數',
      '財務部(財)',
      '稽核部(稽)',
      '免申報(免)',
      '未開始數',
      '完成率(%)',
      '已辦理/分工明細',
    ];

    const statusLabel: Record<TaskStatus, string> = {
      completed: '已完成',
      in_progress: '進行中',
      finance: '財(財務部)',
      audit: '稽(稽核部)',
      exempt: '免申報',
      pending: '未開始',
    };

    const rows = monthlySummaries.map((row) => {
      const details = row.recordedItems
        .map((r) => `[${statusLabel[r.status]}] ${r.item.itemTitle}`)
        .join('；');
      return [
        `"${inspectYear}年 (民國${inspectYear - 1911}年)"`,
        `"${row.month}月"`,
        `"${row.dueTotal}"`,
        `"${row.completed}"`,
        `"${row.inProgress}"`,
        `"${row.finance}"`,
        `"${row.audit}"`,
        `"${row.exempt}"`,
        `"${row.pending}"`,
        `"${row.completionRate}%"`,
        `"${details.replace(/"/g, '""') || '尚無勾選紀錄'}"`,
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `上市發行人_${inspectYear}年度各月申報歷史紀錄總表.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                歷年各月申報紀錄總覽（跨月／跨年稽核檢視）
              </h2>
              <p className="text-xs text-slate-500">
                切換不同年份檢視過往每月申報完成狀況與已勾選明細，點擊月份即可切換主畫面至該期別
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={handleExportYearCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold transition-colors"
            >
              <FileDown className="w-3.5 h-3.5 text-blue-600" />
              匯出 {inspectYear} 年度彙總 CSV
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Year Switcher Bar */}
        <div className="px-5 py-3 bg-white border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-600">選擇查閱年度：</span>
            {availableYears.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setInspectYear(y)}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all border ${
                  inspectYear === y
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {y}年 (民國{y - 1911})
                {y === realYear && ' · 今年'}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-500 font-mono">
            {inspectYear} 年度累計異動紀錄：{totalYearRecorded} 筆次
          </span>
        </div>

        {/* 12 Months Grid */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 bg-slate-50/50">
          {monthlySummaries.map((row) => {
            const isCurrentlySelected = inspectYear === selectedYear && row.month === selectedMonth;
            const isRealNow = inspectYear === realYear && row.month === realMonth;

            return (
              <div
                key={row.month}
                className={`bg-white rounded-xl border p-3.5 flex flex-col justify-between transition-all ${
                  isCurrentlySelected
                    ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                    : row.hasAnyRecord
                    ? 'border-emerald-200 hover:border-emerald-400 shadow-2xs'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  {/* Month card header */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-bold text-sm text-slate-900 font-mono">
                        {inspectYear}年 {row.month}月
                      </span>
                      {isRealNow && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 font-bold">
                          本月
                        </span>
                      )}
                      {isCurrentlySelected && !isRealNow && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700 font-bold">
                          檢視中
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-700">
                      {row.completionRate}%
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-2">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${row.completionRate}%` }}
                    />
                  </div>

                  {/* Counters */}
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-2.5 flex-wrap gap-1">
                    <span>應辦 {row.dueTotal} 項</span>
                    <div className="flex items-center gap-1.5 font-mono">
                      <span className="text-emerald-700 font-semibold">完 {row.completed}</span>
                      <span className="text-blue-600 font-semibold">進 {row.inProgress}</span>
                      {row.finance > 0 && <span className="text-indigo-600 font-semibold">財 {row.finance}</span>}
                      {row.audit > 0 && <span className="text-amber-600 font-semibold">稽 {row.audit}</span>}
                      {row.exempt > 0 && <span className="text-purple-600">免 {row.exempt}</span>}
                    </div>
                  </div>

                  {/* Recorded Items preview list */}
                  {row.recordedItems.length > 0 ? (
                    <div className="space-y-1 max-h-28 overflow-y-auto pr-1 border-t border-slate-100 pt-2">
                      {row.recordedItems.map(({ item, status }) => (
                        <div
                          key={item.id}
                          onClick={() => onSelectItem(item)}
                          className="flex items-center gap-1.5 text-[11px] text-slate-700 hover:text-blue-700 cursor-pointer py-0.5"
                          title="點擊查看項目詳情"
                        >
                          {status === 'completed' ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                          ) : status === 'in_progress' ? (
                            <Clock className="w-3 h-3 text-blue-500 shrink-0" />
                          ) : status === 'finance' ? (
                            <span className="text-[9px] px-1 bg-indigo-50 text-indigo-700 rounded font-bold shrink-0">
                              財
                            </span>
                          ) : status === 'audit' ? (
                            <span className="text-[9px] px-1 bg-amber-50 text-amber-700 rounded font-bold shrink-0">
                              稽
                            </span>
                          ) : (
                            <span className="text-[9px] px-1 bg-purple-50 text-purple-600 rounded shrink-0">
                              免
                            </span>
                          )}
                          <span className="truncate">{item.itemTitle}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 italic py-3 text-center border-t border-slate-100">
                      尚無已完成或進行中紀錄
                    </div>
                  )}
                </div>

                {/* Jump to period action */}
                <button
                  type="button"
                  onClick={() => {
                    onJumpToPeriod(inspectYear, row.month);
                    onClose();
                  }}
                  className="mt-3 w-full py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white transition-colors"
                >
                  <span>切換至 {inspectYear}年{row.month}月 檢視／編輯</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
