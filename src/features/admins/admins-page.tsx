import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { KeyRound, MoreHorizontal, Pencil, Plus, ShieldCheck } from 'lucide-react';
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
import { Badge, Button, Field, Input, Select } from '@/components/ui/primitives';
import { useDebouncedValue, usePagedQuery } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { formatDateTime, initials, roleLabels, statusLabels } from '@/lib/format';
import type { MessageResponse, UserOut, UserStatus } from '@/types';

const PAGE_SIZE = 10;

const passwordField = z
  .string()
  .min(10, 'Use pelo menos 10 caracteres.')
  .regex(/[A-Za-z]/, 'Inclua letras.')
  .regex(/\d/, 'Inclua números.');

const createSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe o nome completo.').max(160),
    email: z.string().trim().min(1, 'Informe o e-mail.').email('Informe um e-mail válido.'),
    password: passwordField,
    confirmation: z.string().min(1, 'Confirme a senha.'),
  })
  .refine((values) => values.password === values.confirmation, {
    path: ['confirmation'],
    message: 'A confirmação não confere.',
  });

const editSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome completo.').max(160),
  email: z.string().trim().min(1, 'Informe o e-mail.').email('Informe um e-mail válido.'),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

type CreateValues = z.infer<typeof createSchema>;
type EditValues = z.infer<typeof editSchema>;

function CreateAdminDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: '', email: '', password: '', confirmation: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: CreateValues) =>
      api.post<UserOut>('/api/admins', {
        name: values.name,
        email: values.email,
        password: values.password,
      }),
    onSuccess: () => {
      toast.success('Administrador criado.');
      void queryClient.invalidateQueries({ queryKey: ['admins'] });
      form.reset();
      onOpenChange(false);
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível criar.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo administrador</DialogTitle>
          <DialogDescription>
            Administradores acessam todos os módulos de gestão, exceto contas de síndico e
            auditoria.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Nome completo" error={form.formState.errors.name?.message}>
            <Input {...form.register('name')} />
          </Field>
          <Field label="E-mail" error={form.formState.errors.email?.message}>
            <Input type="email" autoComplete="off" {...form.register('email')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Senha inicial"
              hint="Mínimo de 10 caracteres, com letras e números."
              error={form.formState.errors.password?.message}
            >
              <Input type="password" autoComplete="new-password" {...form.register('password')} />
            </Field>
            <Field label="Confirmar senha" error={form.formState.errors.confirmation?.message}>
              <Input
                type="password"
                autoComplete="new-password"
                {...form.register('confirmation')}
              />
            </Field>
          </div>
          {form.formState.errors.root?.message ? (
            <p className="text-sm font-medium text-red-700">{form.formState.errors.root.message}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              <ShieldCheck className="size-4" />
              {mutation.isPending ? 'Criando…' : 'Criar administrador'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditAdminDialog({
  open,
  onOpenChange,
  admin,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  admin: UserOut | null;
}) {
  const queryClient = useQueryClient();
  const form = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: admin?.name ?? '',
      email: admin?.email ?? '',
      status: admin?.status ?? 'ACTIVE',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: EditValues) => api.patch<UserOut>(`/api/admins/${admin?.id}`, values),
    onSuccess: () => {
      toast.success('Administrador atualizado.');
      void queryClient.invalidateQueries({ queryKey: ['admins'] });
      onOpenChange(false);
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível atualizar.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar administrador</DialogTitle>
          <DialogDescription>
            Desativar uma conta encerra o acesso imediatamente, sem apagar o histórico.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Nome completo" error={form.formState.errors.name?.message}>
            <Input {...form.register('name')} />
          </Field>
          <Field label="E-mail" error={form.formState.errors.email?.message}>
            <Input type="email" autoComplete="off" {...form.register('email')} />
          </Field>
          <Field label="Situação" error={form.formState.errors.status?.message}>
            <Select {...form.register('status')}>
              <option value="ACTIVE">Ativo</option>
              <option value="INACTIVE">Inativo</option>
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
              {mutation.isPending ? 'Salvando…' : 'Salvar alterações'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const resetSchema = z
  .object({
    new_password: passwordField,
    confirmation: z.string().min(1, 'Confirme a senha.'),
  })
  .refine((values) => values.new_password === values.confirmation, {
    path: ['confirmation'],
    message: 'A confirmação não confere.',
  });

type ResetValues = z.infer<typeof resetSchema>;

function ResetAdminPasswordDialog({
  open,
  onOpenChange,
  admin,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  admin: UserOut | null;
}) {
  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { new_password: '', confirmation: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: ResetValues) =>
      api.post<MessageResponse>(`/api/admins/${admin?.id}/reset-password`, {
        new_password: values.new_password,
      }),
    onSuccess: () => {
      toast.success('Senha redefinida. O administrador deve entrar novamente.');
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
            Nova senha para {admin?.name}. Todas as sessões abertas serão encerradas.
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

export function AdminsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<UserStatus | ''>('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<UserOut | null>(null);
  const [resetFor, setResetFor] = useState<UserOut | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<UserOut>('admins', '/api/admins', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });

  const columns: ColumnDef<UserOut, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Administrador',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-full bg-moss-100 text-xs font-semibold text-moss-800">
            {initials(row.original.name)}
          </div>
          <div>
            <p className="font-medium text-ink">{row.original.name}</p>
            <p className="text-xs text-muted">{row.original.email}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'role',
      header: 'Perfil',
      cell: ({ row }) => (
        <Badge tone={row.original.role === 'SUPER_ADMIN' ? 'green' : 'blue'}>
          {roleLabels[row.original.role] ?? row.original.role}
        </Badge>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Situação',
      cell: ({ row }) => <StatusBadge status={row.original.status} labels={statusLabels} />,
    },
    {
      accessorKey: 'last_login_at',
      header: 'Último acesso',
      cell: ({ row }) => (
        <span className="text-sm text-ink-soft">
          {row.original.last_login_at ? formatDateTime(row.original.last_login_at) : 'Nunca'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) =>
        row.original.role === 'ADMIN' ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Ações do administrador">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Ações</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setEditing(row.original)}>
                <Pencil className="size-4" /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setResetFor(row.original)}>
                <KeyRound className="size-4" /> Redefinir senha
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null,
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Administradores"
        description="Contas com acesso à gestão. O síndico é protegido e não pode ser editado por aqui."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" /> Novo administrador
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
          placeholder="Buscar por nome ou e-mail…"
          className="sm:w-96 sm:shrink-0"
        />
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
      </div>

      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isLoading}
        emptyTitle="Nenhum administrador encontrado"
        emptyDescription="Crie uma conta para dividir a gestão do condomínio com segurança."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <CreateAdminDialog
        key={createOpen ? 'open' : 'closed'}
        open={createOpen}
        onOpenChange={setCreateOpen}
      />
      <EditAdminDialog
        key={`edit-${editing?.id ?? 'none'}`}
        open={Boolean(editing)}
        onOpenChange={(value) => !value && setEditing(null)}
        admin={editing}
      />
      <ResetAdminPasswordDialog
        key={`reset-${resetFor?.id ?? 'none'}`}
        open={Boolean(resetFor)}
        onOpenChange={(value) => !value && setResetFor(null)}
        admin={resetFor}
      />
    </PageContainer>
  );
}
