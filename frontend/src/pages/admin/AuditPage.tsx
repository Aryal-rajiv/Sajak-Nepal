import { useTranslation } from 'react-i18next';
import { Page } from '@/components/Page';
import { Table } from '@/components/Table';
import { Pagination, QueryView } from '@/components/feedback';
import { useApiPage } from '@/hooks/useApiQuery';
import { useFormatDate } from '@/hooks/useFormatDate';
import { useListFilters } from '@/hooks/useListFilters';
import { queryString } from '@/services/api';
import type { AuditEntry } from '@/types/api';

export default function AdminAuditPage() {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  const filters = useListFilters();
  const query = useApiPage<AuditEntry>('/audit-logs', queryString({ page: filters.page, limit: 50 }));
  return (
    <Page title={t('admin.auditTitle')} lead={t('admin.auditLead')}>
      <QueryView query={query}>
        {({ data, meta }) => (
          <div>
            <Table label={t('admin.auditTitle')} isEmpty={data.length === 0} headings={[t('admin.when'), t('admin.who'), t('admin.what'), t('admin.changes')]}>
              {data.map((entry) => (
                <tr key={entry.id}>
                  <td className="min-w-32 text-sm">{formatDate(entry.timestamp)}</td>
                  <td>{entry.actor?.fullName ?? t('admin.system')}<p className="text-sm text-muted-foreground">{entry.ip}</p></td>
                  <td><code className="text-sm">{entry.action}</code><p className="text-xs text-muted-foreground">{entry.resourceId}</p></td>
                  <td className="max-w-md min-w-56"><code className="text-xs break-words">{entry.changes && JSON.stringify(entry.changes)}</code></td>
                </tr>
              ))}
            </Table>
            <Pagination meta={meta} onChange={(page) => filters.set('page', page)} />
          </div>
        )}
      </QueryView>
    </Page>
  );
}
