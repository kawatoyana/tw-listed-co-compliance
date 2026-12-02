import React, { useState, useEffect } from 'react';
import { CheckSquare, Check, Clock, FileDown, Trash2, ChevronDown } from 'lucide-react';
import { ComplianceItem, TaskStatus } from '../types/compliance';

export interface CustomTask {
  id: string;
  title: string;
  timing: string;
  deadlineDate: string;
  mopsPath?: string;
  legalRef: string;
  status: TaskStatus;
  note?: string;
}

interface ChecklistTrackerProps {
  items: ComplianceItem[];
  tasks: Record<string, TaskStatus>;
  onUpdateStatus: (itemId: string, status: TaskStatus) => void;
  customTasks: CustomTask[];
  onUpdateCustomStatus: (taskId: string, status: TaskStatus) => void;
  onDeleteCustomTask: (taskId: string) => void;
  onSelectItem: (item: ComplianceItem) => void;
  selectedYear?: number;
  selectedMonth?: number;
}

export const ChecklistTracker: React.FC<ChecklistTrackerProps> = ({
  items,
  tasks,
  onUpdateStatus,
  customTasks,
  onUpdateCustomStatus,
  onDeleteCustomTask,
  onSelectItem,
  selectedYear,
  selectedMonth,
}) => {
  const now = new Date();
  const activeYear = selectedYear ?? now.getFullYear();
  const activeMonth = selectedMonth ?? now.getMonth() + 1;

  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [openStatusMenu, setOpenStatusMenu] = useState<{
    taskId: string;
    taskType: 'standard' | 'custom';
    currentStatus: TaskStatus;
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);

  useEffect(() => {
    if (!openStatusMenu) return;
    const closeMenu = () => setOpenStatusMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenStatusMenu(null);
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    window.addEventListener('resize', closeMenu);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openStatusMenu]);

  const handleOpenStatusMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    taskId: string,
    taskType: 'standard' | 'custom',
    currentStatus: TaskStatus
  ) => {
    e.stopPropagation();
    if (openStatusMenu?.taskId === taskId) {
      setOpenStatusMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 210;
    setOpenStatusMenu({
      taskId,
      taskType,
      currentStatus,
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left: Math.min(rect.left, window.innerWidth - 190),
      openUpward,
    });
  };

  // Tracked regular items
  const trackedRegularItems = items.map(item => ({
    type: 'standard' as const,
    id: item.id,
    title: item.itemTitle,
    category: item.category,
    timing: item.timing,
    mopsPath: item.mopsPath,
    legalBasis: item.legalBasis,
    status: tasks[item.id] || 'pending',
    originalItem: item,
  }));

  // Tracked custom calculated items
  const trackedCustomItems = customTasks.map(ct => ({
    type: 'custom' as const,
    id: ct.id,
    title: ct.title,
    category: '事件推算待辦',
    timing: `${ct.deadlineDate} (${ct.timing})`,
    mopsPath: ct.mopsPath || '',
    legalBasis: ct.legalRef,
    status: ct.status,
  }));

  const allTracked = [...trackedCustomItems, ...trackedRegularItems];

  const total = allTracked.length;
  const completedOnly = allTracked.filter(t => t.status === 'completed').length;
  const financeCount = allTracked.filter(t => t.status === 'finance').length;
  const auditCount = allTracked.filter(t => t.status === 'audit').length;
  const exemptCount = allTracked.filter(t => t.status === 'exempt').length;
  const completed = completedOnly + financeCount + auditCount + exemptCount;
  const inProgress = allTracked.filter(t => t.status === 'in_progress').length;
  const pending = allTracked.filter(t => t.status === 'pending').length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  const filtered = allTracked.filter(t => {
    if (filterStatus === 'ALL') return true;
    return t.status === filterStatus;
  });

  const handleExportCSV = () => {
    const headers = ['申報歸屬期別', '項目編號', '類別', '申報時程', '事項名稱', '狀態', '觀測站路徑', '法令依據'];
    const rows = allTracked.map(t => [
      `"${activeYear}年${activeMonth}月"`,
      `"${t.id}"`,
      `"${t.category}"`,
      `"${t.timing}"`,
      `"${t.title.replace(/"/g, '""')}"`,
      `"${t.status}"`,
      `"${t.mopsPath}"`,
      `"${t.legalBasis.replace(/"/g, '""')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `上市發行人申報待辦清單_${activeYear}-${String(activeMonth).padStart(2, '0')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Progress & Summary Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <CheckSquare className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">
                公司申報業務落實與進度追蹤
              </h2>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                {activeYear}年{activeMonth}月
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              實時掌握 {activeYear}年{activeMonth}月 各業務主管之定期申報與重大事件申報辦理狀態（依月／季／年獨立留存紀錄）
            </p>
          </div>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <FileDown className="w-4 h-4 text-slate-500" />
            匯出 {activeYear}年{activeMonth}月 稽核 CSV
          </button>
        </div>

        {/* Progress bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              整體申報完成度
            </span>
            <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
              {percentage}% ({completed}/{total} 項)
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full transition-all duration-300"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 mt-5 pt-4 border-t border-slate-100 flex-wrap">
          <span className="text-xs text-slate-400 mr-1">狀態篩選：</span>
          {[
            { id: 'ALL', label: `全部 (${total})` },
            { id: 'pending', label: `待處理 (${pending})` },
            { id: 'in_progress', label: `進行中 (${inProgress})` },
            { id: 'completed', label: `已完成 (${completedOnly})` },
            { id: 'finance', label: `財 (${financeCount})` },
            { id: 'audit', label: `稽 (${auditCount})` },
            { id: 'exempt', label: `免申報 (${exemptCount})` },
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setFilterStatus(f.id)}
              className={`px-3 py-1 text-xs rounded-lg font-medium transition-colors ${
                filterStatus === f.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Task List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            此篩選條件下無任何項目
          </div>
        ) : (
          filtered.map(task => {
            const isCompleted = task.status === 'completed';

            const statusBadgeConfig: Record<
              TaskStatus,
              { content: React.ReactNode; title: string; badgeClass: string }
            > = {
              pending: {
                content: (
                  <span className="w-3.5 h-3.5 rounded-full border-[1.5px] border-slate-300 inline-block" />
                ),
                title: '點擊選擇狀態（已完成 / 進行中 / 財務部 / 稽核部 / 免申報）',
                badgeClass:
                  'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
              },
              completed: {
                content: <Check className="w-3.5 h-3.5 stroke-[2.75]" />,
                title: '已完成（點擊切換狀態或取消）',
                badgeClass:
                  'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70',
              },
              in_progress: {
                content: <Clock className="w-3.5 h-3.5" />,
                title: '進行中（點擊切換狀態或取消）',
                badgeClass:
                  'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100/70',
              },
              finance: {
                content: <span className="font-bold leading-none">財</span>,
                title: '財務部（自動帶入下月；點擊切換狀態）',
                badgeClass:
                  'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100/70',
              },
              audit: {
                content: <span className="font-bold leading-none">稽</span>,
                title: '稽核部（自動帶入下月；點擊切換狀態）',
                badgeClass:
                  'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/70',
              },
              exempt: {
                content: <span className="font-bold leading-none">免</span>,
                title: '免申報（自動帶入下月；點擊切換狀態）',
                badgeClass:
                  'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100/70',
              },
            };

            const currentBadge = statusBadgeConfig[task.status];

            return (
              <div
                key={task.id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  {/* Single Compact Status Badge Menu Trigger */}
                  <div className="pt-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleOpenStatusMenu(e, task.id, task.type, task.status)}
                      title={currentBadge.title}
                      aria-label={currentBadge.title}
                      className={`inline-flex items-center justify-center gap-1 min-w-[46px] h-7 px-2 rounded-lg text-xs border transition-colors ${currentBadge.badgeClass}`}
                    >
                      {currentBadge.content}
                      <ChevronDown className="w-3 h-3 opacity-50 shrink-0" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-[11px] font-mono px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-medium">
                        {task.timing}
                      </span>
                      <span className="text-xs text-slate-400">
                        {task.category}
                      </span>
                      {task.type === 'custom' && (
                        <span className="text-[10px] bg-purple-50 text-purple-700 px-1.5 py-0.2 rounded border border-purple-200">
                          自訂事件推算
                        </span>
                      )}
                    </div>

                    <h4
                      onClick={() => {
                        if (task.type === 'standard' && task.originalItem) {
                          onSelectItem(task.originalItem);
                        }
                      }}
                      className={`text-sm font-semibold transition-colors ${
                        isCompleted ? 'text-slate-400 line-through' : 'text-slate-900'
                      } ${task.type === 'standard' ? 'cursor-pointer hover:text-blue-600' : ''}`}
                    >
                      {task.title}
                    </h4>

                    {task.mopsPath && (
                      <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                        路徑：{task.mopsPath}
                      </div>
                    )}
                  </div>
                </div>

                {task.type === 'custom' && (
                  <button
                    onClick={() => onDeleteCustomTask(task.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors shrink-0"
                    title="刪除此推算項目"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Floating Direct Status Selector Popover */}
      {openStatusMenu && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: openStatusMenu.openUpward ? undefined : openStatusMenu.top,
            bottom: openStatusMenu.openUpward
              ? window.innerHeight - openStatusMenu.top
              : undefined,
            left: openStatusMenu.left,
          }}
          className="z-50 w-44 bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 text-xs"
        >
          {(
            [
              {
                status: 'completed',
                label: '已完成',
                icon: <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.75]" />,
              },
              {
                status: 'in_progress',
                label: '進行中',
                icon: <Clock className="w-3.5 h-3.5 text-blue-600" />,
              },
              {
                status: 'finance',
                label: '財務部',
                icon: (
                  <span className="w-4 text-center text-[11px] font-bold text-indigo-600">
                    財
                  </span>
                ),
              },
              {
                status: 'audit',
                label: '稽核部',
                icon: (
                  <span className="w-4 text-center text-[11px] font-bold text-amber-700">
                    稽
                  </span>
                ),
              },
              {
                status: 'exempt',
                label: '免申報',
                icon: (
                  <span className="w-4 text-center text-[11px] font-bold text-purple-600">
                    免
                  </span>
                ),
              },
            ] as { status: TaskStatus; label: string; icon: React.ReactNode }[]
          ).map((opt) => {
            const isSelected = openStatusMenu.currentStatus === opt.status;
            return (
              <button
                key={opt.status}
                type="button"
                onClick={() => {
                  const nextStatus = isSelected ? 'pending' : opt.status;
                  if (openStatusMenu.taskType === 'custom') {
                    onUpdateCustomStatus(openStatusMenu.taskId, nextStatus);
                  } else {
                    onUpdateStatus(openStatusMenu.taskId, nextStatus);
                  }
                  setOpenStatusMenu(null);
                }}
                className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="w-4 flex items-center justify-center shrink-0">
                    {opt.icon}
                  </span>
                  <span>{opt.label}</span>
                </span>
                {isSelected && (
                  <span className="text-[10px] text-slate-400 shrink-0">取消</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
