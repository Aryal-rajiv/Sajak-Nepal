import { forgotPasswordSchema } from '@sajag/shared';
import { useTranslation } from 'react-i18next';
import { Page } from '@/components/Page';
import { ErrorAlert } from '@/components/feedback';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/field';
import { useZodForm } from '@/hooks/useZodForm';
import { api } from '@/services/api';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { register, submit, submitError, formState: { errors, isSubmitting, isSubmitSuccessful } } = useZodForm(forgotPasswordSchema);
  return (
    <Page title={t('auth.forgotTitle')} lead={t('auth.forgotLead')} narrow>
      <form noValidate className="space-y-4" onSubmit={submit(async (body) => { await api('/auth/forgot-password', { method: 'POST', body }); })}>
        <InputField label={t('fields.email')} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <ErrorAlert error={submitError} />
        {isSubmitSuccessful && !submitError && <Alert tone="success">{t('auth.forgotDone')}</Alert>}
        <Button type="submit" disabled={isSubmitting}>{t(isSubmitting ? 'common.sending' : 'auth.forgotSend')}</Button>
      </form>
    </Page>
  );
}
