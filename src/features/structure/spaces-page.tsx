import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Pencil, Plus, Power, Trees } from 'lucide-react';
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
import type { MessageResponse, Space, UnitStatus } from '@/types';

const PAGE_SIZE = 12;

const spaceSchema = z
  .object({
    name: z.string().trim().min(1, 'Informe o nome do espaço.').max(160),
    description: z.string().trim().optional(),
    capacity: z.string().trim().optional(),
    location: z.string().trim().max(255).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  .refine((values) => !values.capacity || Number(values.capacity) > 0, {
    path: ['capacity'],
    message: 'Informe uma capacidade válida.',
  });

type SpaceValues = z.infer<typeof spaceSchema>;

function SpaceFormDialog({
  open,
  onOpenChange,
  space,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  space: Space | null;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(space);
  const form = useForm<SpaceValues>({
    resolver: zodResolver(spaceSchema),
    defaultValues: {
      name: space?.name ?? '',
      description: space?.description ?? '',
      capacity: space?.capacity ? String(space.capacity) : '',
      location: space?.location ?? '',
      status: space?.status ?? 'ACTIVE',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: SpaceValues) => {
      const payload = {
        name: values.name,
        description: values.description || null,
        capacity: values.capacity ? Number(values.capacity) : null,
        location: values.location || null,
        ...(isEdit ? { status: values.status } : {}),
      };
      return isEdit
        ? api.patch<Space>(`/api/spaces/${space?.id}`, payload)
        : api.post<Space>('/api/spaces', payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Espaço atualizado.' : 'Espaço criado.');
      void queryClient.invalidateQueries({ queryKey: ['spaces'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onOpenChange(false);
      if (!isEdit) {
        form.reset();
      }
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar o espaço.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar espaço' : 'Novo espaço'}</DialogTitle>
          <DialogDescription>
            Áreas compartilhadas ficam disponíveis para reservas dos moradores.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Nome" error={form.formState.errors.name?.message}>
            <Input
              placeholder="Salão de festas, quadra, churrasqueira…"
              {...form.register('name')}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Capacidade"
              hint="Número máximo de pessoas."
              error={form.formState.errors.capacity?.message}
            >
              <Input type="number" min={1} max={5000} {...form.register('capacity')} />
            </Field>
            <Field label="Localização" error={form.formState.errors.location?.message}>
              <Input placeholder="Térreo, cobertura…" {...form.register('location')} />
            </Field>
          </div>
          <Field label="Descrição" error={form.formState.errors.description?.message}>
            <Textarea
              rows={3}
              placeholder="Regras de uso, equipamentos disponíveis…"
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
              {mutation.isPending ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Criar espaço'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SpacesPage() {
  const { user } = useAuth();
  const canManage = isAdmin(user?.role);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<UnitStatus | ''>('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Space | null>(null);
  const [deactivating, setDeactivating] = useState<Space | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<Space>('spaces', '/api/spaces', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: canManage ? status || undefined : undefined,
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => api.delete<MessageResponse>(`/api/spaces/${id}`),
    onSuccess: () => {
      toast.success('Espaço desativado.');
      setDeactivating(null);
      void queryClient.invalidateQueries({ queryKey: ['spaces'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível desativar.');
    },
  });

  const columns: ColumnDef<Space, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Espaço',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-moss-100 text-moss-800">
            <Trees className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-ink">{row.original.name}</p>
            <p className="line-clamp-1 text-xs text-muted">
              {row.original.description ?? 'Sem descrição'}
            </p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'capacity',
      header: 'Capacidade',
      cell: ({ row }) =>
        row.original.capacity ? (
          <Badge tone="neutral">{row.original.capacity} pessoas</Badge>
        ) : (
          <span className="text-xs text-muted">Não informada</span>
        ),
    },
    {
      accessorKey: 'location',
      header: 'Local',
      cell: ({ row }) => row.original.location ?? '—',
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
            cell: ({ row }: { row: { original: Space } }) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Ações do espaço">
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
          } as ColumnDef<Space, unknown>,
        ]
      : []),
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Espaços"
        description="Áreas compartilhadas disponíveis para reserva."
        actions={
          canManage ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" /> Novo espaço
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
          placeholder="Buscar espaço…"
          className="sm:w-96 sm:shrink-0"
        />
        {canManage ? (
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
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhum espaço disponível"
        emptyDescription="A administração pode cadastrar salões, quadras e outras áreas comuns."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <SpaceFormDialog
        key={editing?.id ?? 'new'}
        open={formOpen}
        onOpenChange={(value) => {
          setFormOpen(value);
          if (!value) {
            setEditing(null);
          }
        }}
        space={editing}
      />

      <Dialog
        open={Boolean(deactivating)}
        onOpenChange={(value) => !value && setDeactivating(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desativar espaço?</DialogTitle>
            <DialogDescription>
              {deactivating?.name} deixará de aparecer para novas reservas. Reservas existentes
              continuam válidas.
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
              Desativar espaço
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
