import {
  type ColumnDef,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Inbox, Search } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------------------
// Generic table
// ---------------------------------------------------------------------------

interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onRowClick?: (row: TData) => void;
}

export function DataTable<TData>({
  columns,
  data,
  isLoading = false,
  emptyTitle = 'Nada por aqui ainda',
  emptyDescription = 'Os registros aparecerão assim que forem criados.',
  emptyAction,
  onRowClick,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-paper-soft shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm max-sm:block sm:min-w-[640px]">
          <thead className="bg-paper-deep/60 max-sm:hidden">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  return (
                    <th
                      key={header.id}
                      className="border-b border-line px-4 py-3 text-xs font-semibold whitespace-nowrap text-muted"
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 hover:text-ink"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {header.column.getIsSorted() === 'asc' ? (
                            <ArrowUp className="size-3" />
                          ) : header.column.getIsSorted() === 'desc' ? (
                            <ArrowDown className="size-3" />
                          ) : null}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="max-sm:block">
            {isLoading ? (
              Array.from({ length: 5 }, (_, index) => `skeleton-row-${index}`).map((rowKey) => (
                <tr
                  key={rowKey}
                  className="border-b border-line last:border-0 max-sm:block max-sm:px-4"
                >
                  {columns.map((_column, columnIndex) => (
                    <td
                      // biome-ignore lint/suspicious/noArrayIndexKey: skeleton cells are static
                      key={`${rowKey}-${columnIndex}`}
                      className="px-4 py-4 max-sm:block max-sm:px-0 max-sm:py-2"
                    >
                      <div className="h-4 w-full max-w-40 animate-pulse rounded bg-paper-deep" />
                    </td>
                  ))}
                </tr>
              ))
            ) : table.getRowModel().rows.length === 0 ? (
              <tr className="max-sm:block">
                <td colSpan={columns.length} className="px-4 py-16 max-sm:block">
                  <EmptyState
                    icon={<Inbox className="size-6" />}
                    title={emptyTitle}
                    description={emptyDescription}
                    action={emptyAction}
                  />
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    'border-b border-line last:border-0 transition-colors hover:bg-paper-deep/40',
                    'max-sm:block max-sm:space-y-1.5 max-sm:px-4 max-sm:py-3',
                    onRowClick && 'cursor-pointer',
                  )}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onRowClick(row.original);
                          }
                        }
                      : undefined
                  }
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {row.getVisibleCells().map((cell, cellIndex) => {
                    // On phones each row becomes a card; secondary cells get their column title.
                    const header = cell.column.columnDef.header;
                    const label = cellIndex > 0 && typeof header === 'string' ? header : undefined;
                    return (
                      <td
                        key={cell.id}
                        data-label={label}
                        className={cn(
                          'px-4 py-3 align-middle text-ink-soft',
                          'max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-0.5',
                          cellIndex > 0 && !label && 'max-sm:justify-end',
                          label &&
                            'max-sm:before:text-xs max-sm:before:font-medium max-sm:before:text-muted max-sm:before:content-[attr(data-label)]',
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, pageSize, total, onPageChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-col gap-2 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
      <span>
        {first}–{last} de {total} {total === 1 ? 'registro' : 'registros'}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft className="size-4" /> Anterior
        </Button>
        <span className="px-1 text-xs font-medium text-ink-soft">
          {page} / {pages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pages}
        >
          Próxima <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function SearchInput({ value, onChange, placeholder, className }: SearchInputProps) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder ?? 'Buscar…'}
        className="h-10 w-full rounded-md border border-line-strong bg-paper-soft pr-3 pl-9 text-sm text-ink shadow-sm placeholder:text-muted/70 focus:border-moss-500"
      />
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 text-center">
      {icon ? (
        <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-paper-deep text-muted">
          {icon}
        </div>
      ) : null}
      <p className="font-serif text-base font-semibold text-ink">{title}</p>
      {description ? <p className="max-w-sm text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
