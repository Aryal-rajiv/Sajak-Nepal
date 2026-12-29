import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

const tones = {
  neutral: 'bg-muted text-muted-foreground',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-destructive/10 text-destructive',
};
export type BadgeTone = keyof typeof tones;

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={cn('inline-block rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap', tones[tone])}>{children}</span>;
}
