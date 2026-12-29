import { passwordSchema } from '@sajag/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { z } from 'zod';
import { Page } from '@/components/Page';
import { ErrorAlert } from '@/components/feedback';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/field';
import { useZodForm } from '@/hooks/useZodForm';
import { api } from '@/services/api';

const formSchema = z.object({ password: passwordSchema });

export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const token = useLocation().hash.slice(1);
  const [done, setDone] = useState(false);
  const { register, submit, submitError, formState: { errors, isSubmitting } } = useZodForm(formSchema);

  return (
    <Page title={t('auth.resetTitle')} narrow>
      {!token && <Alert tone="error">{t('auth.linkBroken')}</Alert>}
      {done ? (
        <>
          <Alert tone="success">{t('auth.resetDone')}</Alert>
          <Button asChild><Link to="/login">{t('nav.login')}</Link></Button>
        </>
      ) : (
        token && (
          <form noValidate className="space-y-4" onSubmit={submit(async ({ password }) => {
            await api('/auth/reset-password', { method: 'POST', body: { token, password } });
            setDone(true);
          })}>
            <InputField label={t('fields.newPassword')} type="password" autoComplete="new-password" hint={t('fields.passwordHint')} error={errors.password?.message} {...register('password')} />
            <ErrorAlert error={submitError} />
            <Button type="submit" disabled={isSubmitting}>{t(isSubmitting ? 'common.sending' : 'common.save')}</Button>
          </form>
        )
      )}
    </Page>
  );
}
