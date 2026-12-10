import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, MoreHorizontal, Pencil, Plus, RotateCcw, Wrench } from 'lucide-react';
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PageHeader } from '@/components/ui/feedback';
import { Button, Field, Input, Select, Textarea } from '@/components/ui/primitives';
import { useBlocks, useDebouncedValue, usePagedQuery, useUnitsByBlock } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { formatDateTime, maintenanceLabels } from '@/lib/format';
import type { Maintenance, MaintenanceStatus } from '@/types';

const PAGE_SIZE = 12;

const maintenanceSchema = z
  .object({
    title: z.string().trim().min(3, 'Descreva o problema em poucas palavras.').max(180),
    description: z.string().trim().min(3, 'Descreva o chamado.').max(4000),
    block_id: z.string().optional(),
    unit_id: z.string().optional(),
    location: z.string().trim().max(255).optional(),
    status: z.enum(['OPEN', 'IN_PROGRESS', 'DONE']).optional(),
  })
  .superRefine((values, context) => {
    if (!values.unit_id && !values.location?.trim()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['location'],
        message: 'Informe o local do problema.',
      });
    }
  });

type MaintenanceValues = z.infer<typeof maintenanceSchema>;

function MaintenanceDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: Maintenance | null;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(item);
  const blocksQuery = useBlocks(open);
  const form = useForm<MaintenanceValues>({
    resolver: zodResolver(maintenanceSchema),
    defaultValues: {
      title: item?.title ?? '',
      description: item?.description ?? '',
      block_id: item?.unit_block_id ?? '',
      unit_id: item?.unit_id ?? '',
      location: item?.location ?? '',
      status: item?.status ?? 'OPEN',
    },
  });
  const blockId = form.watch('block_id') ?? '';
  const unitId = form.watch('unit_id') ?? '';
  const unitsQuery = useUnitsByBlock(blockId, open);

  const mutation = useMutation({
    mutationFn: (values: MaintenanceValues) => {
      const location = values.unit_id ? null : values.location || null;
      if (isEdit) {
        return api.patch<Maintenance>(`/api/maintenance/${item?.id}`, {
          title: values.title,
          description: values.description,
          unit_id: values.unit_id || null,
          location,
          status: values.status,
        });
      }
      return api.post<Maintenance>('/api/maintenance', {
        title: values.title,
        description: values.description,
        unit_id: values.unit_id || null,
        location,
      });
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Chamado atualizado.' : 'Chamado aberto.');
      void queryClient.invalidateQueries({ queryKey: ['maintenance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onOpenChange(false);
      if (!isEdit) {
        form.reset({
          title: '',
          description: '',
          block_id: '',
          unit_id: '',
          location: '',
          status: 'OPEN',
        });
      }
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar o chamado.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar chamado' : 'Novo chamado'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Atualize os detalhes e o andamento da manutenção.'
              : 'Registre o problema para acompanhar até a conclusão.'}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Título" error={form.formState.errors.title?.message}>
            <Input
              placeholder="Vazamento no salão, lâmpada queimada…"
              {...form.register('title')}
            />
          </Field>
          <Field
            label="Descrição"
            hint="Quanto mais contexto, mais rápido a equipe resolve."
            error={form.formState.errors.description?.message}
          >
            <Textarea
              rows={5}
              placeholder="Descreva o problema"
              {...form.register('description')}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            {isEdit ? (
              <Field label="Situação" error={form.formState.errors.status?.message}>
                <Select {...form.register('status')}>
                  <option value="OPEN">Aberto</option>
                  <option value="IN_PROGRESS">Em andamento</option>
                  <option value="DONE">Concluído</option>
                </Select>
              </Field>
            ) : null}
            <Field label="Bloco" error={form.formState.errors.block_id?.message}>
              <Select
                {...form.register('block_id')}
                onChange={(event) => {
                  form.setValue('block_id', event.target.value);
                  form.setValue('unit_id', '');
                }}
                disabled={blocksQuery.isLoading}
              >
                <option value="">Sem bloco</option>
                {(blocksQuery.data?.items ?? []).map((block) => (
                  <option key={block.id} value={block.id}>
                    {block.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Unidade" error={form.formState.errors.unit_id?.message}>
              <Select {...form.register('unit_id')} disabled={!blockId || unitsQuery.isLoading}>
                <option value="">Área comum / sem unidade</option>
                {(unitsQuery.data?.items ?? []).map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.number}
                  </option>
                ))}
              </Select>
            </Field>
            {unitId ? null : (
              <Field
                label="Local"
                className="sm:col-span-2"
                hint="Ex.: Hall do bloco A, garagem…"
                error={form.formState.errors.location?.message}
              >
                <Input placeholder="Local do problema" {...form.register('location')} />
              </Field>
            )}
          </div>
          {form.formState.errors.root?.message ? (
            <p className="text-sm font-medium text-red-700">{form.formState.errors.root.message}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Abrir chamado'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MaintenancePage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<MaintenanceStatus | ''>('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Maintenance | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<Maintenance>('maintenance', '/api/maintenance', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: MaintenanceStatus }) =>
      api.patch<Maintenance>(`/api/maintenance/${id}`, { status: next }),
    onSuccess: (data) => {
      toast.success(`Chamado marcado como ${maintenanceLabels[data.status].toLowerCase()}.`);
      void queryClient.invalidateQueries({ queryKey: ['maintenance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível atualizar.');
    },
  });

  const columns: ColumnDef<Maintenance, unknown>[] = [
    {
      accessorKey: 'title',
      header: 'Chamado',
      cell: ({ row }) => (
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-paper-deep text-ink-soft">
            <Wrench className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-ink">{row.original.title}</p>
            <p className="line-clamp-2 text-xs text-muted">{row.original.description}</p>
          </div>
        </div>
      ),
    },
    {
      id: 'place',
      header: 'Local / unidade',
      cell: ({ row }) => (
        <div>
          <p className="text-sm text-ink-soft">
            {row.original.unit_label ?? row.original.location ?? 'Área comum'}
          </p>
          {row.original.unit_label && row.original.location ? (
            <p className="text-xs text-muted">{row.original.location}</p>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'opened_at',
      header: 'Aberto em',
      cell: ({ row }) => (
        <div>
          <p className="text-sm text-ink-soft">{formatDateTime(row.original.opened_at)}</p>
          {row.original.closed_at ? (
            <p className="text-xs text-muted">
              Concluído em {formatDateTime(row.original.closed_at)}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Situação',
      cell: ({ row }) => <StatusBadge status={row.original.status} labels={maintenanceLabels} />,
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Ações do chamado">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Ações</DropdownMenuLabel>
              <DropdownMenuItem
                onSelect={() => {
                  setEditing(item);
                  setFormOpen(true);
                }}
              >
                <Pencil className="size-4" /> Editar chamado
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {item.status !== 'IN_PROGRESS' ? (
                <DropdownMenuItem
                  onSelect={() => statusMutation.mutate({ id: item.id, next: 'IN_PROGRESS' })}
                >
                  <Wrench className="size-4" /> Iniciar atendimento
                </DropdownMenuItem>
              ) : null}
              {item.status !== 'DONE' ? (
                <DropdownMenuItem
                  onSelect={() => statusMutation.mutate({ id: item.id, next: 'DONE' })}
                >
                  <CheckCircle2 className="size-4" /> Concluir chamado
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onSelect={() => statusMutation.mutate({ id: item.id, next: 'OPEN' })}
                >
                  <RotateCcw className="size-4" /> Reabrir chamado
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Manutenção"
        description="Chamados, andamento e conclusão dos reparos do condomínio."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" /> Novo chamado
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
          placeholder="Buscar chamado…"
          className="sm:w-96 sm:shrink-0"
        />
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as MaintenanceStatus | '');
            setPage(1);
          }}
          className="sm:w-52"
        >
          <option value="">Todas as situações</option>
          <option value="OPEN">Abertos</option>
          <option value="IN_PROGRESS">Em andamento</option>
          <option value="DONE">Concluídos</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhum chamado encontrado"
        emptyDescription="Abra o primeiro chamado para acompanhar a manutenção do condomínio."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <MaintenanceDialog
        key={editing?.id ?? 'new'}
        open={formOpen}
        onOpenChange={(value) => {
          setFormOpen(value);
          if (!value) {
            setEditing(null);
          }
        }}
        item={editing}
      />
    </PageContainer>
  );
}
