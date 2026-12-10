import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { LogOut, MoreHorizontal, Plus, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { DataTable, Pagination, SearchInput } from '@/components/data/data-table';
import { StatusBadge } from '@/components/data/status-badge';
import { PageContainer } from '@/components/layout/app-shell';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PageHeader } from '@/components/ui/feedback';
import { Button, Field, Input, Select } from '@/components/ui/primitives';
import { useBlocks, useDebouncedValue, usePagedQuery, useUnitsByBlock } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { formatDateTime, visitorKindLabels, visitorLabels } from '@/lib/format';
import type { Visitor, VisitorKind, VisitorStatus } from '@/types';

const PAGE_SIZE = 12;

const visitorSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do visitante.').max(160),
  kind: z.enum(['VISITOR', 'SERVICE_PROVIDER']),
  block_id: z.string().optional(),
  unit_id: z.string().optional(),
});

type VisitorValues = z.infer<typeof visitorSchema>;

function VisitorFormDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const blocksQuery = useBlocks(open);
  const form = useForm<VisitorValues>({
    resolver: zodResolver(visitorSchema),
    defaultValues: { name: '', kind: 'VISITOR', block_id: '', unit_id: '' },
  });
  const blockId = form.watch('block_id') ?? '';
  const unitsQuery = useUnitsByBlock(blockId, open);

  const mutation = useMutation({
    mutationFn: (values: VisitorValues) =>
      api.post<Visitor>('/api/visitors', {
        name: values.name,
        kind: values.kind,
        unit_id: values.unit_id || null,
      }),
    onSuccess: () => {
      toast.success('Entrada registrada.');
      void queryClient.invalidateQueries({ queryKey: ['visitors'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      form.reset({ name: '', kind: 'VISITOR', block_id: '', unit_id: '' });
      onOpenChange(false);
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível registrar.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar entrada</DialogTitle>
          <DialogDescription>
            O horário de entrada é gravado automaticamente. Encerre o acesso quando a pessoa sair.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Nome" error={form.formState.errors.name?.message}>
            <Input placeholder="Nome completo do visitante" {...form.register('name')} />
          </Field>
          <Field label="Tipo" error={form.formState.errors.kind?.message}>
            <Select {...form.register('kind')}>
              <option value="VISITOR">Visitante</option>
              <option value="SERVICE_PROVIDER">Prestador de serviço</option>
            </Select>
          </Field>
          <Field label="Bloco" error={form.formState.errors.block_id?.message}>
            <Select
              {...form.register('block_id')}
              onChange={(event) => {
                form.setValue('block_id', event.target.value);
                form.setValue('unit_id', '');
              }}
              disabled={blocksQuery.isLoading}
            >
              <option value="">Não informado</option>
              {(blocksQuery.data?.items ?? []).map((block) => (
                <option key={block.id} value={block.id}>
                  {block.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Unidade visitada" error={form.formState.errors.unit_id?.message}>
            <Select {...form.register('unit_id')} disabled={!blockId || unitsQuery.isLoading}>
              <option value="">Não informada</option>
              {(unitsQuery.data?.items ?? []).map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.number}
                </option>
              ))}
            </Select>
          </Field>
          {form.formState.errors.root?.message ? (
            <p className="text-sm font-medium text-red-700">{form.formState.errors.root.message}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              <UserCheck className="size-4" />
              {mutation.isPending ? 'Registrando…' : 'Registrar entrada'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function VisitorsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<VisitorStatus | ''>('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [closing, setClosing] = useState<Visitor | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<Visitor>('visitors', '/api/visitors', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });

  const closeMutation = useMutation({
    mutationFn: (id: string) => api.patch<Visitor>(`/api/visitors/${id}`, { exit_now: true }),
    onSuccess: () => {
      toast.success('Saída registrada.');
      setClosing(null);
      void queryClient.invalidateQueries({ queryKey: ['visitors'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : 'Não foi possível registrar a saída.',
      );
    },
  });

  const columns: ColumnDef<Visitor, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Visitante',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-full bg-paper-deep text-ink-soft">
            <UserCheck className="size-4" />
          </div>
          <div>
            <p className="font-medium text-ink">{row.original.name}</p>
            <p className="text-xs text-muted">
              {visitorKindLabels[row.original.kind] ?? row.original.kind}
            </p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'unit_label',
      header: 'Unidade',
      cell: ({ row }) => row.original.unit_label ?? '—',
    },
    {
      accessorKey: 'entry_at',
      header: 'Entrada',
      cell: ({ row }) => <span className="text-sm">{formatDateTime(row.original.entry_at)}</span>,
    },
    {
      accessorKey: 'exit_at',
      header: 'Saída',
      cell: ({ row }) => (
        <span className="text-sm">
          {row.original.exit_at ? formatDateTime(row.original.exit_at) : '—'}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Situação',
      cell: ({ row }) => <StatusBadge status={row.original.status} labels={visitorLabels} />,
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) =>
        row.original.status === 'IN_PROGRESS' ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Ações do visitante">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Ações</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setClosing(row.original)}>
                <LogOut className="size-4" /> Registrar saída
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null,
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Visitantes"
        description="Entradas, saídas e prestadores de serviço no condomínio."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="size-4" /> Registrar entrada
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Buscar visitante…"
          className="sm:w-96 sm:shrink-0"
        />
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as VisitorStatus | '');
            setPage(1);
          }}
          className="sm:w-48"
        >
          <option value="">Todas as situações</option>
          <option value="IN_PROGRESS">No condomínio</option>
          <option value="CLOSED">Encerradas</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhum visitante registrado"
        emptyDescription="As entradas do dia aparecerão aqui."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <VisitorFormDialog
        key={formOpen ? 'open' : 'closed'}
        open={formOpen}
        onOpenChange={setFormOpen}
      />

      <Dialog open={Boolean(closing)} onOpenChange={(value) => !value && setClosing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar saída?</DialogTitle>
            <DialogDescription>
              {closing?.name} será marcado como fora do condomínio agora.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClosing(null)}>
              Cancelar
            </Button>
            <Button
              disabled={closeMutation.isPending}
              onClick={() => closing && closeMutation.mutate(closing.id)}
            >
              <LogOut className="size-4" /> Registrar saída
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

// Re-exported for readability in tests and future filters.
export type { VisitorKind };
