import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import {
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plus,
  Star,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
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
import { Button, Field, Input, Select } from '@/components/ui/primitives';
import { useBlocks, useDebouncedValue, usePagedQuery, useUnitsByBlock } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { formatCpf, relationLabels, statusLabels } from '@/lib/format';
import type { MessageResponse, Resident, UserStatus } from '@/types';

const PAGE_SIZE = 10;

function useResidentInvalidation() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['residents'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['units'] });
  };
}

// ---------------------------------------------------------------------------
// Create / edit dialog
// ---------------------------------------------------------------------------

const baseFields = {
  name: z.string().trim().min(2, 'Informe o nome completo.').max(160),
  email: z.string().trim().min(1, 'Informe o e-mail.').email('Informe um e-mail válido.'),
  cpf: z.string().trim().min(11, 'Informe o CPF.'),
  phone: z.string().trim().max(40).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
};

const createSchema = z.object({
  ...baseFields,
  block_id: z.string().min(1, 'Escolha o bloco.'),
  unit_id: z.string().min(1, 'Escolha a unidade.'),
  password: z
    .string()
    .min(10, 'Use pelo menos 10 caracteres.')
    .regex(/[A-Za-z]/, 'Inclua letras.')
    .regex(/\d/, 'Inclua números.'),
  password_confirmation: z.string().min(1, 'Confirme a senha.'),
});
const editSchema = z.object(baseFields);

type CreateValues = z.infer<typeof createSchema>;
type EditValues = z.infer<typeof editSchema>;

interface ResidentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resident: Resident | null;
}

function ResidentFormDialog({ open, onOpenChange, resident }: ResidentFormDialogProps) {
  const invalidate = useResidentInvalidation();
  const isEdit = Boolean(resident);
  const blocksQuery = useBlocks(open && !isEdit);

  const createForm = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      name: '',
      email: '',
      cpf: '',
      phone: '',
      block_id: '',
      unit_id: '',
      password: '',
      password_confirmation: '',
    },
  });
  const createBlockId = createForm.watch('block_id') ?? '';
  const createUnitsQuery = useUnitsByBlock(createBlockId, open && !isEdit);
  const editForm = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: resident?.name ?? '',
      email: resident?.email ?? '',
      cpf: resident?.cpf ?? '',
      phone: resident?.phone ?? '',
      status: resident?.status ?? 'ACTIVE',
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateValues) =>
      api.post<Resident>('/api/residents', {
        name: values.name,
        email: values.email,
        cpf: values.cpf,
        phone: values.phone || null,
        password: values.password,
        password_confirmation: values.password_confirmation,
        units: [{ unit_id: values.unit_id, relation: 'OWNER' }],
      }),
    onSuccess: () => {
      toast.success('Morador cadastrado.');
      invalidate();
      onOpenChange(false);
      createForm.reset();
    },
    onError: (error) => {
      const message = error instanceof ApiError ? error.message : 'Não foi possível cadastrar.';
      createForm.setError('root', { message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (values: EditValues) =>
      api.patch<Resident>(`/api/residents/${resident?.id}`, {
        name: values.name,
        email: values.email,
        cpf: values.cpf,
        phone: values.phone || null,
        status: values.status,
      }),
    onSuccess: () => {
      toast.success('Cadastro atualizado.');
      invalidate();
      onOpenChange(false);
    },
    onError: (error) => {
      const message = error instanceof ApiError ? error.message : 'Não foi possível atualizar.';
      editForm.setError('root', { message });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar morador' : 'Novo morador'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Atualize os dados de contato e a situação do cadastro.'
              : 'Crie o acesso do morador e vincule a primeira unidade.'}
          </DialogDescription>
        </DialogHeader>

        {isEdit ? (
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={editForm.handleSubmit((values) => updateMutation.mutate(values))}
            noValidate
          >
            <Field
              label="Nome completo"
              className="sm:col-span-2"
              error={editForm.formState.errors.name?.message}
            >
              <Input {...editForm.register('name')} />
            </Field>
            <Field label="E-mail" error={editForm.formState.errors.email?.message}>
              <Input type="email" autoComplete="off" {...editForm.register('email')} />
            </Field>
            <Field
              label="CPF"
              hint="Digite apenas os números ou no formato 000.000.000-00."
              error={editForm.formState.errors.cpf?.message}
            >
              <Input inputMode="numeric" {...editForm.register('cpf')} />
            </Field>
            <Field label="Telefone" error={editForm.formState.errors.phone?.message}>
              <Input {...editForm.register('phone')} />
            </Field>
            <Field label="Situação" error={editForm.formState.errors.status?.message}>
              <Select {...editForm.register('status')}>
                <option value="ACTIVE">Ativo</option>
                <option value="INACTIVE">Inativo</option>
              </Select>
            </Field>
            {editForm.formState.errors.root?.message ? (
              <p className="text-sm font-medium text-red-700 sm:col-span-2">
                {editForm.formState.errors.root.message}
              </p>
            ) : null}
            <DialogFooter className="sm:col-span-2">
              <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Salvando…' : 'Salvar alterações'}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={createForm.handleSubmit((values) => createMutation.mutate(values))}
            noValidate
          >
            <Field
              label="Nome completo"
              className="sm:col-span-2"
              error={createForm.formState.errors.name?.message}
            >
              <Input {...createForm.register('name')} />
            </Field>
            <Field label="E-mail de acesso" error={createForm.formState.errors.email?.message}>
              <Input type="email" autoComplete="off" {...createForm.register('email')} />
            </Field>
            <Field label="CPF" error={createForm.formState.errors.cpf?.message}>
              <Input inputMode="numeric" {...createForm.register('cpf')} />
            </Field>
            <Field label="Bloco" error={createForm.formState.errors.block_id?.message}>
              <Select
                {...createForm.register('block_id')}
                onChange={(event) => {
                  createForm.setValue('block_id', event.target.value);
                  createForm.setValue('unit_id', '');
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
            <Field label="Unidade" error={createForm.formState.errors.unit_id?.message}>
              <Select
                {...createForm.register('unit_id')}
                disabled={!createBlockId || createUnitsQuery.isLoading}
              >
                <option value="">Selecione…</option>
                {(createUnitsQuery.data?.items ?? []).map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.number}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Telefone" error={createForm.formState.errors.phone?.message}>
              <Input {...createForm.register('phone')} />
            </Field>
            <Field label="Senha inicial" error={createForm.formState.errors.password?.message}>
              <Input
                type="password"
                autoComplete="new-password"
                {...createForm.register('password')}
              />
            </Field>
            <Field
              label="Confirmar senha"
              className="sm:col-span-2"
              error={createForm.formState.errors.password_confirmation?.message}
            >
              <Input
                type="password"
                autoComplete="new-password"
                {...createForm.register('password_confirmation')}
              />
            </Field>
            {createForm.formState.errors.root?.message ? (
              <p className="text-sm font-medium text-red-700 sm:col-span-2">
                {createForm.formState.errors.root.message}
              </p>
            ) : null}
            <DialogFooter className="sm:col-span-2">
              <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                <UserPlus className="size-4" />
                {createMutation.isPending ? 'Cadastrando…' : 'Cadastrar morador'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Unit links
// ---------------------------------------------------------------------------

const linkSchema = z.object({
  block_id: z.string().min(1, 'Selecione o bloco.'),
  unit_id: z.string().min(1, 'Selecione a unidade.'),
  relation: z.enum(['OWNER', 'TENANT', 'DEPENDENT']),
});

type LinkValues = z.infer<typeof linkSchema>;

function ResidentUnitsDialog({
  open,
  onOpenChange,
  resident,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resident: Resident | null;
}) {
  const invalidate = useResidentInvalidation();
  const blocksQuery = useBlocks(open);
  const [confirmUnlink, setConfirmUnlink] = useState<{ id: string; number: string } | null>(null);
  const form = useForm<LinkValues>({
    resolver: zodResolver(linkSchema),
    defaultValues: { block_id: '', unit_id: '', relation: 'OWNER' },
  });
  const blockId = form.watch('block_id') ?? '';
  const unitsQuery = useUnitsByBlock(blockId, open);

  const availableUnits = (unitsQuery.data?.items ?? []).filter(
    (unit) => !resident?.units.some((linked) => linked.id === unit.id),
  );

  const linkMutation = useMutation({
    mutationFn: (values: LinkValues) =>
      api.post(`/api/residents/${resident?.id}/units`, {
        unit_id: values.unit_id,
        relation: values.relation,
      }),
    onSuccess: () => {
      toast.success('Unidade vinculada.');
      form.reset({ block_id: '', unit_id: '', relation: 'OWNER' });
      invalidate();
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível vincular.',
      });
    },
  });

  const primaryMutation = useMutation({
    mutationFn: (unitId: string) =>
      api.post<MessageResponse>(`/api/residents/${resident?.id}/units/${unitId}/primary`),
    onSuccess: () => {
      toast.success('Unidade principal atualizada.');
      invalidate();
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível atualizar.');
    },
  });

  const unlinkMutation = useMutation({
    mutationFn: (unitId: string) =>
      api.delete<MessageResponse>(`/api/residents/${resident?.id}/units/${unitId}`),
    onSuccess: () => {
      toast.success('Vínculo encerrado.');
      setConfirmUnlink(null);
      invalidate();
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível desvincular.');
    },
  });

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unidades de {resident?.name}</DialogTitle>
            <DialogDescription>
              Um morador pode estar vinculado a mais de uma unidade. Apenas uma pode ser a
              principal.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            {resident?.units.length === 0 ? (
              <p className="rounded-lg bg-paper-deep/50 px-3 py-4 text-sm text-muted">
                Nenhuma unidade vinculada ainda.
              </p>
            ) : (
              resident?.units.map((unit) => (
                <div
                  key={unit.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {unit.block_name} · {unit.number}
                    </p>
                    <p className="text-xs text-muted">
                      {relationLabels[unit.relation] ?? unit.relation}
                      {unit.is_primary ? ' · principal' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {unit.is_primary ? null : (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={primaryMutation.isPending}
                        onClick={() => primaryMutation.mutate(unit.id)}
                      >
                        <Star className="size-4" /> Tornar principal
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-700 hover:bg-red-50"
                      onClick={() => setConfirmUnlink({ id: unit.id, number: unit.number })}
                    >
                      <Trash2 className="size-4" /> Desvincular
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            className="mt-4 grid gap-3 rounded-lg border border-dashed border-line-strong p-3 sm:grid-cols-2"
            onSubmit={form.handleSubmit((values) => linkMutation.mutate(values))}
            noValidate
          >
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
                {availableUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.number}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Vínculo"
              className="sm:col-span-2"
              error={form.formState.errors.relation?.message}
            >
              <Select {...form.register('relation')}>
                <option value="OWNER">Proprietário</option>
                <option value="TENANT">Inquilino</option>
                <option value="DEPENDENT">Dependente</option>
              </Select>
            </Field>
            {form.formState.errors.root?.message ? (
              <p className="text-sm font-medium text-red-700 sm:col-span-2">
                {form.formState.errors.root.message}
              </p>
            ) : null}
            <DialogFooter className="sm:col-span-2">
              <Button
                type="submit"
                size="sm"
                disabled={linkMutation.isPending || availableUnits.length === 0}
              >
                <Plus className="size-4" />
                {linkMutation.isPending ? 'Vinculando…' : 'Vincular unidade'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(confirmUnlink)}
        onOpenChange={(value) => !value && setConfirmUnlink(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Encerrar vínculo?</DialogTitle>
            <DialogDescription>
              O morador perderá o acesso a {confirmUnlink?.number}. O histórico é preservado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmUnlink(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={unlinkMutation.isPending}
              onClick={() => confirmUnlink && unlinkMutation.mutate(confirmUnlink.id)}
            >
              Desvincular
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------

const resetSchema = z
  .object({
    new_password: z
      .string()
      .min(10, 'Use pelo menos 10 caracteres.')
      .regex(/[A-Za-z]/, 'Inclua letras.')
      .regex(/\d/, 'Inclua números.'),
    confirmation: z.string().min(1, 'Confirme a senha.'),
  })
  .refine((values) => values.new_password === values.confirmation, {
    path: ['confirmation'],
    message: 'A confirmação não confere.',
  });

type ResetValues = z.infer<typeof resetSchema>;

function ResetPasswordDialog({
  open,
  onOpenChange,
  resident,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resident: Resident | null;
}) {
  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { new_password: '', confirmation: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: ResetValues) =>
      api.post(`/api/residents/${resident?.id}/reset-password`, {
        new_password: values.new_password,
      }),
    onSuccess: () => {
      toast.success('Senha redefinida. O morador precisará entrar novamente.');
      form.reset();
      onOpenChange(false);
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível redefinir.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Redefinir senha</DialogTitle>
          <DialogDescription>
            Defina uma nova senha para {resident?.name}. As sessões abertas serão encerradas.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Nova senha" error={form.formState.errors.new_password?.message}>
            <Input type="password" autoComplete="new-password" {...form.register('new_password')} />
          </Field>
          <Field label="Confirmar senha" error={form.formState.errors.confirmation?.message}>
            <Input type="password" autoComplete="new-password" {...form.register('confirmation')} />
          </Field>
          {form.formState.errors.root?.message ? (
            <p className="text-sm font-medium text-red-700">{form.formState.errors.root.message}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              <KeyRound className="size-4" />
              {mutation.isPending ? 'Redefinindo…' : 'Redefinir senha'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function ResidentsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<UserStatus | ''>('');
  const [blockId, setBlockId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Resident | null>(null);
  const [unitsFor, setUnitsFor] = useState<Resident | null>(null);
  const [resetFor, setResetFor] = useState<Resident | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const blocksQuery = useBlocks(true);
  const unitsQuery = useUnitsByBlock(blockId, Boolean(blockId));

  const query = usePagedQuery<Resident>('residents', '/api/residents', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
    block_id: blockId || undefined,
    unit_id: unitId || undefined,
  });

  const hasFilters = Boolean(search || status || blockId || unitId);
  const clearFilters = () => {
    setSearch('');
    setStatus('');
    setBlockId('');
    setUnitId('');
    setPage(1);
  };

  // Keep the open units dialog in sync after linking/unlinking.
  const currentUnitsFor =
    (unitsFor && query.data?.items.find((item) => item.id === unitsFor.id)) || unitsFor;

  const columns: ColumnDef<Resident, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Morador',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-ink">{row.original.name}</p>
          <p className="text-xs text-muted">{row.original.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'cpf',
      header: 'CPF',
      cell: ({ row }) => <span className="text-sm">{formatCpf(row.original.cpf)}</span>,
    },
    {
      id: 'unit',
      header: 'Bloco / Unidade',
      cell: ({ row }) => {
        const primary = row.original.units.find((unit) => unit.is_primary) ?? row.original.units[0];
        if (!primary) {
          return <span className="text-xs text-muted">Sem unidade</span>;
        }
        const extra = row.original.units.length - 1;
        return (
          <div>
            <p className="text-sm font-medium text-ink">{primary.block_name}</p>
            <p className="text-xs text-muted">
              Unidade {primary.number}
              {extra > 0 ? ` · +${extra}` : ''} ·{' '}
              {relationLabels[primary.relation] ?? primary.relation}
            </p>
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Situação',
      cell: ({ row }) => <StatusBadge status={row.original.status} labels={statusLabels} />,
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Ações do morador">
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
              <Pencil className="size-4" /> Editar cadastro
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setUnitsFor(row.original)}>
              <Users className="size-4" /> Gerenciar unidades
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setResetFor(row.original)}>
              <KeyRound className="size-4" /> Redefinir senha
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Moradores"
        description="Cadastros, unidades vinculadas e acesso ao aplicativo."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" /> Novo morador
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Buscar por nome, e-mail ou CPF…"
          className="sm:w-80 sm:shrink-0"
        />
        <Select
          value={blockId}
          onChange={(event) => {
            setBlockId(event.target.value);
            setUnitId('');
            setPage(1);
          }}
          className="sm:w-44"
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
          disabled={!blockId}
          className="sm:w-40"
        >
          <option value="">Todas as unidades</option>
          {(unitsQuery.data?.items ?? []).map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.number}
            </option>
          ))}
        </Select>
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as UserStatus | '');
            setPage(1);
          }}
          className="sm:w-44"
        >
          <option value="">Todas as situações</option>
          <option value="ACTIVE">Ativos</option>
          <option value="INACTIVE">Inativos</option>
        </Select>
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Limpar filtros
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhum morador encontrado"
        emptyDescription="Ajuste a busca ou cadastre o primeiro morador do condomínio."
        emptyAction={
          notEmpty(query.data?.total) ? undefined : (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <UserPlus className="size-4" /> Cadastrar morador
            </Button>
          )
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

      <ResidentFormDialog
        key={editing?.id ?? 'new'}
        open={formOpen}
        onOpenChange={(value) => {
          setFormOpen(value);
          if (!value) {
            setEditing(null);
          }
        }}
        resident={editing}
      />
      <ResidentUnitsDialog
        key={`units-${unitsFor?.id ?? 'none'}`}
        open={Boolean(unitsFor)}
        onOpenChange={(value) => !value && setUnitsFor(null)}
        resident={currentUnitsFor}
      />
      <ResetPasswordDialog
        key={`reset-${resetFor?.id ?? 'none'}`}
        open={Boolean(resetFor)}
        onOpenChange={(value) => !value && setResetFor(null)}
        resident={resetFor}
      />
    </PageContainer>
  );
}

function notEmpty(total: number | undefined): boolean {
  return Boolean(total && total > 0);
}
