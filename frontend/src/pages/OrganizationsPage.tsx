import { districtLabel } from '@sajag/shared';
import { useTranslation } from 'react-i18next';
import { DistrictOptions } from '@/components/DistrictOptions';
import { Page } from '@/components/Page';
import { SearchBox } from '@/components/SearchBox';
import { Pagination, QueryView } from '@/components/feedback';
import { Card } from '@/components/ui/card';
import { SelectField } from '@/components/ui/field';
import { useApiPage } from '@/hooks/useApiQuery';
import { useListFilters } from '@/hooks/useListFilters';
import { queryString } from '@/services/api';
import type { PublicOrganization } from '@/types/api';

export default function OrganizationsPage() {
  const { t, i18n } = useTranslation();
  const filters = useListFilters();
  const query = useApiPage<PublicOrganization>(
    '/organizations',
    queryString({ status: 'verified', search: filters.get('search'), district: filters.get('district'), page: filters.page }),
  );
  return (
    <Page title={t('organization.directoryTitle')} lead={t('organization.directoryLead')}>
      <div className="grid gap-4 md:grid-cols-2">
        <SearchBox value={filters.get('search')} onSearch={(value) => filters.set('search', value)} />
        <SelectField label={t('fields.district')} value={filters.get('district')} onChange={(event) => filters.set('district', event.target.value)}>
          <DistrictOptions placeholder={t('common.all')} />
        </SelectField>
      </div>
      <QueryView query={query}>
        {({ data, meta }) => (
          <>
            {data.length === 0 && <p className="py-8 text-center text-muted-foreground">{t('common.empty')}</p>}
            <ul className="grid gap-4 md:grid-cols-2">
              {data.map((organization) => (
                <li key={organization.id}>
                  <Card className="h-full">
                    <h2 className="text-lg font-bold break-words">{organization.name}</h2>
                    <p>{t(`organization.categories.${organization.category}`)}</p>
                    <p className="text-muted-foreground">{organization.municipality}, {districtLabel(organization.district, i18n.language)}</p>
                  </Card>
                </li>
              ))}
            </ul>
            <Pagination meta={meta} onChange={(page) => filters.set('page', page)} />
          </>
        )}
      </QueryView>
    </Page>
  );
}
