import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

const tones = {
  info: 'border-ring/40 bg-ring/5',
  success: 'border-success/40 bg-success/5 text-success',
  warning: 'border-warning/40 bg-warning/5 text-warning',
  error: 'border-destructive/40 bg-destructive/5 text-destructive',
};

export function Alert({ tone = 'info', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('rounded-md border px-4 py-3', tones[tone])}>
      {children}
    </div>
  );
}
