import { districtLabel } from '@sajag/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';
import { Page } from '@/components/Page';
import { ErrorAlert, OrganizationStatusBadge, QueryView } from '@/components/feedback';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useFormatDate } from '@/hooks/useFormatDate';
import { api } from '@/services/api';
import type { CurrentUser, DeviceSession, Organization } from '@/types/api';

export default function AccountPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  const details = [
    [t('fields.fullName'), user.fullName],
    [t('fields.email'), user.email],
    [t('fields.phone'), user.phone],
    [t('fields.district'), districtLabel(user.district, i18n.language)],
    [t('fields.municipality'), user.municipality],
    [t('fields.role'), t(`roles.${user.role}`)],
  ];
  return (
    <Page title={t('account.title')}>
      {!user.emailVerified && <VerificationNotice email={user.email} />}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-xl font-bold">{t('account.details')}</h2>
          <dl className="space-y-3">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <div className="space-y-5">
          <OrganizationCard user={user} />
          <DevicesCard />
        </div>
      </div>
    </Page>
  );
}

function VerificationNotice({ email }: { email: string }) {
  const { t } = useTranslation();
  const resend = useMutation({ mutationFn: () => api('/auth/resend-verification', { method: 'POST' }) });
  return (
    <Alert tone="warning">
      <p className="break-words">{t('account.unverified', { email })}</p>
      {resend.isSuccess ? (
        <p className="mt-2 font-semibold">{t('account.resent')}</p>
      ) : (
        <Button variant="outline" size="sm" className="mt-3" disabled={resend.isPending} onClick={() => resend.mutate()}>{t('account.resend')}</Button>
      )}
      <ErrorAlert error={resend.error} />
    </Alert>
  );
}

function OrganizationCard({ user }: { user: CurrentUser }) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const applications = useApiQuery<Organization[]>('/organizations/mine');
  return (
    <Card>
      <h2 className="mb-3 text-xl font-bold">{t('account.organizationTitle')}</h2>
      {user.organization ? (
        <p className="flex flex-wrap items-center gap-3 font-medium">{user.organization.name} <OrganizationStatusBadge status={user.organization.verificationStatus} /></p>
      ) : (
        <QueryView query={applications}>
          {(items) => {
            const latest = items[0];
            if (latest) {
              return (
                <div className="space-y-3">
                  <p className="flex flex-wrap items-center gap-3 font-medium">{latest.name} <OrganizationStatusBadge status={latest.verificationStatus} /></p>
                  {latest.decisionReason && <p>{t('account.reason', { reason: latest.decisionReason })}</p>}
                  {latest.verificationStatus === 'rejected' && <Button asChild><Link to="/account/organization">{t('account.correct')}</Link></Button>}
                </div>
              );
            }
            return (
              <div className="space-y-3">
                <p className="text-muted-foreground">{t('account.noOrganization')}</p>
                {can('organization:register') &&
                  (user.emailVerified ? <Button asChild><Link to="/account/organization">{t('account.registerOrganization')}</Link></Button> : <p>{t('account.verifyFirst')}</p>)}
              </div>
            );
          }}
        </QueryView>
      )}
    </Card>
  );
}

function DevicesCard() {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  const queryClient = useQueryClient();
  const sessions = useApiQuery<DeviceSession[]>('/auth/sessions');
  const revoke = useMutation({
    mutationFn: (id: string) => api(`/auth/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/auth/sessions'] }),
  });
  return (
    <Card>
      <h2 className="mb-3 text-xl font-bold">{t('account.devices')}</h2>
      <QueryView query={sessions}>
        {(items) => (
          <ul className="divide-y">
            {items.map((session) => (
              <li key={session.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{describeDevice(session.userAgent) ?? t('account.unknownDevice')}</p>
                  <p className="text-sm text-muted-foreground">{t('account.lastActive', { date: formatDate(session.lastActiveAt) })}</p>
                </div>
                {session.current ? (
                  <Badge tone="success">{t('account.thisDevice')}</Badge>
                ) : (
                  <Button variant="outline" size="sm" disabled={revoke.isPending} onClick={() => revoke.mutate(session.id)}>{t('account.signOutDevice')}</Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      <ErrorAlert error={revoke.error} />
    </Card>
  );
}

/** A rough "Chrome, Android" is enough for people to recognise their own device. */
function describeDevice(userAgent: string | null): string | null {
  if (!userAgent) return null;
  const browser = /Edg|OPR|SamsungBrowser|Firefox|Chrome|Safari/.exec(userAgent)?.[0];
  const system = /Android|iPhone|iPad|Windows|Mac OS|Linux/.exec(userAgent)?.[0];
  const names: Record<string, string> = { Edg: 'Edge', OPR: 'Opera', SamsungBrowser: 'Samsung Internet', 'Mac OS': 'macOS' };
  // Edge, Opera and Samsung also contain "Chrome" earlier in the string.
  const specific = /Edg|OPR|SamsungBrowser/.exec(userAgent)?.[0] ?? browser;
  return [specific, system].flatMap((name) => (name ? [names[name] ?? name] : [])).join(', ') || null;
}
