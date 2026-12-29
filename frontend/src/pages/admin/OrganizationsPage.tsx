import {
  ORGANIZATION_DECISIONS,
  ORGANIZATION_STATUSES,
  ORGANIZATION_TRANSITIONS,
  type OrganizationDecision,
  districtLabel,
  organizationDecisionSchema,
} from '@sajag/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Page } from '@/components/Page';
import { SearchBox } from '@/components/SearchBox';
import { Table } from '@/components/Table';
import { ErrorAlert, OrganizationStatusBadge, Pagination, QueryView } from '@/components/feedback';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextareaField } from '@/components/ui/field';
import { useAuth } from '@/contexts/AuthContext';
import { useApiPage } from '@/hooks/useApiQuery';
import { useFormatDate } from '@/hooks/useFormatDate';
import { useListFilters } from '@/hooks/useListFilters';
import { useZodForm } from '@/hooks/useZodForm';
import { api, queryString } from '@/services/api';
import type { Organization } from '@/types/api';

interface Pending {
  organization: Organization;
  decision: OrganizationDecision;
}

export default function AdminOrganizationsPage() {
  const { t, i18n } = useTranslation();
  const { can, user } = useAuth();
  const formatDate = useFormatDate();
  const filters = useListFilters();
  const [pending, setPending] = useState<Pending | null>(null);
  const query = useApiPage<Organization>(
    '/organizations',
    queryString({ search: filters.get('search'), status: filters.get('status'), page: filters.page }),
  );

  return (
    <Page title={t('admin.organizationsTitle')}>
      <div className="grid gap-4 md:grid-cols-2">
        <SearchBox value={filters.get('search')} onSearch={(value) => filters.set('search', value)} />
        <SelectField label={t('fields.status')} value={filters.get('status')} onChange={(event) => filters.set('status', event.target.value)}>
          <option value="">{t('common.all')}</option>
          {ORGANIZATION_STATUSES.map((status) => <option key={status} value={status}>{t(`organization.statuses.${status}`)}</option>)}
        </SelectField>
      </div>
      <QueryView query={query}>
        {({ data, meta }) => (
          <div>
            <Table label={t('admin.organizationsTitle')} isEmpty={data.length === 0} headings={[t('fields.organization'), t('organization.registrationNumber'), t('organization.contactPhone'), t('admin.applied'), t('fields.status'), t('common.actions')]}>
              {data.map((organization) => (
                <tr key={organization.id}>
                  <td className="min-w-56">
                    <p className="font-semibold break-words">{organization.name}</p>
                    <p className="text-sm text-muted-foreground">{t(`organization.categories.${organization.category}`)} · {organization.address}, {organization.municipality}, {districtLabel(organization.district, i18n.language)}</p>
                  </td>
                  <td>{organization.registrationNumber}</td>
                  <td><p className="whitespace-nowrap">{organization.contactPhone}</p><p className="text-sm">{organization.contactEmail}</p></td>
                  <td className="min-w-32 text-sm">{formatDate(organization.createdAt)}</td>
                  <td><OrganizationStatusBadge status={organization.verificationStatus} /></td>
                  <td>
                    {can('organization:verify') && organization.representativeId !== user?.id && (
                      <div className="flex gap-2">
                        {ORGANIZATION_DECISIONS.filter((decision) => ORGANIZATION_TRANSITIONS[organization.verificationStatus][decision]).map((decision) => (
                          <Button key={decision} size="sm" variant={decision === 'verify' ? 'default' : 'outline'} onClick={() => setPending({ organization, decision })}>{t(`admin.decisions.${decision}`)}</Button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination meta={meta} onChange={(page) => filters.set('page', page)} />
          </div>
        )}
      </QueryView>
      {pending && <DecisionDialog {...pending} onClose={() => setPending(null)} />}
    </Page>
  );
}

function DecisionDialog({ organization, decision, onClose }: Pending & { onClose: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { register, submit, submitError, formState: { errors, isSubmitting } } = useZodForm(organizationDecisionSchema, { decision });
  return (
    <Dialog title={t('admin.decisionTitle', { decision: t(`admin.decisions.${decision}`), name: organization.name })} onClose={onClose}>
      <form noValidate className="space-y-4" onSubmit={submit(async (body) => {
        await api(`/organizations/${organization.id}/verify`, { method: 'POST', body });
        await queryClient.invalidateQueries({ queryKey: ['/organizations'] });
        onClose();
      })}>
        {decision === 'verify' ? <Alert>{t('admin.verifyCheck')}</Alert> : <TextareaField label={t('common.reason')} error={errors.reason?.message} {...register('reason')} />}
        <ErrorAlert error={submitError} />
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant={decision === 'verify' ? 'default' : 'destructive'} disabled={isSubmitting}>{t(`admin.decisions.${decision}`)}</Button>
        </div>
      </form>
    </Dialog>
  );
}
