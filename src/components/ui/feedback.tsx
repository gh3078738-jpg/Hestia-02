import type { ReactNode } from 'react';

import { Card, Skeleton } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

/** Consistent editorial heading used by every page. */
export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <div
      className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}
    >
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold text-ink">{title}</h1>
        {description ? <p className="max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold tracking-[0.18em] text-muted uppercase">{children}</p>;
}

export function FullPageLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper">
      <div className="flex flex-col items-center gap-3 text-muted">
        <div className="size-8 animate-spin rounded-full border-2 border-line-strong border-t-moss-700" />
        <p className="text-sm">Preparando a Héstia…</p>
      </div>
    </div>
  );
}

export function LoadingPanel({ rows = 4 }: { rows?: number }) {
  return (
    <Card className="space-y-3 p-5">
      {Array.from({ length: rows }, (_, index) => `loading-row-${index}`).map((rowKey) => (
        <Skeleton key={rowKey} className="h-10 w-full" />
      ))}
    </Card>
  );
}

export function InlineAlert({
  tone = 'neutral',
  title,
  children,
}: {
  tone?: 'neutral' | 'danger' | 'warning';
  title: string;
  children?: ReactNode;
}) {
  const styles = {
    neutral: 'border-line bg-paper-deep/60 text-ink-soft',
    danger: 'border-red-200 bg-red-50 text-red-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
  } as const;
  return (
    <div className={cn('rounded-lg border px-4 py-3 text-sm', styles[tone])}>
      <p className="font-medium">{title}</p>
      {children ? <div className="mt-1 text-sm opacity-90">{children}</div> : null}
    </div>
  );
}
