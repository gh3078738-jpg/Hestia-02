import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { KeyRound, MoreHorizontal, Pencil, Plus } from 'lucide-react';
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
import { useDebouncedValue, usePagedQuery } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { statusLabels } from '@/lib/format';
import { isAdmin } from '@/lib/permissions';
import type { Employee, UserStatus } from '@/types';

const PAGE_SIZE = 10;

const employeeSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe o nome completo.').max(160),
    position: z.string().trim().max(120).optional(),
    phone: z.string().trim().max(40).optional(),
    email: z.string().trim().optional(),
    password: z.string().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  .superRefine((values, context) => {
    if (values.email && !values.email.includes('@')) {
      context.addIssue({ code: 'custom', path: ['email'], message: 'Informe um e-mail válido.' });
    }
    if (values.email && !values.password) {
      context.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Defina uma senha para habilitar o acesso.',
      });
    }
    if (values.password && !values.email) {
      context.addIssue({
        code: 'custom',
        path: ['email'],
        message: 'Informe o e-mail de acesso.',
      });
    }
    if (values.password && values.password.length < 10) {
      context.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Use pelo menos 10 caracteres.',
      });
    }
    if (values.password && (!/[A-Za-z]/.test(values.password) || !/\d/.test(values.password))) {
      context.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Inclua letras e números.',
      });
    }
  });

type EmployeeValues = z.infer<typeof employeeSchema>;

function EmployeeFormDialog({
  open,
  onOpenChange,
  employee,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee | null;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(employee);
  const form = useForm<EmployeeValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      name: employee?.name ?? '',
      position: employee?.position ?? '',
      phone: employee?.phone ?? '',
      email: '',
      password: '',
      status: employee?.status ?? 'ACTIVE',
    },
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['employees'] });
  };

  const createMutation = useMutation({
    mutationFn: (values: EmployeeValues) =>
      api.post<Employee>('/api/employees', {
        name: values.name,
        position: values.position || null,
        phone: values.phone || null,
        email: values.email || null,
        password: values.password || null,
      }),
    onSuccess: () => {
      toast.success('Funcionário cadastrado.');
      invalidate();
      form.reset();
      onOpenChange(false);
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível cadastrar.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (values: EmployeeValues) =>
      api.patch<Employee>(`/api/employees/${employee?.id}`, {
        name: values.name,
        position: values.position || null,
        phone: values.phone || null,
        status: values.status,
      }),
    onSuccess: () => {
      toast.success('Cadastro atualizado.');
      invalidate();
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
          <DialogTitle>{isEdit ? 'Editar funcionário' : 'Novo funcionário'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Atualize cargo, contato e situação.'
              : 'Cadastre a equipe do condomínio. O acesso é opcional e usa o perfil de portaria.'}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={form.handleSubmit((values) =>
            isEdit ? updateMutation.mutate(values) : createMutation.mutate(values),
          )}
          noValidate
        >
          <Field
            label="Nome completo"
            className="sm:col-span-2"
            error={form.formState.errors.name?.message}
          >
            <Input {...form.register('name')} />
          </Field>
          <Field label="Cargo" error={form.formState.errors.position?.message}>
            <Input placeholder="Porteiro, zelador…" {...form.register('position')} />
          </Field>
          <Field label="Telefone" error={form.formState.errors.phone?.message}>
            <Input {...form.register('phone')} />
          </Field>

          {!isEdit ? (
            <>
              <Field
                label="E-mail de acesso"
                hint="Opcional. Habilita o login na portaria."
                error={form.formState.errors.email?.message}
              >
                <Input type="email" autoComplete="off" {...form.register('email')} />
              </Field>
              <Field label="Senha de acesso" error={form.formState.errors.password?.message}>
                <Input type="password" autoComplete="new-password" {...form.register('password')} />
              </Field>
            </>
          ) : (
            <Field
              label="Situação"
              className="sm:col-span-2"
              error={form.formState.errors.status?.message}
            >
              <Select {...form.register('status')}>
                <option value="ACTIVE">Ativo</option>
                <option value="INACTIVE">Inativo</option>
              </Select>
            </Field>
          )}

          {form.formState.errors.root?.message ? (
            <p className="text-sm font-medium text-red-700 sm:col-span-2">
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <DialogFooter className="sm:col-span-2">
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              {isEdit ? 'Salvar alterações' : 'Cadastrar funcionário'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResetEmployeePasswordDialog({
  open,
  onOpenChange,
  employee,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee | null;
}) {
  const form = useForm<{ new_password: string; confirmation: string }>({
    resolver: zodResolver(
      z
        .object({
          new_password: z.string().min(10, 'Use pelo menos 10 caracteres.'),
          confirmation: z.string().min(1, 'Confirme a senha.'),
        })
        .refine((values) => values.new_password === values.confirmation, {
          path: ['confirmation'],
          message: 'A confirmação não confere.',
        }),
    ),
    defaultValues: { new_password: '', confirmation: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: { new_password: string; confirmation: string }) =>
      api.post(`/api/employees/${employee?.id}/reset-password`, {
        new_password: values.new_password,
      }),
    onSuccess: () => {
      toast.success('Senha redefinida.');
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
            Nova senha de acesso para {employee?.name}. Sessões abertas serão encerradas.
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
              <KeyRound className="size-4" /> {mutation.isPending ? 'Redefinindo…' : 'Redefinir'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EmployeesPage() {
  const { user } = useAuth();
  const canManage = isAdmin(user?.role);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<UserStatus | ''>('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [resetFor, setResetFor] = useState<Employee | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<Employee>('employees', '/api/employees', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });

  const columns: ColumnDef<Employee, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Funcionário',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-ink">{row.original.name}</p>
          <p className="text-xs text-muted">{row.original.email ?? 'Sem acesso ao sistema'}</p>
        </div>
      ),
    },
    {
      accessorKey: 'position',
      header: 'Cargo',
      cell: ({ row }) => row.original.position ?? '—',
    },
    {
      accessorKey: 'phone',
      header: 'Telefone',
      cell: ({ row }) => row.original.phone ?? '—',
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
            cell: ({ row }: { row: { original: Employee } }) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Ações do funcionário">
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
                  {row.original.user_id ? (
                    <DropdownMenuItem onSelect={() => setResetFor(row.original)}>
                      <KeyRound className="size-4" /> Redefinir senha
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ),
          } as ColumnDef<Employee, unknown>,
        ]
      : []),
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Funcionários"
        description="Equipe do condomínio, cargos e acessos à portaria."
        actions={
          canManage ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" /> Novo funcionário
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
          placeholder="Buscar por nome, cargo ou e-mail…"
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
        emptyTitle="Nenhum funcionário encontrado"
        emptyDescription="Cadastre a equipe para manter a operação organizada."
      />

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <EmployeeFormDialog
        key={editing?.id ?? 'new'}
        open={formOpen}
        onOpenChange={(value) => {
          setFormOpen(value);
          if (!value) {
            setEditing(null);
          }
        }}
        employee={editing}
      />
      <ResetEmployeePasswordDialog
        key={`reset-${resetFor?.id ?? 'none'}`}
        open={Boolean(resetFor)}
        onOpenChange={(value) => !value && setResetFor(null)}
        employee={resetFor}
      />
    </PageContainer>
  );
}
