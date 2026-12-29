import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** Scrolls sideways inside its own box on small screens. */
export function Table({ headings, isEmpty, label, children }: { headings: string[]; isEmpty: boolean; label: string; children: ReactNode }) {
  const { t } = useTranslation();
  if (isEmpty) return <p className="rounded-lg border bg-card py-10 text-center text-muted-foreground">{t('common.empty')}</p>;
  return (
    <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-left [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_th]:px-4 [&_th]:py-2">
        <thead className="border-b bg-muted text-sm">
          <tr>{headings.map((heading) => <th key={heading} scope="col" className="font-semibold whitespace-nowrap">{heading}</th>)}</tr>
        </thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
    </div>
  );
}
