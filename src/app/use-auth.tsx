import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, createContext, useContext, useMemo } from 'react';

import { ApiError, api, refreshCsrf, setCsrfToken } from '@/lib/api';
import type { LoginResponse, SessionUser } from '@/types';

interface LoginInput {
  email: string;
  password: string;
}

interface AuthContextValue {
  user: SessionUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: ReturnType<typeof useLoginMutation>;
  logout: ReturnType<typeof useLogoutMutation>;
  refresh: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const SESSION_KEY = ['session'] as const;

function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: LoginInput) => {
      await refreshCsrf();
      return api.post<LoginResponse>('/api/auth/login', input);
    },
    onSuccess: (data) => {
      setCsrfToken(data.csrf_token);
      queryClient.setQueryData(SESSION_KEY, data.user);
    },
  });
}

function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ message: string }>('/api/auth/logout'),
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: SESSION_KEY });
      setCsrfToken(null);
      queryClient.setQueryData(SESSION_KEY, null);
      queryClient.removeQueries({ queryKey: ['dashboard'] });
      queryClient.removeQueries({ queryKey: ['vehicles'] });
    },
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const sessionQuery = useQuery({
    queryKey: SESSION_KEY,
    queryFn: async ({ signal }): Promise<SessionUser | null> => {
      try {
        const data = await api.get<LoginResponse>('/api/auth/me', signal);
        setCsrfToken(data.csrf_token);
        return data.user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const login = useLoginMutation();
  const logout = useLogoutMutation();

  const value = useMemo<AuthContextValue>(
    () => ({
      user: sessionQuery.data ?? null,
      isLoading: sessionQuery.isLoading,
      isAuthenticated: Boolean(sessionQuery.data),
      login,
      logout,
      refresh: () => {
        void queryClient.invalidateQueries({ queryKey: SESSION_KEY });
      },
    }),
    [sessionQuery.data, sessionQuery.isLoading, login, logout, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth precisa estar dentro de AuthProvider.');
  }
  return context;
}

/** Cache update helper for pages that change the signed-in profile. */
export function useSessionCache() {
  const queryClient = useQueryClient();
  return {
    update: (user: SessionUser) => queryClient.setQueryData(SESSION_KEY, user),
    clear: () => queryClient.setQueryData(SESSION_KEY, null),
  };
}
