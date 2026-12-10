import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { useAuth, useSessionCache } from '@/app/use-auth';
import { PageContainer } from '@/components/layout/app-shell';
import { InlineAlert, PageHeader } from '@/components/ui/feedback';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
} from '@/components/ui/primitives';
import { ApiError, api, setCsrfToken } from '@/lib/api';
import { initials, roleLabels } from '@/lib/format';
import type { LoginResponse } from '@/types';

const passwordSchema = z
  .object({
    current_password: z.string().min(1, 'Informe a senha atual.'),
    new_password: z
      .string()
      .min(10, 'Use pelo menos 10 caracteres.')
      .regex(/[A-Za-z]/, 'Inclua letras.')
      .regex(/\d/, 'Inclua números.'),
    confirmation: z.string().min(1, 'Confirme a nova senha.'),
  })
  .refine((values) => values.new_password === values.confirmation, {
    path: ['confirmation'],
    message: 'A confirmação não confere.',
  })
  .refine((values) => values.new_password !== values.current_password, {
    path: ['new_password'],
    message: 'A nova senha deve ser diferente da atual.',
  });

type PasswordValues = z.infer<typeof passwordSchema>;

export function AccountPage() {
  const { user } = useAuth();
  const sessionCache = useSessionCache();

  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current_password: '', new_password: '', confirmation: '' },
  });

  const changePassword = useMutation({
    mutationFn: (values: PasswordValues) =>
      api.post<LoginResponse>('/api/auth/change-password', {
        current_password: values.current_password,
        new_password: values.new_password,
      }),
    onSuccess: (data) => {
      setCsrfToken(data.csrf_token);
      sessionCache.update(data.user);
      form.reset();
      toast.success('Senha atualizada. As outras sessões foram encerradas.');
    },
    onError: (error) => {
      const message =
        error instanceof ApiError ? error.message : 'Não foi possível alterar a senha.';
      form.setError('root', { message });
    },
  });

  if (!user) {
    return null;
  }

  return (
    <PageContainer>
      <PageHeader
        title="Minha conta"
        description="Seus dados de acesso e as unidades vinculadas ao seu perfil."
      />

      {user.must_change_password ? (
        <InlineAlert tone="warning" title="Troca de senha recomendada">
          Sua senha foi definida pela administração. Escolha uma nova senha pessoal abaixo.
        </InlineAlert>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Perfil</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="flex size-14 items-center justify-center rounded-full bg-moss-100 font-serif text-xl font-semibold text-moss-800">
                {initials(user.name)}
              </div>
              <div className="space-y-1">
                <p className="font-serif text-xl font-semibold text-ink">{user.name}</p>
                <p className="text-sm text-muted">{user.email}</p>
                <div className="flex gap-2">
                  <Badge tone="green">{roleLabels[user.role] ?? user.role}</Badge>
                  <Badge tone={user.status === 'ACTIVE' ? 'green' : 'neutral'}>
                    {user.status === 'ACTIVE' ? 'Ativo' : 'Inativo'}
                  </Badge>
                </div>
              </div>
            </div>

            {user.role === 'RESIDENT' ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-[0.16em] text-muted uppercase">
                  Minhas unidades
                </p>
                {user.units.length === 0 ? (
                  <p className="text-sm text-muted">Nenhuma unidade vinculada.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {user.units.map((unit) => (
                      <div
                        key={unit.id}
                        className="rounded-lg border border-line bg-paper-deep/40 px-4 py-3"
                      >
                        <p className="font-medium text-ink">{unit.number}</p>
                        <p className="text-xs text-muted">{unit.block_name}</p>
                        <p className="mt-1 text-xs text-muted">
                          {unit.is_primary ? 'Residência principal' : 'Unidade vinculada'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alterar senha</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={form.handleSubmit((values) => changePassword.mutate(values))}
              noValidate
            >
              <Field
                label="Senha atual"
                htmlFor="current_password"
                error={form.formState.errors.current_password?.message}
              >
                <Input
                  id="current_password"
                  type="password"
                  autoComplete="current-password"
                  {...form.register('current_password')}
                />
              </Field>
              <Field
                label="Nova senha"
                htmlFor="new_password"
                hint="Mínimo de 10 caracteres, com letras e números."
                error={form.formState.errors.new_password?.message}
              >
                <Input
                  id="new_password"
                  type="password"
                  autoComplete="new-password"
                  {...form.register('new_password')}
                />
              </Field>
              <Field
                label="Confirmar nova senha"
                htmlFor="confirmation"
                error={form.formState.errors.confirmation?.message}
              >
                <Input
                  id="confirmation"
                  type="password"
                  autoComplete="new-password"
                  {...form.register('confirmation')}
                />
              </Field>

              {form.formState.errors.root?.message ? (
                <p className="text-sm font-medium text-red-700">
                  {form.formState.errors.root.message}
                </p>
              ) : null}

              <Button type="submit" className="w-full" disabled={changePassword.isPending}>
                <KeyRound className="size-4" />
                {changePassword.isPending ? 'Salvando…' : 'Atualizar senha'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
