import type { OrganizationStatus } from '@sajag/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useErrorText } from '@/hooks/useErrorText';
import type { PageMeta } from '@/services/api';

export function Loading() {
  const { t } = useTranslation();
  return <p role="status" className="py-10 text-center text-muted-foreground">{t('common.loading')}</p>;
}

export function ErrorAlert({ error }: { error: unknown }) {
  const errorText = useErrorText();
  return error ? <Alert tone="error">{errorText(error)}</Alert> : null;
}

/** Shows loading and failure states, and the content once there is data. */
export function QueryView<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  const { t } = useTranslation();
  if (query.data !== undefined) return children(query.data);
  if (query.isPending) return <Loading />;
  return (
    <div className="space-y-3">
      <ErrorAlert error={query.error} />
      <Button variant="outline" onClick={() => void query.refetch()}>{t('common.retry')}</Button>
    </div>
  );
}

export function Pagination({ meta, onChange }: { meta?: PageMeta; onChange: (page: number) => void }) {
  const { t } = useTranslation();
  if (!meta) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {t('common.total', { count: meta.total })}
        {meta.pages > 1 && ` · ${t('common.pageOf', { page: meta.page, pages: meta.pages })}`}
      </p>
      {meta.pages > 1 && (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => onChange(meta.page - 1)}>{t('common.previous')}</Button>
          <Button variant="outline" size="sm" disabled={meta.page >= meta.pages} onClick={() => onChange(meta.page + 1)}>{t('common.next')}</Button>
        </div>
      )}
    </div>
  );
}

const statusTone: Record<OrganizationStatus, BadgeTone> = {
  pending: 'warning', verified: 'success', rejected: 'danger', suspended: 'danger',
};
export function OrganizationStatusBadge({ status }: { status: OrganizationStatus }) {
  const { t } = useTranslation();
  return <Badge tone={statusTone[status]}>{t(`organization.statuses.${status}`)}</Badge>;
}
