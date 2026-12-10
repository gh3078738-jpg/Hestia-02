import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Car, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { useAuth } from '@/app/use-auth';
import { DataTable, Pagination, SearchInput } from '@/components/data/data-table';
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
import {
  useBlocks,
  useDebouncedValue,
  usePagedQuery,
  useReference,
  useUnitsByBlock,
} from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { isStaff } from '@/lib/permissions';
import type { MessageResponse, UserOut, Vehicle } from '@/types';

const PAGE_SIZE = 12;
const PLATE_PATTERN = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

function normalizePlate(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

const vehicleSchema = z.object({
  plate: z
    .string()
    .trim()
    .min(7, 'Informe a placa.')
    .refine((value) => PLATE_PATTERN.test(normalizePlate(value)), {
      message: 'Use uma placa no formato ABC1234 ou ABC1D23.',
    }),
  brand: z.string().trim().max(100).optional(),
  model: z.string().trim().max(100).optional(),
  color: z.string().trim().max(60).optional(),
  resident_user_id: z.string().optional(),
});

type VehicleValues = z.infer<typeof vehicleSchema>;

function VehicleDialog({
  open,
  onOpenChange,
  vehicle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: Vehicle | null;
}) {
  const { user } = useAuth();
  const staff = isStaff(user?.role);
  const queryClient = useQueryClient();
  const isEdit = Boolean(vehicle);
  const residentsQuery = useReference<UserOut>(
    'residents-picker',
    '/api/users',
    open && staff && !isEdit,
    { role: 'RESIDENT' },
  );

  const resolver = useMemo(
    () =>
      zodResolver(
        vehicleSchema.superRefine((values, context) => {
          if (staff && !isEdit && !values.resident_user_id) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['resident_user_id'],
              message: 'Selecione o morador responsável.',
            });
          }
        }),
      ),
    [staff, isEdit],
  );

  const form = useForm<VehicleValues>({
    resolver,
    defaultValues: {
      plate: vehicle?.plate ?? '',
      brand: vehicle?.brand ?? '',
      model: vehicle?.model ?? '',
      color: vehicle?.color ?? '',
      resident_user_id: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: VehicleValues) => {
      const payload = {
        plate: normalizePlate(values.plate),
        brand: values.brand || null,
        model: values.model || null,
        color: values.color || null,
        resident_user_id: staff && !isEdit ? values.resident_user_id || null : undefined,
      };
      return isEdit
        ? api.patch<Vehicle>(`/api/vehicles/${vehicle?.id}`, payload)
        : api.post<Vehicle>('/api/vehicles', payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Veículo atualizado.' : 'Veículo cadastrado.');
      void queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      onOpenChange(false);
      if (!isEdit) {
        form.reset({
          plate: '',
          brand: '',
          model: '',
          color: '',
          resident_user_id: '',
        });
      }
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar o veículo.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar veículo' : 'Novo veículo'}</DialogTitle>
          <DialogDescription>
            A unidade do veículo vem do cadastro do morador e facilita a identificação na portaria.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field
            label="Placa"
            className="sm:col-span-2"
            hint="Aceita o formato antigo (ABC1234) e Mercosul (ABC1D23)."
            error={form.formState.errors.plate?.message}
          >
            <Input
              placeholder="ABC1D23"
              autoCapitalize="characters"
              className="font-mono tracking-widest uppercase"
              {...form.register('plate')}
            />
          </Field>
          <Field label="Marca" error={form.formState.errors.brand?.message}>
            <Input placeholder="Volkswagen" {...form.register('brand')} />
          </Field>
          <Field label="Modelo" error={form.formState.errors.model?.message}>
            <Input placeholder="Golf" {...form.register('model')} />
          </Field>
          <Field label="Cor" error={form.formState.errors.color?.message}>
            <Input placeholder="Prata" {...form.register('color')} />
          </Field>
          {staff && !isEdit ? (
            <Field
              label="Morador responsável"
              className="sm:col-span-2"
              error={form.formState.errors.resident_user_id?.message}
            >
              <Select {...form.register('resident_user_id')} disabled={residentsQuery.isLoading}>
                <option value="">Selecione o morador…</option>
                {(residentsQuery.data?.items ?? []).map((resident) => (
                  <option key={resident.id} value={resident.id}>
                    {resident.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          {form.formState.errors.root?.message ? (
            <p className="text-sm font-medium text-red-700 sm:col-span-2">
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <DialogFooter className="sm:col-span-2">
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending
                ? 'Salvando…'
                : isEdit
                  ? 'Salvar alterações'
                  : 'Cadastrar veículo'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function VehiclesPage() {
  const { user } = useAuth();
  const staff = isStaff(user?.role);
  const queryClient = useQueryClient();
  const blocksQuery = useBlocks(staff);
  const [search, setSearch] = useState('');
  const [blockId, setBlockId] = useState('');
  const [unitId, setUnitId] = useState('');
  const filterUnitsQuery = useUnitsByBlock(blockId, staff);
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [deleting, setDeleting] = useState<Vehicle | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<Vehicle>('vehicles', '/api/vehicles', {
    page,
    page_size: PAGE_SIZE,
    search: staff ? debouncedSearch || undefined : undefined,
    unit_id: staff ? unitId || undefined : undefined,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete<MessageResponse>(`/api/vehicles/${id}`),
    onSuccess: () => {
      toast.success('Veículo removido.');
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível remover.');
    },
  });

  const columns: ColumnDef<Vehicle, unknown>[] = [
    {
      accessorKey: 'plate',
      header: 'Placa',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-moss-100 text-moss-800">
            <Car className="size-4" />
          </div>
          <span className="font-mono text-sm font-semibold tracking-widest text-ink uppercase">
            {row.original.plate}
          </span>
        </div>
      ),
    },
    {
      id: 'vehicle',
      header: 'Veículo',
      cell: ({ row }) => (
        <div>
          <p className="text-sm text-ink-soft">
            {[row.original.brand, row.original.model].filter(Boolean).join(' ') || 'Não informado'}
          </p>
          <p className="text-xs text-muted">{row.original.color ?? 'Cor não informada'}</p>
        </div>
      ),
    },
    {
      accessorKey: 'unit_label',
      header: 'Unidade',
      cell: ({ row }) => <Badge tone="neutral">{row.original.unit_label}</Badge>,
    },
    {
      accessorKey: 'created_at',
      header: 'Cadastrado em',
      cell: ({ row }) => (
        <span className="text-sm text-ink-soft">{formatDate(row.original.created_at)}</span>
      ),
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Ações do veículo">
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
            <DropdownMenuItem destructive onSelect={() => setDeleting(row.original)}>
              <Trash2 className="size-4" /> Remover
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Veículos"
        description={
          staff
            ? 'Veículos cadastrados por unidade, para consulta na portaria.'
            : 'Você pode cadastrar um veículo.'
        }
        actions={
          (staff || query.data?.total === 0) && (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" /> Novo veículo
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {staff && (
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Buscar por placa, marca ou modelo…"
            className="sm:w-96 sm:shrink-0"
          />
        )}
        {staff ? (
          <>
            <Select
              value={blockId}
              onChange={(event) => {
                setBlockId(event.target.value);
                setUnitId('');
                setPage(1);
              }}
              className="sm:w-48"
            >
              <option value="">Todos os blocos</option>
              {(blocksQuery.data?.items ?? []).map((block) => (
                <option key={block.id} value={block.id}>
                  {block.name}
                </option>
              ))}
            </Select>
            <Select
              value={unitId}
              onChange={(event) => {
                setUnitId(event.target.value);
                setPage(1);
              }}
              className="sm:w-56"
              disabled={!blockId || filterUnitsQuery.isLoading}
            >
              <option value="">Todas as unidades</option>
              {(filterUnitsQuery.data?.items ?? []).map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.number}
                </option>
              ))}
            </Select>
          </>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhum veículo cadastrado"
        emptyDescription="Cadastre um veículo para facilitar a identificação na portaria."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <VehicleDialog
        key={editing?.id ?? 'new'}
        open={formOpen}
        onOpenChange={(value) => {
          setFormOpen(value);
          if (!value) {
            setEditing(null);
          }
        }}
        vehicle={editing}
      />

      <Dialog open={Boolean(deleting)} onOpenChange={(value) => !value && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover veículo?</DialogTitle>
            <DialogDescription>
              A placa {deleting?.plate} será removida do cadastro da unidade. O histórico de
              auditoria é preservado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={remove.isPending}
              onClick={() => deleting && remove.mutate(deleting.id)}
            >
              Remover veículo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
