import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing, Check, Inbox, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { useAuth } from '@/app/use-auth';
import { Pagination } from '@/components/data/data-table';
import { PageContainer } from '@/components/layout/app-shell';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/feedback';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '@/components/ui/primitives';
import { usePagedQuery, useReference } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { audienceLabels, formatDateTime, formatRelative } from '@/lib/format';
import { isAdmin } from '@/lib/permissions';
import type { NotificationAudience, NotificationItem, UserOut } from '@/types';

const PAGE_SIZE = 10;

const notificationSchema = z.object({
  title: z.string().trim().min(3, 'Informe um título.').max(200),
  body: z.string().trim().min(3, 'Escreva a mensagem.').max(5000),
  audience: z.enum(['ALL', 'RESIDENTS', 'PORTERS', 'ADMINS', 'USER']),
  recipient_id: z.string().optional(),
});

type NotificationValues = z.infer<typeof notificationSchema>;

function BroadcastDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm<NotificationValues>({
    resolver: zodResolver(notificationSchema),
    defaultValues: { title: '', body: '', audience: 'ALL', recipient_id: '' },
  });
  const audience = form.watch('audience');
  const usersQuery = useReference<UserOut>(
    'users-notify',
    '/api/users',
    open && audience === 'USER',
  );

  const mutation = useMutation({
    mutationFn: (values: NotificationValues) =>
      api.post<NotificationItem>('/api/notifications', {
        title: values.title,
        body: values.body,
        audience: values.audience,
        recipient_id: values.audience === 'USER' ? values.recipient_id || null : null,
      }),
    onSuccess: () => {
      toast.success('Notificação enviada.');
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      form.reset({ title: '', body: '', audience: 'ALL', recipient_id: '' });
      onOpenChange(false);
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível enviar.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova notificação</DialogTitle>
          <DialogDescription>
            Notificações aparecem no sino e na central de cada pessoa conforme o público escolhido.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Título" error={form.formState.errors.title?.message}>
            <Input placeholder="Água desligada na terça" {...form.register('title')} />
          </Field>
          <Field label="Mensagem" error={form.formState.errors.body?.message}>
            <Textarea rows={4} placeholder="Detalhes da notificação…" {...form.register('body')} />
          </Field>
          <Field label="Público" error={form.formState.errors.audience?.message}>
            <Select {...form.register('audience')}>
              <option value="ALL">Todos</option>
              <option value="RESIDENTS">Somente moradores</option>
              <option value="PORTERS">Somente portaria</option>
              <option value="ADMINS">Somente administração</option>
              <option value="USER">Uma pessoa específica</option>
            </Select>
          </Field>
          {audience === 'USER' ? (
            <Field
              label="Destinatário"
              hint="Apenas usuários ativos aparecem na lista."
              error={form.formState.errors.recipient_id?.message}
            >
              <Select {...form.register('recipient_id')} disabled={usersQuery.isLoading}>
                <option value="">Selecione…</option>
                {(usersQuery.data?.items ?? []).map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name} · {person.email}
                  </option>
                ))}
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
              <BellRing className="size-4" />
              {mutation.isPending ? 'Enviando…' : 'Enviar notificação'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NotificationsPage() {
  const { user } = useAuth();
  const admin = isAdmin(user?.role);
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);

  const query = usePagedQuery<NotificationItem>('notifications', '/api/notifications', {
    page,
    page_size: PAGE_SIZE,
    unread_only: true,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const markRead = useMutation({
    mutationFn: (id: string) => api.post<NotificationItem>(`/api/notifications/${id}/read`),
    onSuccess: invalidate,
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível marcar como lida.');
    },
  });

  return (
    <PageContainer>
      <PageHeader
        title="Notificações"
        description="Avisos diretos para você. Ao marcar como lida, a notificação sai da sua central."
        actions={
          admin ? (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="size-4" /> Nova notificação
            </Button>
          ) : null
        }
      />

      {query.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, index) => `notification-${index}`).map((rowKey) => (
            <Skeleton key={rowKey} className="h-28 w-full" />
          ))}
        </div>
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-12 text-center">
          <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-paper-deep text-muted">
            <Inbox className="size-5" />
          </div>
          <p className="font-serif text-base font-semibold text-ink">Tudo em dia</p>
          <p className="max-w-sm text-sm text-muted">Você não tem notificações não lidas.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {query.data?.items.map((item) => (
            <Card key={item.id} className="border-moss-300">
              <CardHeader className="flex-row items-start justify-between gap-4 pb-2">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-moss-100 text-moss-800">
                    <Bell className="size-4" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <Badge tone="neutral">{audienceLabels[item.audience] ?? item.audience}</Badge>
                    </div>
                    <p className="text-xs text-muted">
                      {item.created_by_name} · {formatRelative(item.created_at)}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 pl-16">
                <p className="text-sm leading-relaxed whitespace-pre-line text-ink-soft">
                  {item.body}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={markRead.isPending}
                    onClick={() => markRead.mutate(item.id)}
                  >
                    <Check className="size-4" /> Marcar como lida
                  </Button>
                  <span className="ml-auto text-[11px] text-muted">
                    {formatDateTime(item.created_at)}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {query.data ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <BroadcastDialog
        key={formOpen ? 'open' : 'closed'}
        open={formOpen}
        onOpenChange={setFormOpen}
      />
    </PageContainer>
  );
}

// Kept as a type-only export so the audience union stays discoverable.
export type { NotificationAudience };
