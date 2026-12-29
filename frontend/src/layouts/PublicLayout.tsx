import { Menu, X } from 'lucide-react';
import { Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet } from 'react-router';
import { ErrorAlert, Loading } from '@/components/feedback';
import { useAuth } from '@/contexts/AuthContext';
import { changeLanguage } from '@/i18n';
import { cn } from '@/utils/cn';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn('flex min-h-11 items-center rounded-md px-3 font-medium hover:bg-white/10', isActive && 'bg-white/15');

export function PublicLayout() {
  const { t, i18n } = useTranslation();
  const { user, logout, can } = useAuth();
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<unknown>(null);
  const isAdmin = can('organization:read_all');

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded focus:bg-card focus:p-3">{t('common.skip')}</a>
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-4 py-2">
          <Link to="/" className="mr-auto flex min-h-11 items-center gap-2 text-lg font-bold">
            <img src="/icon.svg" alt="" width="32" height="32" className="rounded-md ring-1 ring-white/40" />
            {t('common.appName')}
          </Link>
          <button type="button" lang={i18n.language === 'ne' ? 'en' : 'ne'} className="min-h-11 rounded-md px-3 font-medium hover:bg-white/10 md:order-last" onClick={() => changeLanguage(i18n.language === 'ne' ? 'en' : 'ne')}>
            {t('common.switchLanguage')}
          </button>
          <button type="button" aria-expanded={open} aria-controls="site-nav" aria-label={t('common.menu')} className="grid size-11 place-items-center rounded-md hover:bg-white/10 md:hidden" onClick={() => setOpen(!open)}>
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
          <nav id="site-nav" aria-label={t('common.menu')} onClick={() => setOpen(false)} className={cn('w-full flex-col pb-2 md:flex md:w-auto md:flex-row md:pb-0', open ? 'flex' : 'hidden')}>
            <NavLink to="/about" className={linkClass}>{t('nav.about')}</NavLink>
            <NavLink to="/organizations" className={linkClass}>{t('nav.organizations')}</NavLink>
            {isAdmin && <NavLink to="/admin" className={linkClass}>{t('nav.admin')}</NavLink>}
            {user ? (
              <>
                <NavLink to="/account" className={linkClass}>{t('nav.account')}</NavLink>
                <button type="button" className={cn(linkClass({ isActive: false }), 'text-left')} onClick={() => { setLogoutError(null); logout().catch(setLogoutError); }}>{t('nav.logout')}</button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={linkClass}>{t('nav.login')}</NavLink>
                <NavLink to="/register" className={linkClass}>{t('nav.register')}</NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none">
        <ErrorAlert error={logoutError} />
        <Suspense fallback={<Loading />}><Outlet /></Suspense>
      </main>
      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 py-4 text-sm text-muted-foreground">
          <p className="mr-auto py-2">{t('home.notDispatch')}</p>
          <Link className="py-2 underline" to="/privacy">{t('nav.privacy')}</Link>
          <Link className="py-2 underline" to="/terms">{t('nav.terms')}</Link>
        </div>
      </footer>
    </div>
  );
}
