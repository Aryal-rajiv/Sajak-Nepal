import { useTranslation } from 'react-i18next';
import { Page } from '@/components/Page';
import { Alert } from '@/components/ui/alert';

const sections = {
  privacy: ['collect', 'use', 'share', 'rights'],
  terms: ['emergency', 'accurate', 'respect', 'account'],
} as const;

export default function LegalPage({ document }: { document: keyof typeof sections }) {
  const { t } = useTranslation();
  return (
    <Page title={t(`legal.${document}Title`)}>
      <Alert tone="warning">{t('legal.draft')}</Alert>
      <ul className="max-w-prose list-disc space-y-3 pl-6">
        {sections[document].map((key) => <li key={key}>{t(`legal.${document}.${key}`)}</li>)}
      </ul>
    </Page>
  );
}
