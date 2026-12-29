import { ACCOUNT_STATUSES, ORGANIZATION_ROLES, ROLES, accountStatusSchema, assignRoleSchema, canManageRole } from '@sajag/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Page } from '@/components/Page';
import { SearchBox } from '@/components/SearchBox';
import { Table } from '@/components/Table';
import { ErrorAlert, Pagination, QueryView } from '@/components/feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextareaField } from '@/components/ui/field';
import { useAuth } from '@/contexts/AuthContext';
import { useApiPage } from '@/hooks/useApiQuery';
import { useFormatDate } from '@/hooks/useFormatDate';
import { useListFilters } from '@/hooks/useListFilters';
import { useZodForm } from '@/hooks/useZodForm';
import { api, queryString } from '@/services/api';
import type { AdminUser, PublicOrganization } from '@/types/api';

export default function AdminUsersPage() {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const formatDate = useFormatDate();
  const filters = useListFilters();
  const [editing, setEditing] = useState<{ user: AdminUser; dialog: 'role' | 'status' } | null>(null);
  const query = useApiPage<AdminUser>(
    '/users',
    queryString({ search: filters.get('search'), role: filters.get('role'), status: filters.get('status'), page: filters.page }),
  );

  return (
    <Page title={t('admin.usersTitle')}>
      <div className="grid gap-4 md:grid-cols-3">
        <SearchBox value={filters.get('search')} onSearch={(value) => filters.set('search', value)} />
        <SelectField label={t('fields.role')} value={filters.get('role')} onChange={(event) => filters.set('role', event.target.value)}>
          <option value="">{t('common.all')}</option>
          {ROLES.map((role) => <option key={role} value={role}>{t(`roles.${role}`)}</option>)}
        </SelectField>
        <SelectField label={t('fields.status')} value={filters.get('status')} onChange={(event) => filters.set('status', event.target.value)}>
          <option value="">{t('common.all')}</option>
          {ACCOUNT_STATUSES.map((status) => <option key={status} value={status}>{t(`admin.accountStatuses.${status}`)}</option>)}
        </SelectField>
      </div>
      <QueryView query={query}>
        {({ data, meta }) => (
          <div>
            <Table label={t('admin.usersTitle')} isEmpty={data.length === 0} headings={[t('fields.fullName'), t('fields.role'), t('admin.joined'), t('fields.status'), t('common.actions')]}>
              {data.map((user) => (
                <tr key={user.id}>
                  <td>
                    <p className="font-semibold">{user.fullName}</p>
                    <p className="text-sm">{user.email}</p>
                    <p className="text-sm text-muted-foreground">{user.phone}</p>
                  </td>
                  <td>{t(`roles.${user.role}`)}{user.organization && <p className="text-sm text-muted-foreground">{user.organization.name}</p>}</td>
                  <td className="min-w-32 text-sm">{formatDate(user.createdAt)}</td>
                  <td className="space-y-1">
                    <Badge tone={user.accountStatus === 'active' ? 'success' : 'danger'}>{t(`admin.accountStatuses.${user.accountStatus}`)}</Badge>
                    {!user.emailVerified && <p className="text-sm text-warning">{t('admin.emailUnverified')}</p>}
                  </td>
                  <td>
                    {me && me.id !== user.id && canManageRole(me.role, user.role) && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" className="whitespace-nowrap" onClick={() => setEditing({ user, dialog: 'role' })}>{t('admin.changeRole')}</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditing({ user, dialog: 'status' })}>{t(user.accountStatus === 'active' ? 'admin.suspendUser' : 'admin.reactivateUser')}</Button>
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
      {editing?.dialog === 'role' && <RoleDialog user={editing.user} onClose={() => setEditing(null)} />}
      {editing?.dialog === 'status' && <StatusDialog user={editing.user} onClose={() => setEditing(null)} />}
    </Page>
  );
}

function RoleDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState(user.organization?.name ?? '');
  const { register, watch, submit, submitError, formState: { errors, isSubmitting } } = useZodForm(assignRoleSchema, {
    role: user.role,
    organizationId: user.organization?.id,
  });
  const role = watch('role');
  const needsOrganization = ORGANIZATION_ROLES.includes(role);
  const organizations = useApiPage<PublicOrganization>(
    '/organizations',
    queryString({ status: 'verified', category: role === 'hospital_staff' ? 'hospital' : undefined, search, limit: 50 }),
  );

  return (
    <Dialog title={`${t('admin.changeRole')}: ${user.fullName}`} onClose={onClose}>
      {needsOrganization && <div className="mb-4"><SearchBox label={t('admin.findOrganization')} value={search} onSearch={setSearch} /></div>}
      <form noValidate className="space-y-4" onSubmit={submit(async (body) => {
        await api(`/users/${user.id}/role`, { method: 'PATCH', body });
        await queryClient.invalidateQueries({ queryKey: ['/users'] });
        onClose();
      })}>
        <SelectField label={t('fields.role')} error={errors.role?.message} {...register('role')}>
          {ROLES.filter((option) => me && canManageRole(me.role, option)).map((option) => <option key={option} value={option}>{t(`roles.${option}`)}</option>)}
        </SelectField>
        {needsOrganization && organizations.data && (
          <SelectField key={organizations.dataUpdatedAt} label={t('fields.organization')} error={errors.organizationId?.message} {...register('organizationId', { shouldUnregister: true })}>
            <option value="">{t('common.select')}</option>
            {organizations.data.data.map((organization) => <option key={organization.id} value={organization.id}>{organization.name} ({organization.district})</option>)}
          </SelectField>
        )}
        <ErrorAlert error={submitError ?? organizations.error} />
        <DialogActions onClose={onClose} isSubmitting={isSubmitting} label={t('common.save')} />
      </form>
    </Dialog>
  );
}

function StatusDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const suspending = user.accountStatus === 'active';
  const label = t(suspending ? 'admin.suspendUser' : 'admin.reactivateUser');
  const { register, submit, submitError, formState: { errors, isSubmitting } } = useZodForm(accountStatusSchema, {
    status: suspending ? 'suspended' : 'active',
  });
  return (
    <Dialog title={`${label}: ${user.fullName}`} onClose={onClose}>
      <form noValidate className="space-y-4" onSubmit={submit(async (body) => {
        await api(`/users/${user.id}/status`, { method: 'PATCH', body });
        await queryClient.invalidateQueries({ queryKey: ['/users'] });
        onClose();
      })}>
        <TextareaField label={t('common.reason')} error={errors.reason?.message} {...register('reason')} />
        <ErrorAlert error={submitError} />
        <DialogActions onClose={onClose} isSubmitting={isSubmitting} label={label} destructive={suspending} />
      </form>
    </Dialog>
  );
}

function DialogActions({ onClose, isSubmitting, label, destructive }: { onClose: () => void; isSubmitting: boolean; label: string; destructive?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex justify-end gap-3">
      <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
      <Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={isSubmitting}>{label}</Button>
    </div>
  );
}
