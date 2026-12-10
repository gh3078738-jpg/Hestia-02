import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Building2, MoreHorizontal, Pencil, Plus, Power } from 'lucide-react';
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
import { Badge, Button, Field, Input, Select, Textarea } from '@/components/ui/primitives';
import { useDebouncedValue, usePagedQuery } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { statusLabels } from '@/lib/format';
import { isAdmin } from '@/lib/permissions';
import type { Block, MessageResponse, UnitStatus } from '@/types';

const PAGE_SIZE = 10;

const blockSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do bloco.').max(120),
  address: z.string().trim().max(255).optional(),
  description: z.string().trim().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

type BlockValues = z.infer<typeof blockSchema>;

function BlockFormDialog({
  open,
  onOpenChange,
  block,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  block: Block | null;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(block);
  const form = useForm<BlockValues>({
    resolver: zodResolver(blockSchema),
    defaultValues: {
      name: block?.name ?? '',
      address: block?.address ?? '',
      description: block?.description ?? '',
      status: block?.status ?? 'ACTIVE',
    },
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['blocks'] });
    void queryClient.invalidateQueries({ queryKey: ['units'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const mutation = useMutation({
    mutationFn: (values: BlockValues) =>
      isEdit
        ? api.patch<Block>(`/api/blocks/${block?.id}`, {
            ...values,
            address: values.address || null,
            description: values.description || null,
          })
        : api.post<Block>('/api/blocks', {
            name: values.name,
            address: values.address || null,
            description: values.description || null,
          }),
    onSuccess: () => {
      toast.success(isEdit ? 'Bloco atualizado.' : 'Bloco criado.');
      invalidate();
      onOpenChange(false);
      if (!isEdit) {
        form.reset();
      }
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar o bloco.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar bloco' : 'Novo bloco'}</DialogTitle>
          <DialogDescription>
            Blocos agrupam as unidades do condomínio. Você pode adicionar unidades em seguida.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Nome" error={form.formState.errors.name?.message}>
            <Input placeholder="Bloco A, Torre Norte…" {...form.register('name')} />
          </Field>
          <Field label="Endereço" error={form.formState.errors.address?.message}>
            <Input placeholder="Rua, número e complemento" {...form.register('address')} />
          </Field>
          <Field label="Observações" error={form.formState.errors.description?.message}>
            <Textarea
              rows={3}
              placeholder="Informações úteis sobre este bloco"
              {...form.register('description')}
            />
          </Field>
          {isEdit ? (
            <Field label="Situação">
              <Select {...form.register('status')}>
                <option value="ACTIVE">Ativo</option>
                <option value="INACTIVE">Inativo</option>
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
              {mutation.isPending ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Criar bloco'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BlocksPage() {
  const { user } = useAuth();
  const canManage = isAdmin(user?.role);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<UnitStatus | ''>('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Block | null>(null);
  const [deactivating, setDeactivating] = useState<Block | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<Block>('blocks', '/api/blocks', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => api.delete<MessageResponse>(`/api/blocks/${id}`),
    onSuccess: () => {
      toast.success('Bloco desativado.');
      setDeactivating(null);
      void queryClient.invalidateQueries({ queryKey: ['blocks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível desativar.');
    },
  });

  const columns: ColumnDef<Block, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Bloco',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-moss-100 text-moss-800">
            <Building2 className="size-4" />
          </div>
          <div>
            <p className="font-medium text-ink">{row.original.name}</p>
            <p className="text-xs text-muted">{row.original.address ?? 'Sem endereço'}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'units_count',
      header: 'Unidades',
      cell: ({ row }) => <Badge tone="neutral">{row.original.units_count}</Badge>,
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
            cell: ({ row }: { row: { original: Block } }) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Ações do bloco">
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
          } as ColumnDef<Block, unknown>,
        ]
      : []),
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Blocos"
        description="A estrutura física do condomínio começa aqui."
        actions={
          canManage ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" /> Novo bloco
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Buscar bloco…"
          className="sm:w-96 sm:shrink-0"
        />
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as UnitStatus | '');
            setPage(1);
          }}
          className="sm:w-44"
        >
          <option value="">Todas as situações</option>
          <option value="ACTIVE">Ativos</option>
          <option value="INACTIVE">Inativos</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhum bloco cadastrado"
        emptyDescription="Crie o primeiro bloco para começar a organizar as unidades."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <BlockFormDialog
        key={editing?.id ?? 'new'}
        open={formOpen}
        onOpenChange={(value) => {
          setFormOpen(value);
          if (!value) {
            setEditing(null);
          }
        }}
        block={editing}
      />

      <Dialog
        open={Boolean(deactivating)}
        onOpenChange={(value) => !value && setDeactivating(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desativar bloco?</DialogTitle>
            <DialogDescription>
              {deactivating?.name} ficará indisponível para novas unidades e reservas. O histórico
              permanece preservado.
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
              Desativar bloco
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
