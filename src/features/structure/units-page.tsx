import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { DoorOpen, MoreHorizontal, Pencil, Plus, Power } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { useAuth } from '@/app/use-auth';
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
import { Badge, Button, Field, Input, Select } from '@/components/ui/primitives';
import { useDebouncedValue, usePagedQuery, useReference } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { occupancyLabels, statusLabels } from '@/lib/format';
import { isAdmin } from '@/lib/permissions';
import type { Block, MessageResponse, Unit, UnitStatus } from '@/types';

const PAGE_SIZE = 12;

const unitSchema = z.object({
  block_id: z.string().min(1, 'Selecione o bloco.'),
  number: z.string().trim().min(1, 'Informe o número da unidade.').max(40),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

type UnitValues = z.infer<typeof unitSchema>;

function UnitFormDialog({
  open,
  onOpenChange,
  unit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unit: Unit | null;
}) {
  const queryClient = useQueryClient();
  const blocksQuery = useReference<Block>('blocks-ref', '/api/blocks');
  const isEdit = Boolean(unit);
  const form = useForm<UnitValues>({
    resolver: zodResolver(unitSchema),
    defaultValues: {
      block_id: unit?.block_id ?? '',
      number: unit?.number ?? '',
      status: unit?.status ?? 'ACTIVE',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: UnitValues) =>
      isEdit
        ? api.patch<Unit>(`/api/units/${unit?.id}`, values)
        : api.post<Unit>('/api/units', { block_id: values.block_id, number: values.number }),
    onSuccess: () => {
      toast.success(isEdit ? 'Unidade atualizada.' : 'Unidade criada.');
      void queryClient.invalidateQueries({ queryKey: ['units'] });
      void queryClient.invalidateQueries({ queryKey: ['blocks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onOpenChange(false);
      if (!isEdit) {
        form.reset();
      }
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar a unidade.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar unidade' : 'Nova unidade'}</DialogTitle>
          <DialogDescription>
            A ocupação é calculada automaticamente a partir dos moradores vinculados.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Bloco" error={form.formState.errors.block_id?.message}>
            <Select {...form.register('block_id')} disabled={blocksQuery.isLoading}>
              <option value="">Selecione…</option>
              {(blocksQuery.data?.items ?? []).map((block) => (
                <option key={block.id} value={block.id}>
                  {block.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Número / identificação" error={form.formState.errors.number?.message}>
            <Input placeholder="101, Cobertura 2…" {...form.register('number')} />
          </Field>
          {isEdit ? (
            <Field label="Situação">
              <Select {...form.register('status')}>
                <option value="ACTIVE">Ativa</option>
                <option value="INACTIVE">Inativa</option>
              </Select>
            </Field>
          ) : null}
          {form.formState.errors.root?.message ? (
            <p className="text-sm font-medium text-red-700">{form.formState.errors.root.message}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Criar unidade'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const occupancyTone = {
  OCCUPIED: 'green',
  AVAILABLE: 'blue',
  INACTIVE: 'neutral',
} as const;

export function UnitsPage() {
  const { user } = useAuth();
  const canManage = isAdmin(user?.role);
  const queryClient = useQueryClient();
  const blocksQuery = useReference<Block>('blocks-ref', '/api/blocks');
  const [search, setSearch] = useState('');
  const [blockId, setBlockId] = useState('');
  const [status, setStatus] = useState<UnitStatus | ''>('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [deactivating, setDeactivating] = useState<Unit | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<Unit>('units', '/api/units', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    block_id: blockId || undefined,
    status: status || undefined,
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => api.delete<MessageResponse>(`/api/units/${id}`),
    onSuccess: () => {
      toast.success('Unidade desativada.');
      setDeactivating(null);
      void queryClient.invalidateQueries({ queryKey: ['units'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível desativar.');
    },
  });

  const columns: ColumnDef<Unit, unknown>[] = [
    {
      accessorKey: 'number',
      header: 'Unidade',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-paper-deep text-ink-soft">
            <DoorOpen className="size-4" />
          </div>
          <div>
            <p className="font-medium text-ink">{row.original.number}</p>
            <p className="text-xs text-muted">{row.original.block_name}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'occupancy',
      header: 'Ocupação',
      cell: ({ row }) => (
        <Badge tone={occupancyTone[row.original.occupancy] ?? 'neutral'}>
          {occupancyLabels[row.original.occupancy] ?? row.original.occupancy}
        </Badge>
      ),
    },
    {
      accessorKey: 'residents_count',
      header: 'Moradores',
      cell: ({ row }) => (
        <span className="text-sm text-ink-soft">{row.original.residents_count}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Situação',
      cell: ({ row }) => <StatusBadge status={row.original.status} labels={statusLabels} />,
    },
    ...(canManage
      ? [
          {
            id: 'actions',
            header: '',
            enableSorting: false,
            cell: ({ row }: { row: { original: Unit } }) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Ações da unidade">
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Ações</DropdownMenuLabel>
                  <DropdownMenuItem
                    onSelect={() => {
                      setEditing(row.original);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil className="size-4" /> Editar
                  </DropdownMenuItem>
                  {row.original.status === 'ACTIVE' ? (
                    <DropdownMenuItem destructive onSelect={() => setDeactivating(row.original)}>
                      <Power className="size-4" /> Desativar
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ),
          } as ColumnDef<Unit, unknown>,
        ]
      : []),
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Unidades"
        description="Apartamentos, casas e salas vinculados aos blocos."
        actions={
          canManage ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" /> Nova unidade
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Buscar unidade…"
          className="lg:max-w-xs"
        />
        <Select
          value={blockId}
          onChange={(event) => {
            setBlockId(event.target.value);
            setPage(1);
          }}
          className="lg:w-48"
        >
          <option value="">Todos os blocos</option>
          {(blocksQuery.data?.items ?? []).map((block) => (
            <option key={block.id} value={block.id}>
              {block.name}
            </option>
          ))}
        </Select>
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as UnitStatus | '');
            setPage(1);
          }}
          className="lg:w-40"
        >
          <option value="">Todas as situações</option>
          <option value="ACTIVE">Ativas</option>
          <option value="INACTIVE">Inativas</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhuma unidade encontrada"
        emptyDescription="Cadastre as unidades para vincular moradores e reservas."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <UnitFormDialog
        key={editing?.id ?? 'new'}
        open={formOpen}
        onOpenChange={(value) => {
          setFormOpen(value);
          if (!value) {
            setEditing(null);
          }
        }}
        unit={editing}
      />

      <Dialog
        open={Boolean(deactivating)}
        onOpenChange={(value) => !value && setDeactivating(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desativar unidade?</DialogTitle>
            <DialogDescription>
              A unidade {deactivating?.number} deixará de aceitar novas reservas. Os vínculos
              existentes são preservados.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeactivating(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={deactivate.isPending}
              onClick={() => deactivating && deactivate.mutate(deactivating.id)}
            >
              Desativar unidade
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
