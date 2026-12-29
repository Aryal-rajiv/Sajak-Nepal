import { loginSchema } from '@sajag/shared';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation } from 'react-router';
import { Page } from '@/components/Page';
import { ErrorAlert } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/field';
import { useAuth } from '@/contexts/AuthContext';
import { useZodForm } from '@/hooks/useZodForm';

export default function LoginPage() {
  const { t } = useTranslation();
  const { user, login } = useAuth();
  const location = useLocation();
  const { register, submit, submitError, formState: { errors, isSubmitting } } = useZodForm(loginSchema);

  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/account'} replace />;
  return (
    <Page title={t('auth.loginTitle')} narrow>
      <form noValidate className="space-y-4" onSubmit={submit(login)}>
        <InputField label={t('fields.email')} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <InputField label={t('fields.password')} type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <ErrorAlert error={submitError} />
        <Button type="submit" className="w-full" disabled={isSubmitting}>{t(isSubmitting ? 'common.sending' : 'nav.login')}</Button>
      </form>
      <p><Link className="underline" to="/forgot-password">{t('auth.forgot')}</Link></p>
      <p>{t('auth.noAccount')} <Link className="font-semibold underline" to="/register" state={location.state}>{t('nav.register')}</Link></p>
    </Page>
  );
}
