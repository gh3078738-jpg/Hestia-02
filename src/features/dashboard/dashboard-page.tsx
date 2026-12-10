import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  DoorOpen,
  Megaphone,
  Package,
  Trees,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { PageContainer } from '@/components/layout/app-shell';
import { PageHeader, SectionLabel } from '@/components/ui/feedback';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@/components/ui/primitives';
import { api } from '@/lib/api';
import {
  formatDate,
  formatDayMonth,
  formatRelative,
  maintenanceLabels,
  packageLabels,
  reservationLabels,
  truncate,
  weekdayShort,
} from '@/lib/format';
import type { Dashboard } from '@/types';

import { useAuth } from '@/app/use-auth';

interface MetricMeta {
  label: string;
  icon: LucideIcon;
  hint: string;
}

const metrics: Record<string, MetricMeta> = {
  blocks: { label: 'Blocos', icon: Building2, hint: 'estruturas cadastradas' },
  units: { label: 'Unidades', icon: DoorOpen, hint: 'unidades no condomínio' },
  residents: { label: 'Moradores', icon: Users, hint: 'perfis ativos' },
  spaces: { label: 'Espaços', icon: Trees, hint: 'áreas compartilhadas' },
  visitors_in_progress: {
    label: 'Visitantes agora',
    icon: UserCheck,
    hint: 'dentro do condomínio',
  },
  packages_waiting: { label: 'Encomendas', icon: Package, hint: 'aguardando retirada' },
  maintenance_open: { label: 'Chamados', icon: Wrench, hint: 'em aberto ou andamento' },
};

function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: number;
  hint: string;
  icon: LucideIcon;
}) {
  return (
    <Card className="min-w-0 p-4">
      <div className="flex items-center gap-1.5 text-moss-600">
        <Icon className="size-4 shrink-0" />
        <p className="text-[11px] font-semibold tracking-[0.1em] text-muted uppercase">{label}</p>
      </div>
      <p className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">{value}</p>
      <p className="mt-0.5 truncate text-xs text-muted">{hint}</p>
    </Card>
  );
}

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <Card className="flex min-w-0 flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">{title}</CardTitle>
        {action ? (
          <Link
            to={action.to}
            className="inline-flex items-center gap-1 text-xs font-medium text-moss-700 hover:underline"
          >
            {action.label} <ArrowRight className="size-3" />
          </Link>
        ) : null}
      </CardHeader>
      <CardContent className="flex-1 pt-0">{children}</CardContent>
    </Card>
  );
}

function EmptyLine({ children }: { children: string }) {
  return (
    <p className="rounded-lg bg-paper-deep/50 px-3 py-6 text-center text-sm text-muted">
      {children}
    </p>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => `metric-${index}`).map((metricKey) => (
          <Skeleton key={metricKey} className="h-32" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const dashboardQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<Dashboard>('/api/dashboard'),
    refetchInterval: 120_000,
  });

  if (!user) {
    return null;
  }

  const data = dashboardQuery.data;
  const greeting =
    user.role === 'RESIDENT'
      ? 'Sua casa, em ordem.'
      : user.role === 'PORTER'
        ? 'Tudo sob controle na portaria.'
        : 'O condomínio em um só olhar.';

  return (
    <PageContainer>
      <PageHeader
        title={user.name.split(' ')[0] ? `Olá, ${user.name.split(' ')[0]}.` : 'Painel'}
        description={greeting}
        actions={
          data?.unread_notifications ? (
            <Link
              to="/notificacoes"
              className="inline-flex items-center gap-2 rounded-full border border-moss-200 bg-moss-100 px-3 py-1.5 text-xs font-medium text-moss-800 hover:bg-moss-200"
            >
              <Megaphone className="size-3.5" />
              {data.unread_notifications} notificaç{data.unread_notifications === 1 ? 'ão' : 'ões'}{' '}
              não lida{data.unread_notifications === 1 ? '' : 's'}
            </Link>
          ) : null
        }
      />

      {dashboardQuery.isLoading ? (
        <DashboardSkeleton />
      ) : dashboardQuery.isError || !data ? (
        <Card className="p-6 text-sm text-muted">
          Não foi possível carregar o painel agora. Tente atualizar a página.
        </Card>
      ) : (
        <>
          {Object.keys(data.metrics).length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(8.75rem,1fr))] sm:gap-4 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
              {Object.entries(data.metrics).map(([key, value]) => {
                const meta = metrics[key];
                if (!meta) {
                  return null;
                }
                return (
                  <MetricCard
                    key={key}
                    label={meta.label}
                    hint={meta.hint}
                    value={value}
                    icon={meta.icon}
                  />
                );
              })}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel title="Próximas reservas" action={{ to: '/reservas', label: 'Ver todas' }}>
              {data.upcoming_reservations.length === 0 ? (
                <EmptyLine>Nenhuma reserva futura.</EmptyLine>
              ) : (
                <ul className="divide-y divide-line">
                  {data.upcoming_reservations.map((reservation) => (
                    <li key={reservation.id} className="flex items-center gap-3 py-3 first:pt-0">
                      <div className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-moss-100 py-1.5 text-moss-800">
                        <span className="font-serif text-base leading-none font-semibold">
                          {formatDayMonth(reservation.date)}
                        </span>
                        <span className="text-[10px] uppercase">
                          {weekdayShort(reservation.date)}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {reservation.space_name}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {reservation.unit_label} · {reservation.resident_name}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-medium text-ink tabular-nums">
                          {reservation.start}–{reservation.end}
                        </p>
                        <Badge tone={reservation.status === 'CONFIRMED' ? 'green' : 'amber'}>
                          {reservationLabels[reservation.status]}
                        </Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Avisos recentes" action={{ to: '/avisos', label: 'Ver murais' }}>
              {data.recent_notices.length === 0 ? (
                <EmptyLine>Nenhum aviso publicado.</EmptyLine>
              ) : (
                <ul className="divide-y divide-line">
                  {data.recent_notices.map((notice) => (
                    <li key={notice.id} className="space-y-1.5 py-3 first:pt-0">
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <Badge tone="neutral">{notice.category}</Badge>
                        <span>{formatRelative(notice.published_at ?? notice.created_at)}</span>
                      </div>
                      <p className="text-[15px] leading-snug font-semibold text-ink sm:text-sm sm:font-medium">
                        {notice.title}
                      </p>
                      <p className="line-clamp-2 text-sm text-muted sm:text-xs">
                        {truncate(notice.body, 160)}
                      </p>
                      <p className="truncate text-[11px] text-muted">{notice.author_name}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            {data.open_maintenance.length > 0 || user.role !== 'RESIDENT' ? (
              <Panel
                title="Chamados em aberto"
                action={{ to: '/manutencao', label: 'Ver chamados' }}
              >
                {data.open_maintenance.length === 0 ? (
                  <EmptyLine>Nenhum chamado pendente.</EmptyLine>
                ) : (
                  <ul className="divide-y divide-line">
                    {data.open_maintenance.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                          <p className="truncate text-xs text-muted">
                            {item.unit_label ?? item.location ?? 'Área comum'}
                          </p>
                        </div>
                        <Badge tone={item.status === 'IN_PROGRESS' ? 'amber' : 'blue'}>
                          {maintenanceLabels[item.status]}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            ) : null}

            {data.waiting_packages.length > 0 || user.role !== 'RESIDENT' ? (
              <Panel
                title="Encomendas aguardando"
                action={{ to: '/encomendas', label: 'Ver encomendas' }}
              >
                {data.waiting_packages.length === 0 ? (
                  <EmptyLine>Nenhuma encomenda aguardando.</EmptyLine>
                ) : (
                  <ul className="divide-y divide-line">
                    {data.waiting_packages.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {item.description}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {item.unit_label} · recebida em {formatDate(item.received_at)}
                          </p>
                        </div>
                        <Badge tone="amber">{packageLabels[item.status]}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            ) : null}
          </div>

          {user.role === 'RESIDENT' ? (
            <Card className="flex flex-col items-start justify-between gap-3 bg-moss-800 p-6 text-paper sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <CalendarDays className="size-6 text-moss-200" />
                <div>
                  <p className="font-serif text-lg font-semibold">Quer reservar um espaço?</p>
                  <p className="text-sm text-moss-100">
                    Salão de festas, churrasqueira e quadra estão a alguns cliques.
                  </p>
                </div>
              </div>
              <Link
                to="/reservas"
                className="inline-flex items-center gap-2 rounded-md bg-paper px-4 py-2 text-sm font-medium text-moss-900 hover:bg-paper-deep"
              >
                Fazer uma reserva <ArrowRight className="size-4" />
              </Link>
            </Card>
          ) : null}

          <SectionLabel>Atualizado em {formatRelative(data.generated_at)}</SectionLabel>
        </>
      )}
    </PageContainer>
  );
}
