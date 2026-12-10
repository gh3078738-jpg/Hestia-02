import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { LayoutGrid, LogOut, UserRound, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';

import { api } from '@/lib/api';
import { initials, roleLabels } from '@/lib/format';
import { cn } from '@/lib/utils';

import { type NavSection, navSections } from '@/app/navigation';
import type { SessionUser } from '@/types';

/** The three pages each profile reaches most often; everything else is in the menu. */
const SHORTCUTS: Record<'resident' | 'staff', string[]> = {
  resident: ['/', '/reservas', '/encomendas'],
  staff: ['/', '/visitantes', '/encomendas'],
};

function shortcutsFor(user: SessionUser) {
  const wanted = SHORTCUTS[user.role === 'RESIDENT' ? 'resident' : 'staff'];
  const items = navSections.flatMap((section) => section.items);
  return wanted
    .map((to) => items.find((item) => item.to === to))
    .filter((item): item is NonNullable<typeof item> => Boolean(item?.roles.includes(user.role)));
}

function useUnread() {
  const query = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => api.get<{ count: number }>('/api/notifications/unread-count'),
    refetchInterval: 60_000,
  });
  return query.data?.count ?? 0;
}

function subtitle(user: SessionUser) {
  const role = roleLabels[user.role] ?? user.role;
  const unit = user.units.find((item) => item.is_primary) ?? user.units[0];
  return unit ? `${role} · ${unit.block_name} · ${unit.number}` : role;
}

interface MobileNavProps {
  user: SessionUser;
  sections: NavSection[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignOut: () => void;
  onAccount: () => void;
}

/** Bottom bar with three shortcuts plus "Menu", which opens a sheet with every page. */
export function MobileNav({
  user,
  sections,
  open,
  onOpenChange,
  onSignOut,
  onAccount,
}: MobileNavProps) {
  const shortcuts = shortcutsFor(user);
  const unread = useUnread();

  return (
    <>
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-paper-soft px-2 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        {shortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-w-0 flex-1 flex-col items-center gap-1 text-[11.5px]',
                  isActive ? 'font-bold text-moss-900' : 'font-medium text-ink-soft',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'flex h-8 w-15 items-center justify-center rounded-full',
                      isActive && 'bg-moss-100',
                    )}
                  >
                    <Icon className="size-[22px]" />
                  </span>
                  <span className="max-w-full truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 text-[11.5px] font-medium text-ink-soft"
        >
          <span className="relative flex h-8 w-15 items-center justify-center">
            <LayoutGrid className="size-[22px]" />
            {unread > 0 ? (
              <span
                className="absolute top-0 right-3 size-2.5 rounded-full bg-clay-500 ring-2 ring-paper-soft"
                aria-hidden="true"
              />
            ) : null}
          </span>
          Menu
        </button>
      </nav>

      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="animate-fade fixed inset-0 z-40 bg-ink/50 lg:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="animate-sheet fixed inset-x-0 bottom-0 z-50 max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-t-3xl bg-paper-soft px-4 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-pop lg:hidden"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-line-strong"
            />
            <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>

            <div className="flex min-h-14 items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-moss-100 text-sm font-bold text-moss-800">
                {initials(user.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-ink">{user.name}</p>
                <p className="truncate text-[13px] text-muted">{subtitle(user)}</p>
              </div>
              <DialogPrimitive.Close
                aria-label="Fechar menu"
                className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink-soft"
              >
                <X className="size-5" />
              </DialogPrimitive.Close>
            </div>

            {sections
              .filter((section) => section.label !== 'Visão geral')
              .map((section) => (
                <section key={section.label}>
                  <h2 className="mt-3 mb-2 font-sans text-[13px] font-semibold tracking-normal text-muted">
                    {section.label}
                  </h2>
                  <ul
                    className={cn(
                      'grid gap-2',
                      section.items.length === 2 ? 'grid-cols-2' : 'grid-cols-3',
                    )}
                  >
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const badge = item.to === '/notificacoes' ? unread : 0;
                      return (
                        <li key={item.to} className="min-w-0">
                          <NavLink
                            to={item.to}
                            end={item.end}
                            onClick={() => onOpenChange(false)}
                            className={({ isActive }) =>
                              cn(
                                'relative flex h-[68px] flex-col justify-between rounded-[14px] border px-3 py-2.5 text-[13.5px] font-medium',
                                isActive
                                  ? 'border-moss-800 bg-moss-800 text-white'
                                  : 'border-line bg-paper text-ink',
                              )
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <Icon
                                  className={cn(
                                    'size-[22px]',
                                    isActive ? 'text-moss-100' : 'text-moss-600',
                                  )}
                                />
                                <span className="truncate">{item.label}</span>
                                {badge > 0 ? (
                                  <span className="absolute top-2 right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-moss-700 px-1.5 text-[11px] font-bold text-white">
                                    {badge > 9 ? '9+' : badge}
                                  </span>
                                ) : null}
                              </>
                            )}
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}

            <div className="mt-4 flex gap-2 border-t border-line pt-3.5">
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onAccount();
                }}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-line-strong bg-paper-soft text-[14.5px] font-semibold text-ink"
              >
                <UserRound className="size-[18px]" /> Minha conta
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-clay-100 bg-paper-soft text-[14.5px] font-semibold text-clay-700"
              >
                <LogOut className="size-[18px]" /> Sair
              </button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
