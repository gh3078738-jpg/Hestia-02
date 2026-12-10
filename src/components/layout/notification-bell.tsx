import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Inbox } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/primitives';
import { api, withQuery } from '@/lib/api';
import { formatRelative } from '@/lib/format';
import type { NotificationItem, Page } from '@/types';

/**
 * Bell shown in the top bar. Counts and listings are per-user because the
 * backend stores read/dismissed state in `notification_reads`.
 */
export function NotificationBell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const countQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => api.get<{ count: number }>('/api/notifications/unread-count'),
    refetchInterval: 60_000,
  });

  const recentQuery = useQuery({
    queryKey: ['notifications', 'recent'],
    queryFn: () =>
      api.get<Page<NotificationItem>>(
        withQuery('/api/notifications', { unread_only: true, page_size: 5 }),
      ),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.post<NotificationItem>(`/api/notifications/${id}/read`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const unread = countQuery.data?.count ?? 0;
  const items = recentQuery.data?.items ?? [];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="relative flex size-11 items-center justify-center lg:size-10 rounded-full border border-line bg-paper-soft text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink"
          aria-label={`Notificações${unread > 0 ? `, ${unread} não lidas` : ''}`}
        >
          <Bell className="size-4" />
          {unread > 0 ? (
            <span className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-moss-700 px-1 text-[10px] font-bold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between px-3 py-2">
          <DropdownMenuLabel className="p-0">Notificações</DropdownMenuLabel>
          {unread > 0 ? (
            <Badge tone="green">
              {unread} nova{unread === 1 ? '' : 's'}
            </Badge>
          ) : null}
        </div>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-3 py-6 text-center text-sm text-muted">
            <Inbox className="size-5" />
            <p>Tudo em dia por aqui.</p>
          </div>
        ) : (
          items.map((item) => (
            <DropdownMenuItem
              key={item.id}
              className="flex-col items-start gap-0.5 py-2.5"
              onSelect={() => {
                markRead.mutate(item.id);
                navigate('/notificacoes');
              }}
            >
              <span className="line-clamp-1 text-sm font-medium text-ink">{item.title}</span>
              <span className="line-clamp-2 text-xs text-muted">{item.body}</span>
              <span className="text-[11px] text-muted">{formatRelative(item.created_at)}</span>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="justify-between text-moss-800"
          onSelect={() => navigate('/notificacoes')}
        >
          <span className="flex items-center gap-2">
            <CheckCheck className="size-4" /> Ver central de notificações
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
