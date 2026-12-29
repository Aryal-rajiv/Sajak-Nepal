import { ORGANIZATION_CATEGORIES, type OrganizationInput, PROVINCES, districtLabel, organizationSchema } from '@sajag/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { DistrictOptions } from '@/components/DistrictOptions';
import { Page } from '@/components/Page';
import { ErrorAlert, QueryView } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { FieldError, InputField, SelectField } from '@/components/ui/field';
import { useAuth } from '@/contexts/AuthContext';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useZodForm } from '@/hooks/useZodForm';
import { api } from '@/services/api';
import type { Organization } from '@/types/api';

/** Applies for a new organization, or corrects a rejected application. */
export default function OrganizationFormPage() {
  const { user, can } = useAuth();
  const applications = useApiQuery<Organization[]>('/organizations/mine');
  if (!user?.emailVerified || user.organization || !can('organization:register')) return <Navigate to="/account" replace />;
  return (
    <QueryView query={applications}>
      {(items) => {
        const latest = items[0];
        if (latest && latest.verificationStatus !== 'rejected') return <Navigate to="/account" replace />;
        return <OrganizationForm rejected={latest} />;
      }}
    </QueryView>
  );
}

function OrganizationForm({ rejected }: { rejected?: Organization }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { register, submit, submitError, formState: { errors, isSubmitting } } = useZodForm(
    organizationSchema,
    rejected
      ? {
          name: rejected.name, category: rejected.category, registrationNumber: rejected.registrationNumber, address: rejected.address,
          district: rejected.district, municipality: rejected.municipality, operatingDistricts: rejected.operatingDistricts,
          contactEmail: rejected.contactEmail, contactPhone: rejected.contactPhone,
        }
      : { operatingDistricts: [] },
  );
  const save = async (body: OrganizationInput) => {
    await (rejected ? api(`/organizations/${rejected.id}`, { method: 'PATCH', body }) : api('/organizations', { method: 'POST', body }));
    await queryClient.invalidateQueries({ queryKey: ['/organizations/mine'] });
    await navigate('/account');
  };

  return (
    <Page title={t(rejected ? 'organization.correctTitle' : 'organization.formTitle')} lead={t('organization.formLead')} narrow>
      <form noValidate className="space-y-4" onSubmit={submit(save)}>
        <InputField label={t('organization.name')} autoComplete="organization" error={errors.name?.message} {...register('name')} />
        <SelectField label={t('organization.category')} error={errors.category?.message} {...register('category')}>
          <option value="">{t('common.select')}</option>
          {ORGANIZATION_CATEGORIES.map((category) => <option key={category} value={category}>{t(`organization.categories.${category}`)}</option>)}
        </SelectField>
        <InputField label={t('organization.registrationNumber')} error={errors.registrationNumber?.message} {...register('registrationNumber')} />
        <SelectField label={t('fields.district')} error={errors.district?.message} {...register('district')}><DistrictOptions /></SelectField>
        <InputField label={t('fields.municipality')} error={errors.municipality?.message} {...register('municipality')} />
        <InputField label={t('organization.address')} error={errors.address?.message} {...register('address')} />
        <fieldset>
          <legend className="font-medium">{t('organization.operatingDistricts')}</legend>
          <p className="mb-2 text-sm text-muted-foreground">{t('organization.operatingHint')}</p>
          <div className="space-y-2">
            {PROVINCES.map((province) => (
              <details key={province.name} className="rounded-md border bg-card px-3" open={province.districts.some(([name]) => rejected?.operatingDistricts.includes(name))}>
                <summary className="flex min-h-11 cursor-pointer items-center font-medium">{i18n.language === 'ne' ? province.ne : province.name}</summary>
                <div className="grid grid-cols-2 pb-2">
                  {province.districts.map(([name]) => (
                    <label key={name} className="flex min-h-11 items-center gap-2">
                      <input type="checkbox" value={name} className="size-5 shrink-0 accent-primary" {...register('operatingDistricts')} />
                      {districtLabel(name, i18n.language)}
                    </label>
                  ))}
                </div>
              </details>
            ))}
          </div>
          <FieldError error={errors.operatingDistricts?.message} />
        </fieldset>
        <InputField label={t('organization.contactEmail')} type="email" error={errors.contactEmail?.message} {...register('contactEmail')} />
        <InputField label={t('organization.contactPhone')} type="tel" error={errors.contactPhone?.message} {...register('contactPhone')} />
        <ErrorAlert error={submitError} />
        <Button type="submit" className="w-full" disabled={isSubmitting}>{t(isSubmitting ? 'common.sending' : 'organization.submit')}</Button>
      </form>
    </Page>
  );
}
