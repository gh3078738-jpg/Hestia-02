import type { ColumnDef } from '@tanstack/react-table';
import { ScrollText } from 'lucide-react';
import { useState } from 'react';

import { DataTable, Pagination, SearchInput } from '@/components/data/data-table';
import { PageContainer } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/ui/feedback';
import { Badge } from '@/components/ui/primitives';
import { useDebouncedValue, usePagedQuery } from '@/hooks/use-list';
import { auditActionLabel, formatDateTime } from '@/lib/format';
import type { AuditLog } from '@/types';

const PAGE_SIZE = 20;

/** Compact rendering for arbitrary audit metadata. */
function DetailsCell({ details }: { details: Record<string, unknown> | null }) {
  if (!details || Object.keys(details).length === 0) {
    return <span className="text-xs text-muted">—</span>;
  }
  const entries = Object.entries(details);
  const visible = entries.slice(0, 3);
  const rest = entries.length - visible.length;
  return (
    <div className="flex flex-wrap gap-1" title={JSON.stringify(details, null, 2)}>
      {visible.map(([key, value]) => (
        <Badge key={key} tone="neutral">
          {key}: {Array.isArray(value) ? value.join(', ') : String(value)}
        </Badge>
      ))}
      {rest > 0 ? <Badge tone="neutral">+{rest}</Badge> : null}
    </div>
  );
}

export function AuditPage() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const debouncedAction = useDebouncedValue(action);

  const query = usePagedQuery<AuditLog>('audit', '/api/audit-logs', {
    page,
    page_size: PAGE_SIZE,
    action: debouncedAction || undefined,
  });

  const columns: ColumnDef<AuditLog, unknown>[] = [
    {
      accessorKey: 'created_at',
      header: 'Quando',
      cell: ({ row }) => (
        <span className="text-sm whitespace-nowrap text-ink-soft">
          {formatDateTime(row.original.created_at)}
        </span>
      ),
    },
    {
      id: 'actor',
      header: 'Autor',
      cell: ({ row }) => (
        <div>
          <p className="text-sm font-medium text-ink">{row.original.actor_name ?? 'Sistema'}</p>
          {row.original.ip_address ? (
            <p className="font-mono text-[11px] text-muted">{row.original.ip_address}</p>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Ação',
      cell: ({ row }) => (
        <div>
          <p className="text-sm text-ink-soft" title={row.original.action}>
            {auditActionLabel(row.original.action)}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'entity',
      header: 'Entidade',
      cell: ({ row }) => (
        <div>
          <p className="text-sm text-ink-soft" title={row.original.entity_id ?? undefined}>
            {row.original.entity}
          </p>
        </div>
      ),
    },
    {
      id: 'details',
      header: 'Detalhes',
      enableSorting: false,
      cell: ({ row }) => <DetailsCell details={row.original.details} />,
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Auditoria"
        description="Registro imutável das ações administrativas e operacionais do condomínio."
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput
          value={action}
          onChange={(value) => {
            setAction(value);
            setPage(1);
          }}
          placeholder="Filtrar por ação exata, ex.: resident.created"
          className="sm:w-96 sm:shrink-0"
        />
        <p className="text-xs text-muted">
          O filtro compara o código exato da ação e é sensível a maiúsculas.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhum registro encontrado"
        emptyDescription="As ações aparecerão aqui conforme a equipe usa o sistema."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <div className="flex items-center gap-2 text-xs text-muted">
        <ScrollText className="size-4" />
        <span>Os registros de auditoria nunca são editados ou excluídos pela aplicação.</span>
      </div>
    </PageContainer>
  );
}
