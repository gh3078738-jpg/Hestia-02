import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Toaster } from 'sonner';

import { ApiError } from '@/lib/api';

import { AuthProvider } from './use-auth';

/**
 * Retry only transient failures. Auth and validation errors are final and
 * retrying them would just create noise in the UI.
 */
function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 20_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.status < 500) {
            return false;
          }
          return failureCount < 1;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
      <Toaster
        position="top-center"
        offset={{ top: 12 }}
        mobileOffset={{ top: 12, left: 16, right: 16 }}
        icons={{
          success: <CircleCheck className="size-[18px] text-moss-700" aria-hidden />,
          error: <TriangleAlert className="size-[18px] text-clay-700" aria-hidden />,
          info: <Info className="size-[18px] text-moss-700" aria-hidden />,
          warning: <TriangleAlert className="size-[18px] text-clay-700" aria-hidden />,
        }}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast:
              'flex w-full items-center gap-3 rounded-xl border border-line bg-paper-soft px-4 py-3 font-sans text-sm font-medium text-ink shadow-pop sm:w-[356px]',
            error: 'border-clay-700/30',
            title: 'leading-snug',
            description: 'mt-0.5 text-xs font-normal text-muted',
            icon: 'flex shrink-0 items-center',
          },
        }}
      />
    </QueryClientProvider>
  );
}
