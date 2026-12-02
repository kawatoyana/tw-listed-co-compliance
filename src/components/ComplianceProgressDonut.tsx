import React, { useState } from 'react';
import {
  PieChart,
  CheckCircle2,
  Clock,
  CircleDashed,
  AlertCircle,
  ArrowRight,
  RotateCcw,
  Landmark,
  ShieldCheck,
} from 'lucide-react';

interface ComplianceProgressDonutProps {
  totalCount: number;
  completedCount: number;
  inProgressCount: number;
  pendingCount: number;
  exemptCount?: number;
  financeCount?: number;
  auditCount?: number;
  selectedYear?: number;
  selectedMonth?: number;
  selectedStatus?: string; // 'ALL' | 'completed' | 'in_progress' | 'pending' | 'exempt' | 'finance' | 'audit'
  onSelectStatus?: (status: string) => void;
  onNavigateToChecklist?: () => void;
}

export const ComplianceProgressDonut: React.FC<ComplianceProgressDonutProps> = ({
  totalCount,
  completedCount,
  inProgressCount,
  pendingCount,
  exemptCount = 0,
  financeCount = 0,
  auditCount = 0,
  selectedYear,
  selectedMonth,
  selectedStatus = 'ALL',
  onSelectStatus,
  onNavigateToChecklist,
}) => {
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);

  const now = new Date();
  const activeYear = selectedYear ?? now.getFullYear();
  const activeMonth = selectedMonth ?? now.getMonth() + 1;

  const safeTotal = totalCount > 0 ? totalCount : 1;
  const handledCount = completedCount + exemptCount + financeCount + auditCount;

  // Percentage calculations
  const handledPercent = totalCount > 0 ? Math.round((handledCount / safeTotal) * 100) : 0;
  const completedPercent = totalCount > 0 ? Math.round((completedCount / safeTotal) * 100) : 0;
  const inProgressPercent = totalCount > 0 ? Math.round((inProgressCount / safeTotal) * 100) : 0;
  const financePercent = totalCount > 0 ? Math.round((financeCount / safeTotal) * 100) : 0;
  const auditPercent = totalCount > 0 ? Math.round((auditCount / safeTotal) * 100) : 0;
  const exemptPercent = totalCount > 0 ? Math.round((exemptCount / safeTotal) * 100) : 0;
  const pendingPercent = totalCount > 0 ? Math.round((pendingCount / safeTotal) * 100) : 0;

  // SVG Geometry constants
  const size = 144;
  const strokeWidth = 15;
  const radius = (size - strokeWidth) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;

  // Length calculations for segments
  const cLength = circumference * (completedCount / safeTotal);
  const finLength = circumference * (financeCount / safeTotal);
  const audLength = circumference * (auditCount / safeTotal);
  const exLength = circumference * (exemptCount / safeTotal);
  const pLength = circumference * (inProgressCount / safeTotal);
  const pendLength = Math.max(0, circumference - cLength - finLength - audLength - exLength - pLength);

  // Segment offsets
  const cOffset = 0;
  const finOffset = -cLength;
  const audOffset = -(cLength + finLength);
  const exOffset = -(cLength + finLength + audLength);
  const pOffset = -(cLength + finLength + audLength + exLength);
  const pendOffset = -(cLength + finLength + audLength + exLength + pLength);

  const statusCategories = [
    {
      id: 'completed',
      label: '已完成 (✓)',
      count: completedCount,
      percent: completedPercent,
      color: '#10b981', // emerald-500
      activeRing: 'ring-2 ring-emerald-500 bg-emerald-50/80 border-emerald-300',
      icon: CheckCircle2,
    },
    {
      id: 'in_progress',
      label: '進行中',
      count: inProgressCount,
      percent: inProgressPercent,
      color: '#0ea5e9', // sky-500
      activeRing: 'ring-2 ring-sky-500 bg-sky-50/80 border-sky-300',
      icon: Clock,
    },
    {
      id: 'pending',
      label: '未開始',
      count: pendingCount,
      percent: pendingPercent,
      color: '#e2e8f0', // slate-200
      activeRing: 'ring-2 ring-slate-400 bg-slate-100 border-slate-300',
      icon: CircleDashed,
    },
    {
      id: 'finance',
      label: '財 (財務部)',
      count: financeCount,
      percent: financePercent,
      color: '#9333ea', // purple-600
      activeRing: 'ring-2 ring-purple-500 bg-purple-50/80 border-purple-300',
      icon: Landmark,
    },
    {
      id: 'audit',
      label: '稽 (稽核部)',
      count: auditCount,
      percent: auditPercent,
      color: '#f59e0b', // amber-500
      activeRing: 'ring-2 ring-amber-500 bg-amber-50/80 border-amber-300',
      icon: ShieldCheck,
    },
    {
      id: 'exempt',
      label: '免 (免申報)',
      count: exemptCount,
      percent: exemptPercent,
      color: '#64748b', // slate-500 (gray)
      activeRing: 'ring-2 ring-slate-500 bg-slate-200/70 border-slate-400',
      icon: AlertCircle,
    },
  ];

  const handleStatusClick = (statusId: string) => {
    if (!onSelectStatus) return;
    if (selectedStatus === statusId) {
      onSelectStatus('ALL');
    } else {
      onSelectStatus(statusId);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs transition-all">
      {/* Top Header of the Widget */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200/60">
            <PieChart className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2 flex-wrap">
              <span>發行人合規申報進度總覽（{activeYear}年{activeMonth}月）</span>
              <span className="text-[10px] font-mono px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded font-bold">
                僅統計當月申報項目 · 共 {totalCount} 項
              </span>
            </h3>
          </div>
        </div>

        {selectedStatus !== 'ALL' && onSelectStatus && (
          <button
            onClick={() => onSelectStatus('ALL')}
            className="flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-medium"
          >
            <RotateCcw className="w-3 h-3" />
            <span>重設狀態篩選</span>
          </button>
        )}
      </div>

      {/* Main Content: Ring Donut on Left + Status Breakdown on Right */}
      <div className="flex flex-col md:flex-row items-center gap-4 sm:gap-6">
        {/* SVG Circular Progress Ring */}
        <div className="relative shrink-0 flex items-center justify-center">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="transform -rotate-90 drop-shadow-2xs"
          >
            {/* Background Base Ring */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="transparent"
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
            />

            {/* Pending */}
            {pendLength > 0 && (
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={hoveredSegment === 'pending' ? '#cbd5e1' : '#e2e8f0'}
                strokeWidth={hoveredSegment === 'pending' ? strokeWidth + 2 : strokeWidth}
                strokeDasharray={`${pendLength} ${circumference - pendLength}`}
                strokeDashoffset={pendOffset}
                strokeLinecap="butt"
                className="transition-all duration-300 cursor-pointer"
                onMouseEnter={() => setHoveredSegment('pending')}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => handleStatusClick('pending')}
              />
            )}

            {/* In Progress (Sky Blue) */}
            {pLength > 0 && (
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={hoveredSegment === 'in_progress' ? '#0284c7' : '#0ea5e9'}
                strokeWidth={hoveredSegment === 'in_progress' ? strokeWidth + 2 : strokeWidth}
                strokeDasharray={`${pLength} ${circumference - pLength}`}
                strokeDashoffset={pOffset}
                strokeLinecap="butt"
                className="transition-all duration-300 cursor-pointer"
                onMouseEnter={() => setHoveredSegment('in_progress')}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => handleStatusClick('in_progress')}
              />
            )}

            {/* Exempt (免 - Gray) */}
            {exLength > 0 && (
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={hoveredSegment === 'exempt' ? '#475569' : '#64748b'}
                strokeWidth={hoveredSegment === 'exempt' ? strokeWidth + 2 : strokeWidth}
                strokeDasharray={`${exLength} ${circumference - exLength}`}
                strokeDashoffset={exOffset}
                strokeLinecap="butt"
                className="transition-all duration-300 cursor-pointer"
                onMouseEnter={() => setHoveredSegment('exempt')}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => handleStatusClick('exempt')}
              />
            )}

            {/* Audit (稽 - Amber) */}
            {audLength > 0 && (
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={hoveredSegment === 'audit' ? '#d97706' : '#f59e0b'}
                strokeWidth={hoveredSegment === 'audit' ? strokeWidth + 2 : strokeWidth}
                strokeDasharray={`${audLength} ${circumference - audLength}`}
                strokeDashoffset={audOffset}
                strokeLinecap="butt"
                className="transition-all duration-300 cursor-pointer"
                onMouseEnter={() => setHoveredSegment('audit')}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => handleStatusClick('audit')}
              />
            )}

            {/* Finance (財 - Purple) */}
            {finLength > 0 && (
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={hoveredSegment === 'finance' ? '#7e22ce' : '#9333ea'}
                strokeWidth={hoveredSegment === 'finance' ? strokeWidth + 2 : strokeWidth}
                strokeDasharray={`${finLength} ${circumference - finLength}`}
                strokeDashoffset={finOffset}
                strokeLinecap="butt"
                className="transition-all duration-300 cursor-pointer"
                onMouseEnter={() => setHoveredSegment('finance')}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => handleStatusClick('finance')}
              />
            )}

            {/* Completed (✓) */}
            {cLength > 0 && (
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={hoveredSegment === 'completed' ? '#059669' : '#10b981'}
                strokeWidth={hoveredSegment === 'completed' ? strokeWidth + 2 : strokeWidth}
                strokeDasharray={`${cLength} ${circumference - cLength}`}
                strokeDashoffset={cOffset}
                strokeLinecap="butt"
                className="transition-all duration-300 cursor-pointer"
                onMouseEnter={() => setHoveredSegment('completed')}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => handleStatusClick('completed')}
              />
            )}
          </svg>

          {/* Central Percentage & Label */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none pointer-events-none">
            <span className="text-2xl font-black font-mono tracking-tight text-slate-900 leading-none">
              {handledPercent}%
            </span>
            <span className="text-[10px] font-bold text-slate-500 mt-1 tracking-wider">
              當月達成率
            </span>
            <span className="text-[11px] font-mono font-medium text-slate-400 mt-0.5">
              {handledCount} / {totalCount}
            </span>
          </div>
        </div>

        {/* Status Breakdown Legend & Interactive Filter Cards */}
        <div className="flex-1 w-full space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {statusCategories.map(st => {
              const Icon = st.icon;
              const isSelected = selectedStatus === st.id;
              const isHovered = hoveredSegment === st.id;

              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleStatusClick(st.id)}
                  onMouseEnter={() => setHoveredSegment(st.id)}
                  onMouseLeave={() => setHoveredSegment(null)}
                  title={`點擊篩選「${st.label}」當月項目 (${st.count} 項)`}
                  className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                    isSelected
                      ? st.activeRing
                      : isHovered
                      ? 'border-slate-300 bg-slate-50/70 shadow-2xs'
                      : 'border-slate-200 bg-slate-50/30 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[11px] font-semibold text-slate-700 flex items-center gap-1 whitespace-nowrap">
                      <span
                        className="w-2 h-2 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: st.color }}
                      />
                      <span>{st.label}</span>
                    </span>
                    <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </div>

                  <div className="flex items-baseline justify-between mt-0.5">
                    <span className="text-base font-bold font-mono text-slate-900 tabular-nums">
                      {st.count}
                      <span className="text-[11px] font-normal text-slate-500 ml-0.5">項</span>
                    </span>
                    <span className="text-[11px] font-mono font-semibold text-slate-500">
                      {st.percent}%
                    </span>
                  </div>

                  {/* Tiny progress fill bar */}
                  <div className="w-full h-1 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${st.percent}%`,
                        backgroundColor: st.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bottom Footnote & Shortcut to Checklist */}
          <div className="flex items-center justify-between pt-0.5 text-[11px] text-slate-400 flex-wrap gap-2">
            <span>
              💡 達成率包含「已完成 (✓)」與已分工／免報之「財、稽、免」項目；點擊任一狀態卡片可直接過濾當月總覽。
            </span>

            {onNavigateToChecklist && (
              <button
                type="button"
                onClick={onNavigateToChecklist}
                className="text-blue-600 hover:text-blue-800 font-medium inline-flex items-center gap-0.5 whitespace-nowrap"
              >
                <span>前往待辦清單勾選</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
