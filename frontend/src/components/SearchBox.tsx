import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

/** Searches on submit rather than on every key press, to save data. */
export function SearchBox({ value, onSearch, label }: { value: string; onSearch: (value: string) => void; label?: string }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <form
      role="search"
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(String(new FormData(event.currentTarget).get('search') ?? '').trim());
      }}
    >
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="mb-1 block font-medium">{label ?? t('common.search')}</label>
        <input id={id} key={value} name="search" type="search" maxLength={100} defaultValue={value} className="min-h-11 w-full rounded-md border border-input bg-card px-3" />
      </div>
      <Button type="submit" variant="outline">{t('common.search')}</Button>
    </form>
  );
}
