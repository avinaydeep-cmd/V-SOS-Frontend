import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, Search, Table2, X } from 'lucide-react';

export type AdminViewMode = 'table' | 'grid';

export interface FilterOption {
  value: string;
  label: string;
}

export interface ToolbarFilter {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
}

interface DataCollectionToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ToolbarFilter[];
  viewMode?: AdminViewMode;
  onViewModeChange?: (mode: AdminViewMode) => void;
  rightSlot?: React.ReactNode;
  totalCount?: number;
  filteredCount?: number;
}

export const DataCollectionToolbar: React.FC<DataCollectionToolbarProps> = ({
  search,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filters = [],
  viewMode,
  onViewModeChange,
  rightSlot,
  totalCount,
  filteredCount,
}) => {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-9 pr-8 text-xs text-[var(--text-primary)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {filters.map((f) => (
          <select
            key={f.id}
            aria-label={f.label}
            value={f.value}
            onChange={(e) => f.onChange(e.target.value)}
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
          >
            {f.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ))}

        {viewMode && onViewModeChange && (
          <div
            role="group"
            aria-label="View layout"
            className="inline-flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-0.5"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              title="Table view"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 h-8 text-xs font-semibold transition-colors ${
                viewMode === 'table'
                  ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              title="Grid view"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 h-8 text-xs font-semibold transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
          </div>
        )}

        {rightSlot}
      </div>

      {typeof totalCount === 'number' && typeof filteredCount === 'number' && (
        <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] px-0.5">
          <span>
            Showing <strong className="font-mono-num text-[var(--text-primary)]">{filteredCount}</strong>
            {filteredCount !== totalCount && (
              <>
                {' '}
                of <strong className="font-mono-num text-[var(--text-primary)]">{totalCount}</strong>
              </>
            )}{' '}
            record{filteredCount === 1 ? '' : 's'}
          </span>
        </div>
      )}
    </div>
  );
};

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  compact?: boolean;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
  compact = false,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  if (totalItems === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs shadow-sm">
      <div className="text-[var(--text-secondary)] font-mono-num">
        {start}–{end} of <strong className="text-[var(--text-primary)]">{totalItems}</strong>
      </div>

      <div className="flex items-center gap-2">
        {!compact && onPageSizeChange && (
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)] font-mono-num"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>
        )}

        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="Previous page"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 font-semibold text-[var(--text-primary)] disabled:opacity-40 hover:border-[var(--primary)]/40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {!compact && <span>Prev</span>}
          </button>

          <span className="px-2 font-mono-num text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">{safePage}</strong> / {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label="Next page"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 font-semibold text-[var(--text-primary)] disabled:opacity-40 hover:border-[var(--primary)]/40"
          >
            {!compact && <span>Next</span>}
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export function usePagination<T>(items: T[], defaultPageSize = 10, resetDeps: unknown[] = []) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length, pageSize, ...resetDeps]);

  const pagedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, currentPage, pageSize]);

  return {
    page: currentPage,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    totalItems: items.length,
    pagedItems,
  };
}
