import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, MoreHorizontal, PackagePlus, RotateCcw, Undo2 } from 'lucide-react';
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
import { Button, Field, Input, Select } from '@/components/ui/primitives';
import { useBlocks, useDebouncedValue, usePagedQuery, useUnitsByBlock } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { formatDateTime, packageLabels } from '@/lib/format';
import { isStaff } from '@/lib/permissions';
import type { Package, PackageStatus } from '@/types';

const PAGE_SIZE = 12;

const packageSchema = z.object({
  description: z
    .string()
    .trim()
    .min(2, 'Descreva a encomenda.')
    .max(255, 'Use até 255 caracteres.'),
  recipient: z.string().trim().max(160).optional(),
  block_id: z.string().min(1, 'Selecione o bloco.'),
  unit_id: z.string().min(1, 'Selecione a unidade de destino.'),
});

type PackageValues = z.infer<typeof packageSchema>;

function ReceivePackageDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const blocksQuery = useBlocks(open);
  const form = useForm<PackageValues>({
    resolver: zodResolver(packageSchema),
    defaultValues: { description: '', recipient: '', block_id: '', unit_id: '' },
  });
  const blockId = form.watch('block_id');
  const unitsQuery = useUnitsByBlock(blockId, open);

  const mutation = useMutation({
    mutationFn: (values: PackageValues) =>
      api.post<Package>('/api/packages', {
        description: values.description,
        recipient: values.recipient || null,
        unit_id: values.unit_id,
      }),
    onSuccess: () => {
      toast.success('Encomenda registrada.');
      void queryClient.invalidateQueries({ queryKey: ['packages'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      form.reset({ description: '', recipient: '', block_id: '', unit_id: '' });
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
          <DialogTitle>Receber encomenda</DialogTitle>
          <DialogDescription>
            O horário de recebimento é gravado automaticamente. O morador verá a encomenda
            aguardando retirada.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field
            label="Descrição"
            hint="Caixa, envelope, transportadora…"
            error={form.formState.errors.description?.message}
          >
            <Input
              placeholder="Envelope dos Correios"
              autoFocus
              {...form.register('description')}
            />
          </Field>
          <Field label="Destinatário" error={form.formState.errors.recipient?.message}>
            <Input placeholder="Opcional" {...form.register('recipient')} />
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
              <option value="">Selecione…</option>
              {(blocksQuery.data?.items ?? []).map((block) => (
                <option key={block.id} value={block.id}>
                  {block.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Unidade" error={form.formState.errors.unit_id?.message}>
            <Select {...form.register('unit_id')} disabled={!blockId || unitsQuery.isLoading}>
              <option value="">Selecione…</option>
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
              <PackagePlus className="size-4" />
              {mutation.isPending ? 'Registrando…' : 'Registrar recebimento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PackagesPage() {
  const { user } = useAuth();
  const staff = isStaff(user?.role);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<PackageStatus | ''>('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [changing, setChanging] = useState<Package | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<Package>('packages', '/api/packages', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, pickedUp }: { id: string; pickedUp: boolean }) =>
      api.patch<Package>(`/api/packages/${id}`, {
        picked_up: pickedUp,
        status: pickedUp ? 'PICKED_UP' : 'WAITING',
      }),
    onSuccess: (data) => {
      toast.success(data.status === 'PICKED_UP' ? 'Retirada registrada.' : 'Encomenda reaberta.');
      setChanging(null);
      void queryClient.invalidateQueries({ queryKey: ['packages'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : 'Não foi possível atualizar a encomenda.',
      );
    },
  });

  const columns: ColumnDef<Package, unknown>[] = [
    {
      accessorKey: 'description',
      header: 'Encomenda',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-ink">{row.original.description}</p>
          <p className="text-xs text-muted">
            {row.original.recipient
              ? `Para ${row.original.recipient}`
              : 'Destinatário não informado'}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'unit_label',
      header: 'Unidade',
      cell: ({ row }) => <span className="text-sm text-ink-soft">{row.original.unit_label}</span>,
    },
    {
      accessorKey: 'received_at',
      header: 'Recebida',
      cell: ({ row }) => (
        <div>
          <p className="text-sm text-ink-soft">{formatDateTime(row.original.received_at)}</p>
          {row.original.picked_up_at ? (
            <p className="text-xs text-muted">
              Retirada em {formatDateTime(row.original.picked_up_at)}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Situação',
      cell: ({ row }) => <StatusBadge status={row.original.status} labels={packageLabels} />,
    },
    ...(staff
      ? [
          {
            id: 'actions',
            header: '',
            enableSorting: false,
            cell: ({ row }: { row: { original: Package } }) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Ações da encomenda">
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Ações</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => setChanging(row.original)}>
                    {row.original.status === 'WAITING' ? (
                      <>
                        <CheckCircle2 className="size-4" /> Marcar como retirada
                      </>
                    ) : (
                      <>
                        <RotateCcw className="size-4" /> Reabrir como aguardando
                      </>
                    )}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ),
          } as ColumnDef<Package, unknown>,
        ]
      : []),
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Encomendas"
        description={
          staff
            ? 'Recebimento e retirada de encomendas na portaria.'
            : 'Encomendas recebidas na portaria para as suas unidades.'
        }
        actions={
          staff ? (
            <Button onClick={() => setFormOpen(true)}>
              <PackagePlus className="size-4" /> Receber encomenda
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
          placeholder="Buscar por descrição ou destinatário…"
          className="sm:w-96 sm:shrink-0"
        />
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as PackageStatus | '');
            setPage(1);
          }}
          className="sm:w-52"
        >
          <option value="">Todas as situações</option>
          <option value="WAITING">Aguardando retirada</option>
          <option value="PICKED_UP">Retiradas</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhuma encomenda encontrada"
        emptyDescription={
          staff
            ? 'Registre a primeira encomenda recebida na portaria.'
            : 'Quando houver uma encomenda para sua unidade, ela aparecerá aqui.'
        }
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <ReceivePackageDialog
        key={formOpen ? 'open' : 'closed'}
        open={formOpen}
        onOpenChange={setFormOpen}
      />

      <Dialog open={Boolean(changing)} onOpenChange={(value) => !value && setChanging(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {changing?.status === 'WAITING' ? 'Confirmar retirada?' : 'Reabrir encomenda?'}
            </DialogTitle>
            <DialogDescription>
              {changing?.status === 'WAITING'
                ? `${changing?.description} será marcada como retirada agora.`
                : `${changing?.description} voltará para a lista de encomendas aguardando retirada.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChanging(null)}>
              Cancelar
            </Button>
            <Button
              disabled={updateStatus.isPending}
              onClick={() =>
                changing &&
                updateStatus.mutate({
                  id: changing.id,
                  pickedUp: changing.status === 'WAITING',
                })
              }
            >
              {changing?.status === 'WAITING' ? (
                <>
                  <CheckCircle2 className="size-4" /> Registrar retirada
                </>
              ) : (
                <>
                  <Undo2 className="size-4" /> Reabrir encomenda
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
