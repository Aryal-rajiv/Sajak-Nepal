import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type PageMeta, api } from '@/services/api';

/** GET a resource. The path doubles as the cache key, so invalidating "/users" covers every page of it. */
export function useApiQuery<T>(path: string, params = '') {
  return useQuery({ queryKey: [path, params], queryFn: async () => (await api<T>(path + params)).data });
}

export function useApiPage<T>(path: string, params: string) {
  return useQuery({
    queryKey: [path, params],
    queryFn: async () => (await api<T[]>(path + params)) as { data: T[]; meta?: PageMeta },
    placeholderData: keepPreviousData,
  });
}
