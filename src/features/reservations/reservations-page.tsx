import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CalendarPlus, MoreHorizontal, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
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
import { Button, Field, Input, Select, Textarea } from '@/components/ui/primitives';
import { useDebouncedValue, usePagedQuery, useReference } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { formatDate, formatDayMonth, reservationLabels, weekday } from '@/lib/format';
import { isStaff } from '@/lib/permissions';
import type { Reservation, ReservationStatus, Space, UserOut } from '@/types';

const PAGE_SIZE = 12;

function todayInSaoPaulo(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

const reservationSchema = z.object({
  space_id: z.string().min(1, 'Selecione o espaço.'),
  resident_user_id: z.string().optional(),
  date: z.string().min(1, 'Escolha a data.'),
  start: z.string().min(1, 'Informe o início.'),
  end: z.string().min(1, 'Informe o término.'),
  notes: z.string().trim().max(255).optional(),
});

type ReservationValues = z.infer<typeof reservationSchema>;

function ReservationFormDialog({
  open,
  onOpenChange,
  staffCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffCreate: boolean;
}) {
  const queryClient = useQueryClient();
  const spacesQuery = useReference<Space>('spaces-ref', '/api/spaces');
  const residentsQuery = useReference<UserOut>('residents-picker', '/api/users', staffCreate, {
    role: 'RESIDENT',
  });

  const resolver = useMemo(
    () =>
      zodResolver(
        reservationSchema.superRefine((values, context) => {
          if (staffCreate && !values.resident_user_id) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['resident_user_id'],
              message: 'Selecione o morador responsável.',
            });
          }
        }),
      ),
    [staffCreate],
  );

  const form = useForm<ReservationValues>({
    resolver,
    defaultValues: {
      space_id: '',
      resident_user_id: '',
      date: todayInSaoPaulo(),
      start: '',
      end: '',
      notes: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: ReservationValues) =>
      api.post<Reservation>('/api/reservations', {
        space_id: values.space_id,
        resident_user_id: staffCreate ? values.resident_user_id : undefined,
        date: values.date,
        start: values.start,
        end: values.end,
        notes: values.notes || null,
      }),
    onSuccess: (data) => {
      toast.success(
        data.status === 'PENDING'
          ? 'Reserva solicitada. Aguardando confirmação da portaria.'
          : 'Reserva confirmada.',
      );
      void queryClient.invalidateQueries({ queryKey: ['reservations'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      form.reset({
        space_id: '',
        resident_user_id: '',
        date: todayInSaoPaulo(),
        start: '',
        end: '',
        notes: '',
      });
      onOpenChange(false);
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível reservar.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova reserva</DialogTitle>
          <DialogDescription>
            O horário fica bloqueado para você. Reservas de moradores aguardam confirmação da
            portaria.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field
            label="Espaço"
            className="sm:col-span-2"
            error={form.formState.errors.space_id?.message}
          >
            <Select {...form.register('space_id')} disabled={spacesQuery.isLoading}>
              <option value="">Selecione…</option>
              {(spacesQuery.data?.items ?? []).map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                  {space.capacity ? ` · até ${space.capacity} pessoas` : ''}
                </option>
              ))}
            </Select>
          </Field>

          {staffCreate ? (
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

          <Field label="Data" error={form.formState.errors.date?.message}>
            <Input type="date" min={todayInSaoPaulo()} {...form.register('date')} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Início" error={form.formState.errors.start?.message}>
              <Input type="time" step={900} {...form.register('start')} />
            </Field>
            <Field label="Término" error={form.formState.errors.end?.message}>
              <Input type="time" step={900} {...form.register('end')} />
            </Field>
          </div>
          <Field
            label="Observações"
            className="sm:col-span-2"
            error={form.formState.errors.notes?.message}
          >
            <Textarea rows={2} placeholder="Opcional" {...form.register('notes')} />
          </Field>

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
              <CalendarPlus className="size-4" />
              {mutation.isPending ? 'Reservando…' : 'Confirmar reserva'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ReservationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const staffCreate = isStaff(user?.role);
  const canManageStatus = user?.role !== 'RESIDENT';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ReservationStatus | ''>('');
  const [spaceId, setSpaceId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [cancelling, setCancelling] = useState<Reservation | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const spacesQuery = useReference<Space>('spaces-ref', '/api/spaces');
  const query = usePagedQuery<Reservation>('reservations', '/api/reservations', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
    space_id: spaceId || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: ReservationStatus }) =>
      api.patch<Reservation>(`/api/reservations/${id}/status`, { status: next }),
    onSuccess: (data) => {
      toast.success(`Reserva marcada como ${reservationLabels[data.status].toLowerCase()}.`);
      setCancelling(null);
      void queryClient.invalidateQueries({ queryKey: ['reservations'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível atualizar.');
    },
  });

  const columns: ColumnDef<Reservation, unknown>[] = [
    {
      accessorKey: 'date',
      header: 'Data',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-ink">{formatDate(row.original.date)}</p>
          <p className="text-xs text-muted">{weekday(row.original.date)}</p>
        </div>
      ),
    },
    {
      accessorKey: 'space_name',
      header: 'Espaço',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-ink">{row.original.space_name}</p>
          <p className="text-xs text-muted">
            {row.original.start}–{row.original.end}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'resident_name',
      header: 'Morador',
      cell: ({ row }) => <span className="text-sm text-ink">{row.original.resident_name}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Situação',
      cell: ({ row }) => <StatusBadge status={row.original.status} labels={reservationLabels} />,
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => {
        const reservation = row.original;
        const mine = reservation.resident_user_id === user?.id;
        const canCancel = reservation.status !== 'CANCELLED' && (canManageStatus || mine);
        if (!canCancel && !canManageStatus) {
          return null;
        }
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Ações da reserva">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{formatDayMonth(reservation.date)}</DropdownMenuLabel>
              {canManageStatus && reservation.status !== 'CONFIRMED' ? (
                <DropdownMenuItem
                  onSelect={() => statusMutation.mutate({ id: reservation.id, next: 'CONFIRMED' })}
                >
                  Confirmar reserva
                </DropdownMenuItem>
              ) : null}
              {canCancel ? (
                <DropdownMenuItem destructive onSelect={() => setCancelling(reservation)}>
                  <XCircle className="size-4" /> Cancelar reserva
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Reservas"
        description="Espaços compartilhados, horários e responsáveis."
        actions={
          staffCreate || user?.role === 'RESIDENT' ? (
            <Button onClick={() => setFormOpen(true)}>
              <CalendarPlus className="size-4" /> Nova reserva
            </Button>
          ) : null
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Buscar espaço ou morador…"
          className="sm:col-span-2"
        />
        <Select
          value={spaceId}
          onChange={(event) => {
            setSpaceId(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Todos os espaços</option>
          {(spacesQuery.data?.items ?? []).map((space) => (
            <option key={space.id} value={space.id}>
              {space.name}
            </option>
          ))}
        </Select>
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as ReservationStatus | '');
            setPage(1);
          }}
        >
          <option value="">Todas as situações</option>
          <option value="CONFIRMED">Confirmadas</option>
          <option value="PENDING">Pendentes</option>
          <option value="CANCELLED">Canceladas</option>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="date"
            aria-label="Data inicial"
            value={dateFrom}
            onChange={(event) => {
              setDateFrom(event.target.value);
              setPage(1);
            }}
          />
          <Input
            type="date"
            aria-label="Data final"
            value={dateTo}
            onChange={(event) => {
              setDateTo(event.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhuma reserva encontrada"
        emptyDescription="Ajuste o período ou crie uma nova reserva."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <ReservationFormDialog
        key={formOpen ? 'open' : 'closed'}
        open={formOpen}
        onOpenChange={setFormOpen}
        staffCreate={staffCreate}
      />

      <Dialog open={Boolean(cancelling)} onOpenChange={(value) => !value && setCancelling(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar reserva?</DialogTitle>
            <DialogDescription>
              {cancelling?.space_name} em {formatDate(cancelling?.date)} das {cancelling?.start} às{' '}
              {cancelling?.end}. O horário voltará a ficar disponível.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelling(null)}>
              Manter reserva
            </Button>
            <Button
              variant="danger"
              disabled={statusMutation.isPending}
              onClick={() =>
                cancelling && statusMutation.mutate({ id: cancelling.id, next: 'CANCELLED' })
              }
            >
              Cancelar reserva
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
