import { useSearchParams } from 'react-router';

/** Keeps filters and page number in the URL, so views can be shared and survive a reload. */
export function useListFilters() {
  const [params, setParams] = useSearchParams();
  return {
    get: (key: string) => params.get(key) ?? '',
    page: Number(params.get('page')) || 1,
    set: (key: string, value: string | number) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(key, String(value));
          else next.delete(key);
          if (key !== 'page') next.delete('page');
          return next;
        },
        { replace: key !== 'page' },
      ),
  };
}
