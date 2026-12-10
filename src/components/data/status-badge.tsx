import { Badge, type BadgeProps } from '@/components/ui/primitives';
import { statusTone } from '@/lib/format';

interface StatusBadgeProps {
  status: string;
  labels: Record<string, string>;
  tone?: BadgeProps['tone'];
}

/** Renders a translated status pill using the shared tone palette. */
export function StatusBadge({ status, labels, tone }: StatusBadgeProps) {
  return <Badge tone={tone ?? statusTone(status)}>{labels[status] ?? status}</Badge>;
}
