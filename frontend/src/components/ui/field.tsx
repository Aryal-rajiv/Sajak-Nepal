import { type ComponentProps, type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/utils/cn';

const controlClass =
  'block min-h-11 w-full rounded-md border border-input bg-card px-3 py-2 text-base aria-invalid:border-destructive';

interface FieldProps {
  label: string;
  hint?: string;
  /** A "validation.*" translation key. */
  error?: string;
}

export function FieldError({ id, error }: { id?: string; error?: string }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <p id={id} className="mt-1 text-sm font-medium text-destructive">
      {t(error)}
    </p>
  );
}

function FieldShell({
  label,
  hint,
  error,
  children,
}: FieldProps & { children: (props: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy || undefined })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

export function InputField({ label, hint, error, className, ...props }: FieldProps & ComponentProps<'input'>) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {(aria) => <input className={cn(controlClass, className)} {...props} {...aria} />}
    </FieldShell>
  );
}

export function TextareaField({ label, hint, error, className, ...props }: FieldProps & ComponentProps<'textarea'>) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {(aria) => <textarea rows={3} className={cn(controlClass, className)} {...props} {...aria} />}
    </FieldShell>
  );
}

/** A native select: fast and familiar on low-end phones. */
export function SelectField({ label, hint, error, className, ...props }: FieldProps & ComponentProps<'select'>) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {(aria) => <select className={cn(controlClass, className)} {...props} {...aria} />}
    </FieldShell>
  );
}
