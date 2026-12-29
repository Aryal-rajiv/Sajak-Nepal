import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { Page } from '@/components/Page';
import { ErrorAlert } from '@/components/feedback';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';

/** Needs a click, so that email scanners opening the link do not use it up. */
export default function VerifyEmailPage() {
  const { t } = useTranslation();
  const { user, reloadUser } = useAuth();
  const token = useLocation().hash.slice(1);
  const verify = useMutation({
    mutationFn: () => api('/auth/verify-email', { method: 'POST', body: { token } }),
    onSuccess: () => { if (user) void reloadUser(); },
  });

  if (verify.isSuccess) {
    return (
      <Page title={t('auth.verifyTitle')} narrow>
        <Alert tone="success">{t('auth.verifyDone')}</Alert>
        <Button asChild><Link to="/account">{t('nav.account')}</Link></Button>
      </Page>
    );
  }
  return (
    <Page title={t('auth.verifyTitle')} lead={token ? t('auth.verifyLead') : undefined} narrow>
      {token ? (
        <Button disabled={verify.isPending} onClick={() => verify.mutate()}>{t(verify.isPending ? 'common.sending' : 'auth.verifyAction')}</Button>
      ) : (
        <Alert tone="error">{t('auth.linkBroken')}</Alert>
      )}
      <ErrorAlert error={verify.error} />
    </Page>
  );
}
