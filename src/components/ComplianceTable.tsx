import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  AlertTriangle,
  ExternalLink,
  CheckCircle,
  Clock,
  Check,
  Eye,
  X,
  Sparkles,
  RotateCcw,
  Plus,
  BookmarkPlus,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronDown,
} from 'lucide-react';
import { ComplianceItem, ComplianceCategory, IssuerCategory, BusinessTopic, TaskStatus } from '../types/compliance';
import {
  MeetingSchedule,
  DEFAULT_MEETING_SCHEDULE,
  isItemDueInMonth,
  getItemMeetingTrigger,
} from '../utils/meetingSchedule';

const QUICK_SEARCH_STORAGE_KEY = 'twse_compliance_quick_search_tags';

const DEFAULT_QUICK_SEARCH_TAGS = [
  '董事會',
  '董監事',
  '營業收入',
  '財務報告',
  '股東常會',
  '重大訊息',
  '內部人股權轉讓',
  '庫藏股買回',
  '取得或處分資產',
  '永續報告書',
  '內部控制聲明',
  '證交法第178條',
];

interface ComplianceTableProps {
  items: ComplianceItem[];
  onSelectItem: (item: ComplianceItem) => void;
  tasks: Record<string, TaskStatus>;
  onUpdateStatus: (itemId: string, status: TaskStatus) => void;
  selectedCategoryFilter?: string;
  onSelectCategoryFilter?: (cat: string) => void;
  selectedStatusFilter?: string;
  onSelectStatusFilter?: (status: string) => void;
  selectedYear?: number;
  selectedMonth?: number;
  meetingSchedule?: MeetingSchedule;
}

export const ComplianceTable: React.FC<ComplianceTableProps> = ({
  items,
  onSelectItem,
  tasks,
  onUpdateStatus,
  selectedCategoryFilter = 'ALL',
  onSelectCategoryFilter,
  selectedStatusFilter = 'ALL',
  onSelectStatusFilter,
  selectedYear,
  selectedMonth,
  meetingSchedule = DEFAULT_MEETING_SCHEDULE,
}) => {
  const now = new Date();
  const activeYear = selectedYear ?? now.getFullYear();
  const activeMonth = selectedMonth ?? now.getMonth() + 1;

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIssuer, setSelectedIssuer] = useState<string>('ALL');
  const [selectedTopic, setSelectedTopic] = useState<string>('ALL');
  const [onlyHighRisk, setOnlyHighRisk] = useState<boolean>(false);
  const [statusSortMode, setStatusSortMode] = useState<'none' | 'pending_first' | 'done_first'>('none');
  const [openStatusMenu, setOpenStatusMenu] = useState<{
    itemId: string;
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

  const handleOpenStatusMenu = (e: React.MouseEvent<HTMLButtonElement>, itemId: string) => {
    e.stopPropagation();
    if (openStatusMenu?.itemId === itemId) {
      setOpenStatusMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 235;
    setOpenStatusMenu({
      itemId,
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left: Math.min(rect.left, window.innerWidth - 220),
      openUpward,
    });
  };

  // Customizable Quick Search Tags (persisted in localStorage)
  const [quickSearchTags, setQuickSearchTags] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(QUICK_SEARCH_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (e) {
        console.error('Failed to parse quick search tags', e);
      }
    }
    return DEFAULT_QUICK_SEARCH_TAGS;
  });
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(QUICK_SEARCH_STORAGE_KEY, JSON.stringify(quickSearchTags));
    } catch (e) {
      console.error('Failed to save quick search tags', e);
    }
  }, [quickSearchTags]);

  const handleAddTag = (rawTag: string) => {
    const trimmed = rawTag.trim();
    if (!trimmed) return;
    if (quickSearchTags.includes(trimmed)) {
      setSearchTerm(trimmed);
      setNewTagInput('');
      setIsAddingTag(false);
      return;
    }
    setQuickSearchTags(prev => [...prev, trimmed]);
    setNewTagInput('');
    setIsAddingTag(false);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setQuickSearchTags(prev => prev.filter(t => t !== tagToRemove));
    if (searchTerm === tagToRemove) {
      setSearchTerm('');
    }
  };

  const handleResetDefaultTags = () => {
    setQuickSearchTags(DEFAULT_QUICK_SEARCH_TAGS);
  };

  const isTagsModified =
    quickSearchTags.length !== DEFAULT_QUICK_SEARCH_TAGS.length ||
    quickSearchTags.some((t, idx) => DEFAULT_QUICK_SEARCH_TAGS[idx] !== t);

  // Extract unique issuers and topics
  const issuerTypes: IssuerCategory[] = useMemo(() => {
    const set = new Set<IssuerCategory>();
    items.forEach(i => set.add(i.issuerType));
    return Array.from(set);
  }, [items]);

  const allTopics: BusinessTopic[] = useMemo(() => {
    const set = new Set<BusinessTopic>();
    items.forEach(i => i.topics.forEach(t => set.add(t)));
    return Array.from(set);
  }, [items]);

  // Tokenized multi-keyword query logic
  const searchTokens = useMemo(() => {
    return searchTerm
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(t => t.length > 0);
  }, [searchTerm]);

  // Filtered & sorted Items synchronized with category filter, meeting schedule, and search
  const filteredItems = useMemo(() => {
    const filtered = items.filter(item => {
      // 1. Category filter synchronization
      if (selectedCategoryFilter === 'CURRENT_MONTH') {
        if (!isItemDueInMonth(item, activeYear, activeMonth, meetingSchedule)) return false;
      } else if (selectedCategoryFilter === 'HIGH_RISK') {
        if (item.keyRiskLevel !== 'high') return false;
      } else if (selectedCategoryFilter !== 'ALL' && item.category !== selectedCategoryFilter) {
        return false;
      }

      // 2. Issuer filter
      if (selectedIssuer !== 'ALL' && item.issuerType !== selectedIssuer) {
        return false;
      }

      // 3. Topic filter
      if (selectedTopic !== 'ALL' && !item.topics.includes(selectedTopic as BusinessTopic)) {
        return false;
      }

      // 4. Status filter (e.g. from the progress donut chart or status dropdown)
      if (selectedStatusFilter && selectedStatusFilter !== 'ALL') {
        const curStatus = tasks[item.id] || 'pending';
        if (curStatus !== selectedStatusFilter) return false;
      }

      // 5. High risk only toggle
      if (onlyHighRisk && item.keyRiskLevel !== 'high') {
        return false;
      }

      // 6. Full text search: matches item title, legal basis, topics, timing, mopsPath, content summary, and notices
      if (searchTokens.length > 0) {
        const itemText = [
          item.itemTitle,
          item.legalBasis,
          item.timing,
          item.mopsPath,
          item.topics.join(' '),
          item.contentSummary,
          item.complianceNotice,
          item.applicableSpecialNote || '',
          item.category,
        ]
          .join(' ')
          .toLowerCase();

        // Every token entered must match somewhere in the item (AND condition)
        const allTokensMatch = searchTokens.every(token => itemText.includes(token));
        if (!allTokensMatch) return false;
      }

      return true;
    });

    if (statusSortMode === 'none') {
      return filtered;
    }

    const pendingFirstOrder: Record<TaskStatus, number> = {
      pending: 0,
      in_progress: 1,
      completed: 2,
      finance: 3,
      audit: 4,
      exempt: 5,
    };

    const doneFirstOrder: Record<TaskStatus, number> = {
      completed: 0,
      finance: 1,
      audit: 2,
      exempt: 3,
      in_progress: 4,
      pending: 5,
    };

    const rankMap = statusSortMode === 'pending_first' ? pendingFirstOrder : doneFirstOrder;
    return [...filtered].sort((a, b) => {
      const sa = tasks[a.id] || 'pending';
      const sb = tasks[b.id] || 'pending';
      return rankMap[sa] - rankMap[sb];
    });
  }, [
    items,
    selectedCategoryFilter,
    selectedStatusFilter,
    selectedIssuer,
    selectedTopic,
    onlyHighRisk,
    searchTokens,
    tasks,
    activeYear,
    activeMonth,
    meetingSchedule,
    statusSortMode,
  ]);

  // Highlight matching text helper
  const highlightMatches = (text: string) => {
    if (searchTokens.length === 0) return text;

    // Build regex pattern for all tokens
    const escapedTokens = searchTokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escapedTokens.join('|')})`, 'gi');
    const parts = text.split(regex);

    return parts.map((part, idx) => {
      const isMatch = searchTokens.some(t => t.toLowerCase() === part.toLowerCase());
      if (isMatch) {
        return (
          <mark
            key={idx}
            className="bg-amber-200 dark:bg-amber-800/80 text-amber-900 dark:text-amber-100 px-0.5 rounded font-bold"
          >
            {part}
          </mark>
        );
      }
      return part;
    });
  };

  // Color config for category badges
  const getCategoryBadgeClass = (category: ComplianceCategory) => {
    switch (category) {
      case '定期辦理-每月':
        return 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800';
      case '定期辦理-每季':
        return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800';
      case '定期辦理-每年':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
      case '定期辦理-每日每週':
        return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800';
      case '不定期辦理事項':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
      case '即將上市申報事項':
        return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    }
  };

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    selectedCategoryFilter !== 'ALL' ||
    (selectedStatusFilter && selectedStatusFilter !== 'ALL') ||
    selectedIssuer !== 'ALL' ||
    selectedTopic !== 'ALL' ||
    onlyHighRisk;

  const handleResetFilters = () => {
    setSearchTerm('');
    if (onSelectCategoryFilter) {
      onSelectCategoryFilter('ALL');
    }
    if (onSelectStatusFilter) {
      onSelectStatusFilter('ALL');
    }
    setSelectedIssuer('ALL');
    setSelectedTopic('ALL');
    setOnlyHighRisk(false);
  };

  return (
    <div className="space-y-4">
      {/* Filtering Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        {/* Main Search Row */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Instant Full-Text Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-blue-600 dark:text-blue-400" />
            <input
              type="text"
              placeholder="即時全文檢索：輸入項目名稱、法規依據 (如證交法/營業細則)、觀測站路徑或關鍵字..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-20 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100 placeholder-slate-400 transition-all shadow-inner"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="清除搜尋字詞"
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="hidden sm:inline-block text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                即時比對
              </span>
            </div>
          </div>

          {/* Quick Filter Selectors */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Status filter */}
            <select
              value={selectedStatusFilter || 'ALL'}
              onChange={(e) => onSelectStatusFilter && onSelectStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            >
              <option value="ALL">全部狀態 (全部)</option>
              <option value="pending">未開始 (Pending)</option>
              <option value="in_progress">進行中 (In Progress)</option>
              <option value="completed">已完成 (✓)</option>
              <option value="finance">財 (財務部自行申報)</option>
              <option value="audit">稽 (稽核部自行申報)</option>
              <option value="exempt">免 (免申報)</option>
            </select>

            {/* Issuer filter */}
            <select
              value={selectedIssuer}
              onChange={(e) => setSelectedIssuer(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            >
              <option value="ALL">全部發行種類 (全部)</option>
              {issuerTypes.map(it => (
                <option key={it} value={it}>{it}</option>
              ))}
            </select>

            {/* Topic filter */}
            <select
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            >
              <option value="ALL">全部業務範疇 (全選)</option>
              {allTopics.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            {/* High-risk Toggle Button */}
            <button
              onClick={() => setOnlyHighRisk(!onlyHighRisk)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                onlyHighRisk
                  ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
              僅看重罰/停牌項目
            </button>
          </div>
        </div>

        {/* Customizable Quick Search Chips */}
        <div className="flex items-center gap-1.5 flex-wrap text-[11px] pt-0.5">
          <span className="text-slate-500 flex items-center gap-1 mr-0.5 font-medium">
            <Sparkles className="w-3 h-3 text-amber-500" /> 熱門檢索：
          </span>

          {quickSearchTags.map(tag => {
            const isActive = searchTerm === tag;
            return (
              <div
                key={tag}
                className={`inline-flex items-center rounded-md border transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white border-blue-600 font-medium shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border-slate-200/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSearchTerm(isActive ? '' : tag)}
                  className="pl-2 pr-1 py-0.5 text-left"
                  title={isActive ? '點擊取消檢索' : `檢索「${tag}」`}
                >
                  {tag}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveTag(tag);
                  }}
                  aria-label={`移除熱門檢索 ${tag}`}
                  title={`移除「${tag}」`}
                  className={`pr-1.5 pl-0.5 py-0.5 rounded-r-md transition-colors ${
                    isActive
                      ? 'text-blue-200 hover:text-white'
                      : 'text-slate-400 hover:text-rose-600'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          {/* Save current search term as quick tag shortcut */}
          {searchTerm.trim() !== '' && !quickSearchTags.includes(searchTerm.trim()) && (
            <button
              type="button"
              onClick={() => handleAddTag(searchTerm)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-semibold transition-colors"
              title="將目前搜尋字詞加入熱門檢索"
            >
              <BookmarkPlus className="w-3 h-3 text-amber-600" />
              加入「{searchTerm.trim()}」
            </button>
          )}

          {/* Inline Add Tag Control */}
          {isAddingTag ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddTag(newTagInput);
              }}
              className="inline-flex items-center gap-1 bg-white border border-blue-400 rounded-md px-1.5 py-0.5 shadow-2xs"
            >
              <input
                type="text"
                autoFocus
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsAddingTag(false);
                    setNewTagInput('');
                  }
                }}
                placeholder="輸入關鍵字..."
                className="w-24 sm:w-28 text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none bg-transparent"
              />
              <button
                type="submit"
                className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-600 text-white hover:bg-blue-700"
              >
                新增
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingTag(false);
                  setNewTagInput('');
                }}
                className="text-slate-400 hover:text-slate-600"
                title="取消"
              >
                <X className="w-3 h-3" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingTag(true)}
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md border border-dashed border-slate-300 hover:border-blue-400 text-slate-500 hover:text-blue-600 hover:bg-blue-50/50 transition-colors font-medium"
              title="新增自訂熱門檢索關鍵字"
            >
              <Plus className="w-3 h-3" />
              新增標籤
            </button>
          )}

          {isTagsModified && (
            <button
              type="button"
              onClick={handleResetDefaultTags}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-slate-400 hover:text-slate-700 underline ml-0.5"
              title="恢復系統預設熱門檢索清單"
            >
              恢復預設
            </button>
          )}
        </div>

      </div>

      {/* Synchronized Status & Results Count Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 px-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span>
            <strong className="text-blue-700 font-mono mr-1">{activeYear}年{activeMonth}月</strong>
            檢索結果共{' '}
            <strong className="text-slate-900 font-mono tabular-nums text-sm font-bold">
              {filteredItems.length}
            </strong>{' '}
            項業務事項
          </span>

          {hasActiveFilters && (
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[11px] text-blue-700">
              <span>已同步過濾：</span>
              {selectedCategoryFilter !== 'ALL' && (
                <span className="font-semibold">
                  {selectedCategoryFilter === 'CURRENT_MONTH'
                    ? `[${activeYear}年${activeMonth}月申報項目]`
                    : `[${selectedCategoryFilter.replace('定期辦理-', '')}]`}
                </span>
              )}
              {searchTerm && <span className="font-semibold">關鍵字「{searchTerm}」</span>}
              {selectedStatusFilter && selectedStatusFilter !== 'ALL' && (
                <span className="font-semibold text-emerald-800 bg-emerald-100/80 px-1.5 py-0.5 rounded border border-emerald-300">
                  狀態:{' '}
                  {selectedStatusFilter === 'completed'
                    ? '已完成'
                    : selectedStatusFilter === 'in_progress'
                    ? '進行中'
                    : selectedStatusFilter === 'finance'
                    ? '財(財務部)'
                    : selectedStatusFilter === 'audit'
                    ? '稽(稽核部)'
                    : selectedStatusFilter === 'exempt'
                    ? '免申報'
                    : '未開始'}
                </span>
              )}
              {selectedIssuer !== 'ALL' && <span>發行人: {selectedIssuer}</span>}
              {onlyHighRisk && <span className="text-rose-600 font-bold">限重大</span>}
              <button
                type="button"
                onClick={handleResetFilters}
                className="ml-1 text-blue-600 hover:text-blue-800 dark:hover:text-blue-200 underline flex items-center gap-0.5"
              >
                <RotateCcw className="w-3 h-3" /> 重設所有條件
              </button>
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="hidden sm:flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500"></span> 每月定期
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span> 每季定期
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> 年度定期
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> 不定期重大事件
          </span>
        </div>
      </div>

      {/* Main High-Density Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold tracking-wider">
                <th
                  onClick={() => {
                    setStatusSortMode(prev =>
                      prev === 'none'
                        ? 'pending_first'
                        : prev === 'pending_first'
                        ? 'done_first'
                        : 'none'
                    );
                  }}
                  title="點擊排序：未勾選項目置頂"
                  className="py-3 px-3 w-24 text-center cursor-pointer select-none hover:bg-slate-100 transition-colors group whitespace-nowrap"
                >
                  <div className="inline-flex items-center justify-center gap-1">
                    <span>狀態</span>
                    {statusSortMode === 'none' && (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600" />
                    )}
                    {statusSortMode === 'pending_first' && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] px-1 py-0.2 rounded bg-blue-100 text-blue-700 font-bold">
                        <ArrowUp className="w-3 h-3" /> 未勾選
                      </span>
                    )}
                    {statusSortMode === 'done_first' && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] px-1 py-0.2 rounded bg-emerald-100 text-emerald-700 font-bold">
                        <ArrowDown className="w-3 h-3" /> 已處理
                      </span>
                    )}
                  </div>
                </th>
                <th className="py-3 px-3.5 w-28 whitespace-nowrap">類別 (顏色區分)</th>
                <th className="py-3 px-3.5 w-44 whitespace-nowrap">申報時程 / 截止日期</th>
                <th className="py-3 px-4 min-w-[240px]">申報事項名稱 (全文檢索)</th>
                <th className="py-3 px-4 min-w-[240px] hidden md:table-cell">公開資訊觀測站 (MOPS) 路徑</th>
                <th className="py-3 px-4 min-w-[220px] hidden lg:table-cell">法令依據與字號</th>
                <th className="py-3 px-3 w-16 text-center">檢視</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <p className="text-sm font-semibold text-slate-700">
                      查無符合「{searchTerm || selectedCategoryFilter}」條件之業務事項
                    </p>
                    <p className="text-xs mt-1 text-slate-500">
                      請嘗試簡化關鍵字或點擊下方按鈕重設所有篩選
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-3 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-500 transition-colors inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      清除所有搜尋與類別篩選
                    </button>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const currentStatus = tasks[item.id] || 'pending';
                  const isHighRisk = item.keyRiskLevel === 'high';
                  const meetingTrigger = getItemMeetingTrigger(
                    item.id,
                    activeYear,
                    activeMonth,
                    meetingSchedule
                  );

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
                        'bg-sky-50 text-sky-600 border-sky-300 hover:bg-sky-100/70',
                    },
                    finance: {
                      content: <span className="font-bold leading-none">財</span>,
                      title: '財務部（自動帶入下月；點擊切換狀態）',
                      badgeClass:
                        'bg-purple-50 text-purple-700 border-purple-300 hover:bg-purple-100/70',
                    },
                    audit: {
                      content: <span className="font-bold leading-none">稽</span>,
                      title: '稽核部（自動帶入下月；點擊切換狀態）',
                      badgeClass:
                        'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100/70',
                    },
                    exempt: {
                      content: <span className="font-bold leading-none">免</span>,
                      title: '免申報（自動帶入下月；點擊切換狀態）',
                      badgeClass:
                        'bg-slate-200/80 text-slate-600 border-slate-300 hover:bg-slate-200',
                    },
                  };

                  const currentBadge = statusBadgeConfig[currentStatus];

                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelectItem(item)}
                      className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
                    >
                      {/* Single Compact Status Badge Menu Trigger */}
                      <td
                        className="py-3 px-3 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleOpenStatusMenu(e, item.id)}
                          title={currentBadge.title}
                          aria-label={currentBadge.title}
                          className={`inline-flex items-center justify-center gap-1 min-w-[46px] h-7 px-2 rounded-lg text-xs border transition-colors ${currentBadge.badgeClass}`}
                        >
                          {currentBadge.content}
                          <ChevronDown className="w-3 h-3 opacity-50 shrink-0" />
                        </button>
                      </td>

                      {/* Category Badge with strict color distinction */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-md border ${getCategoryBadgeClass(item.category)}`}>
                          {item.category.replace('定期辦理-', '')}
                        </span>
                      </td>

                      {/* Timing / Deadline */}
                      <td className="py-3 px-3.5 font-mono text-slate-700 font-medium">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{highlightMatches(item.timing)}</span>
                          {isHighRisk && (
                            <span
                              title="高風險違法重點監管事項"
                              className="inline-flex text-[10px] text-rose-600 font-bold bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200"
                            >
                              重大
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Item Title & topics with Highlighted Matches + Meeting Link Badges */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                            {highlightMatches(item.itemTitle)}
                          </span>
                          {meetingTrigger.boardDatesInMonth.length > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300 whitespace-nowrap">
                              董事會連動 ({meetingTrigger.boardDatesInMonth.map(d => d.slice(5)).join(', ')})
                            </span>
                          )}
                          {meetingTrigger.shareholderDatesInMonth.length > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-800 border border-indigo-300 whitespace-nowrap">
                              股東會連動 ({meetingTrigger.shareholderDatesInMonth.map(d => d.slice(5)).join(', ')})
                            </span>
                          )}
                          {meetingTrigger.investorConferenceDatesInMonth.length > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-teal-100 text-teal-800 border border-teal-300 whitespace-nowrap">
                              法說會連動 ({meetingTrigger.investorConferenceDatesInMonth.map(d => d.slice(5)).join(', ')})
                            </span>
                          )}
                          {meetingTrigger.shareholderDatesInMonth.length === 0 &&
                            meetingTrigger.upcomingNextMonthShareholderDates.length > 0 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 border border-sky-300 whitespace-nowrap">
                                股東會前30日前置 ({meetingTrigger.upcomingNextMonthShareholderDates[0].slice(5)})
                              </span>
                            )}
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {highlightMatches(item.contentSummary.slice(0, 85))}...
                        </div>
                      </td>

                      {/* MOPS Path */}
                      <td className="py-3 px-4 hidden md:table-cell">
                        <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate max-w-xs bg-slate-50 dark:bg-slate-800/40 px-2 py-1 rounded border border-slate-200/60 dark:border-slate-800">
                          {highlightMatches(item.mopsPath)}
                        </div>
                      </td>

                      {/* Legal references with Highlighted Matches */}
                      <td className="py-3 px-4 hidden lg:table-cell text-slate-500 dark:text-slate-400">
                        <div className="text-[11px] line-clamp-2 font-mono">
                          {highlightMatches(item.legalBasis)}
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-3 text-center">
                        <span className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 inline-block transition-colors">
                          <Eye className="w-4 h-4" />
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Direct Status Selector Popover (Never clipped by table scroll) */}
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
                icon: <Clock className="w-3.5 h-3.5 text-sky-600" />,
              },
              {
                status: 'finance',
                label: '財務部',
                icon: (
                  <span className="w-4 text-center text-[11px] font-bold text-purple-700">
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
                  <span className="w-4 text-center text-[11px] font-bold text-slate-600">
                    免
                  </span>
                ),
              },
            ] as { status: TaskStatus; label: string; icon: React.ReactNode }[]
          ).map((opt) => {
            const isSelected = (tasks[openStatusMenu.itemId] || 'pending') === opt.status;
            return (
              <button
                key={opt.status}
                type="button"
                onClick={() => {
                  onUpdateStatus(
                    openStatusMenu.itemId,
                    isSelected ? 'pending' : opt.status
                  );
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
