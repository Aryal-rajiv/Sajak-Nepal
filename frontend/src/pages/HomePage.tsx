import { Phone } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';

const emergencyNumbers = [['home.police', '100'], ['home.fire', '101'], ['home.ambulance', '102']] as const;

export function HomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  useEffect(() => { document.title = t('common.appName'); }, [t]);
  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <h1 className="text-3xl leading-tight font-bold text-primary sm:text-4xl">{t('home.title')}</h1>
          <p className="mt-4 max-w-prose text-lg text-muted-foreground">{t('home.lead')}</p>
        </div>
        <section aria-labelledby="emergency" className="rounded-lg border-2 border-accent bg-card p-5">
          <h2 id="emergency" className="text-lg font-bold text-accent">{t('home.emergencyTitle')}</h2>
          <ul className="mt-3 divide-y">
            {emergencyNumbers.map(([label, number]) => (
              <li key={number}>
                <a href={`tel:${number}`} className="flex min-h-12 items-center gap-3 font-medium hover:underline">
                  <Phone aria-hidden className="size-5 text-accent" />
                  {t(label)}
                  <span className="ml-auto text-2xl font-bold tabular-nums">{number}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <Alert tone="warning">
        <h2 className="font-bold">{t('home.statusTitle')}</h2>
        <p className="mt-1 text-foreground">{t('home.statusBody')}</p>
      </Alert>
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="flex flex-col items-start gap-3">
          <h2 className="text-xl font-bold">{t('home.citizensTitle')}</h2>
          <p className="text-muted-foreground">{t('home.citizensBody')}</p>
          <Button asChild className="mt-auto">
            <Link to={user ? '/account' : '/register'}>{t(user ? 'nav.account' : 'nav.register')}</Link>
          </Button>
        </Card>
        <Card className="flex flex-col items-start gap-3">
          <h2 className="text-xl font-bold">{t('home.orgsTitle')}</h2>
          <p className="text-muted-foreground">{t('home.orgsBody')}</p>
          <div className="mt-auto flex flex-wrap gap-3">
            <Button asChild><Link to="/account/organization">{t('home.orgsAction')}</Link></Button>
            <Button asChild variant="outline"><Link to="/organizations">{t('home.seeVerified')}</Link></Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
