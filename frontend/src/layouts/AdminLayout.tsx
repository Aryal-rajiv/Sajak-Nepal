import { Building2, ScrollText, Users } from 'lucide-react';
import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';
import { Loading } from '@/components/feedback';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/utils/cn';

const items = [
  { to: '/admin/organizations', label: 'nav.organizations', icon: Building2, permission: 'organization:read_all' },
  { to: '/admin/users', label: 'nav.users', icon: Users, permission: 'user:read' },
  { to: '/admin/audit', label: 'nav.audit', icon: ScrollText, permission: 'audit:read' },
] as const;

export function AdminLayout() {
  const { t } = useTranslation();
  const { can } = useAuth();
  return (
    <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label={t('nav.admin')} className="flex gap-1 overflow-x-auto lg:flex-col">
        {items.filter((item) => can(item.permission)).map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => cn('flex min-h-11 items-center gap-2 rounded-md px-3 font-medium whitespace-nowrap hover:bg-muted', isActive && 'bg-primary text-primary-foreground hover:bg-primary')}>
            <Icon aria-hidden className="size-5" />
            {t(label)}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0"><Suspense fallback={<Loading />}><Outlet /></Suspense></div>
    </div>
  );
}
