import { registerSchema } from '@sajag/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation } from 'react-router';
import { DistrictOptions } from '@/components/DistrictOptions';
import { Page } from '@/components/Page';
import { ErrorAlert } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { FieldError, InputField, SelectField } from '@/components/ui/field';
import { useAuth } from '@/contexts/AuthContext';
import { useZodForm } from '@/hooks/useZodForm';

export default function RegisterPage() {
  const { t } = useTranslation();
  const { user, register: createAccount } = useAuth();
  const location = useLocation();
  const consentId = useId();
  const { register, submit, submitError, formState: { errors, isSubmitting } } = useZodForm(registerSchema);

  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/account'} replace />;
  return (
    <Page title={t('auth.registerTitle')} narrow>
      <form noValidate className="space-y-4" onSubmit={submit(createAccount)}>
        <InputField label={t('fields.fullName')} autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
        <InputField label={t('fields.email')} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <InputField label={t('fields.phone')} type="tel" autoComplete="tel" hint={t('fields.phoneHint')} error={errors.phone?.message} {...register('phone')} />
        <SelectField label={t('fields.district')} error={errors.district?.message} {...register('district')}><DistrictOptions /></SelectField>
        <InputField label={t('fields.municipality')} autoComplete="address-level2" error={errors.municipality?.message} {...register('municipality')} />
        <InputField label={t('fields.password')} type="password" autoComplete="new-password" hint={t('fields.passwordHint')} error={errors.password?.message} {...register('password')} />
        <div>
          <label className="flex items-start gap-3 py-2">
            <input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-primary" aria-invalid={errors.acceptedTerms ? true : undefined} aria-describedby={consentId} {...register('acceptedTerms')} />
            <span>{t('auth.consent')}</span>
          </label>
          <FieldError id={consentId} error={errors.acceptedTerms?.message} />
          <p className="text-sm">
            <Link className="underline" to="/privacy" target="_blank">{t('nav.privacy')}</Link>{' · '}
            <Link className="underline" to="/terms" target="_blank">{t('nav.terms')}</Link>
          </p>
        </div>
        <ErrorAlert error={submitError} />
        <Button type="submit" className="w-full" disabled={isSubmitting}>{t(isSubmitting ? 'common.sending' : 'nav.register')}</Button>
      </form>
      <p>{t('auth.haveAccount')} <Link className="font-semibold underline" to="/login" state={location.state}>{t('nav.login')}</Link></p>
    </Page>
  );
}
