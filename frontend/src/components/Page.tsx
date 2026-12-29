import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/utils/cn';

export function Page({ title, lead, narrow, children }: { title: string; lead?: string; narrow?: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const appName = t('common.appName');
  useEffect(() => {
    document.title = `${title} - ${appName}`;
    window.scrollTo(0, 0);
  }, [title, appName]);
  return (
    <div className={cn(narrow && 'mx-auto max-w-lg')}>
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      {lead && <p className="mt-2 max-w-prose text-muted-foreground">{lead}</p>}
      <div className="mt-6 space-y-5">{children}</div>
    </div>
  );
}
