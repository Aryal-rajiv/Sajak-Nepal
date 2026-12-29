import { useTranslation } from 'react-i18next';
import { Page } from '@/components/Page';

export default function AboutPage() {
  const { t } = useTranslation();
  return (
    <Page title={t('about.title')}>
      <div className="max-w-prose space-y-4 text-lg">
        <p>{t('about.p1')}</p>
        <p>{t('about.p2')}</p>
        <p>{t('about.p3')}</p>
        <h2 className="pt-2 text-xl font-bold">{t('about.principlesTitle')}</h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>{t('about.principles.verified')}</li>
          <li>{t('about.principles.privacy')}</li>
          <li>{t('about.principles.history')}</li>
        </ul>
      </div>
    </Page>
  );
}
