import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Megaphone, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { useAuth } from '@/app/use-auth';
import { Pagination, SearchInput } from '@/components/data/data-table';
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
import { useDebouncedValue, usePagedQuery } from '@/hooks/use-list';
import { ApiError, api } from '@/lib/api';
import { formatDateTime, formatRelative, noticeLabels } from '@/lib/format';
import { isAdmin } from '@/lib/permissions';
import type { MessageResponse, Notice, NoticeStatus } from '@/types';

const PAGE_SIZE = 8;

const noticeSchema = z.object({
  title: z.string().trim().min(3, 'Informe um título.').max(200),
  body: z.string().trim().min(3, 'Escreva o conteúdo do aviso.').max(20000),
  category: z.string().trim().min(1, 'Informe uma categoria.').max(80),
  status: z.enum(['DRAFT', 'PUBLISHED']),
});

type NoticeValues = z.infer<typeof noticeSchema>;

const CATEGORY_SUGGESTIONS = [
  'Informativo',
  'Manutenção',
  'Assembleia',
  'Segurança',
  'Obras',
  'Eventos',
];

function NoticeDialog({
  open,
  onOpenChange,
  notice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notice: Notice | null;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(notice);
  const form = useForm<NoticeValues>({
    resolver: zodResolver(noticeSchema),
    defaultValues: {
      title: notice?.title ?? '',
      body: notice?.body ?? '',
      category: notice?.category ?? 'Informativo',
      status: notice?.status ?? 'DRAFT',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: NoticeValues) =>
      isEdit
        ? api.patch<Notice>(`/api/notices/${notice?.id}`, values)
        : api.post<Notice>('/api/notices', values),
    onSuccess: () => {
      toast.success(
        isEdit
          ? 'Aviso atualizado.'
          : form.getValues('status') === 'PUBLISHED'
            ? 'Aviso publicado.'
            : 'Rascunho salvo.',
      );
      void queryClient.invalidateQueries({ queryKey: ['notices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onOpenChange(false);
      if (!isEdit) {
        form.reset({ title: '', body: '', category: 'Informativo', status: 'DRAFT' });
      }
    },
    onError: (error) => {
      form.setError('root', {
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar o aviso.',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar aviso' : 'Novo aviso'}</DialogTitle>
          <DialogDescription>
            Rascunhos ficam visíveis apenas para a administração. Publique quando estiver pronto.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <Field label="Título" error={form.formState.errors.title?.message}>
            <Input placeholder="Assembleia geral ordinária" {...form.register('title')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Categoria" error={form.formState.errors.category?.message}>
              <Input list="notice-categories" {...form.register('category')} />
              <datalist id="notice-categories">
                {CATEGORY_SUGGESTIONS.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </Field>
            <Field label="Situação" error={form.formState.errors.status?.message}>
              <Select {...form.register('status')}>
                <option value="DRAFT">Rascunho</option>
                <option value="PUBLISHED">Publicado</option>
              </Select>
            </Field>
          </div>
          <Field label="Conteúdo" error={form.formState.errors.body?.message}>
            <Textarea
              rows={10}
              placeholder="Escreva o comunicado com clareza…"
              {...form.register('body')}
            />
          </Field>
          {form.formState.errors.root?.message ? (
            <p className="text-sm font-medium text-red-700">{form.formState.errors.root.message}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              <Megaphone className="size-4" />
              {mutation.isPending ? 'Salvando…' : isEdit ? 'Salvar aviso' : 'Salvar aviso'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NoticesPage() {
  const { user } = useAuth();
  const admin = isAdmin(user?.role);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<NoticeStatus | ''>('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Notice | null>(null);
  const [deleting, setDeleting] = useState<Notice | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const query = usePagedQuery<Notice>('notices', '/api/notices', {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: admin ? status || undefined : undefined,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete<MessageResponse>(`/api/notices/${id}`),
    onSuccess: () => {
      toast.success('Aviso removido.');
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ['notices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível remover o aviso.');
    },
  });

  return (
    <PageContainer>
      <PageHeader
        title="Avisos"
        description={
          admin
            ? 'Comunicados do condomínio: rascunhos e publicações.'
            : 'Comunicados publicados pela administração.'
        }
        actions={
          admin ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" /> Novo aviso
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
          placeholder="Buscar aviso…"
          className="sm:w-96 sm:shrink-0"
        />
        {admin ? (
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as NoticeStatus | '');
              setPage(1);
            }}
            className="sm:w-44"
          >
            <option value="">Todas as situações</option>
            <option value="DRAFT">Rascunhos</option>
            <option value="PUBLISHED">Publicados</option>
          </Select>
        ) : null}
      </div>

      {query.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, index) => `notice-${index}`).map((rowKey) => (
            <Skeleton key={rowKey} className="h-40 w-full" />
          ))}
        </div>
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-12 text-center">
          <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-paper-deep text-muted">
            <Megaphone className="size-5" />
          </div>
          <p className="font-serif text-base font-semibold text-ink">Nenhum aviso por aqui</p>
          <p className="max-w-sm text-sm text-muted">
            {admin
              ? 'Publique o primeiro comunicado para os moradores.'
              : 'Os comunicados da administração aparecerão aqui.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {query.data?.items.map((notice) => (
            <Card key={notice.id}>
              <CardHeader className="flex-row items-start justify-between gap-4 pb-2">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="neutral">{notice.category}</Badge>
                    {admin ? <StatusBadge status={notice.status} labels={noticeLabels} /> : null}
                  </div>
                  <CardTitle className="text-xl">{notice.title}</CardTitle>
                  <p className="text-xs text-muted">
                    {notice.author_name} ·{' '}
                    {notice.published_at
                      ? `publicado ${formatRelative(notice.published_at)}`
                      : `criado ${formatRelative(notice.created_at)}`}
                  </p>
                </div>
                {admin ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label="Ações do aviso">
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Ações</DropdownMenuLabel>
                      <DropdownMenuItem
                        onSelect={() => {
                          setEditing(notice);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil className="size-4" /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem destructive onSelect={() => setDeleting(notice)}>
                        <Trash2 className="size-4" /> Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed whitespace-pre-line text-ink-soft">
                  {notice.body}
                </p>
                <p className="mt-4 text-[11px] text-muted">
                  {formatDateTime(notice.published_at ?? notice.created_at)}
                </p>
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

      <NoticeDialog
        key={editing?.id ?? 'new'}
        open={formOpen}
        onOpenChange={(value) => {
          setFormOpen(value);
          if (!value) {
            setEditing(null);
          }
        }}
        notice={editing}
      />

      <Dialog open={Boolean(deleting)} onOpenChange={(value) => !value && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir aviso?</DialogTitle>
            <DialogDescription>
              “{deleting?.title}” será removido definitivamente. Considere salvar como rascunho se
              quiser manter o histórico.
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
              Excluir aviso
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
