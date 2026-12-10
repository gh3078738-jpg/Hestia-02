import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { type QueryValue, api, withQuery } from '@/lib/api';
import type { Block, Page, Unit } from '@/types';

/** Delays a rapidly changing value (search boxes) before it hits the API. */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/**
 * Paginated list query with friendly loading states.
 * `path` is the API path (for example `/api/residents`).
 */
export function usePagedQuery<T>(
  key: string,
  path: string,
  params: Record<string, QueryValue> = {},
) {
  return useQuery({
    queryKey: [key, params],
    queryFn: ({ signal }) => api.get<Page<T>>(withQuery(path, params), signal),
    placeholderData: keepPreviousData,
  });
}

/** Small helper for reference data used in selects. */
export function useReference<T>(
  key: string,
  path: string,
  enabled = true,
  params: Record<string, QueryValue> = {},
) {
  return useQuery({
    queryKey: [key, params],
    queryFn: () => api.get<Page<T>>(withQuery(path, { page_size: 100, ...params })),
    staleTime: 60_000,
    enabled,
  });
}

/** Active blocks for the block → unit cascade in every unit picker. */
export function useBlocks(enabled = true) {
  return useReference<Block>('blocks-ref', '/api/blocks', enabled, { status: 'ACTIVE' });
}

/** Active units of one block; disabled until a block is chosen. */
export function useUnitsByBlock(blockId: string, enabled = true) {
  return useReference<Unit>(
    `units-block-${blockId || 'none'}`,
    '/api/units',
    enabled && Boolean(blockId),
    { block_id: blockId || undefined, status: 'ACTIVE' },
  );
}
