import { useTranslation } from 'react-i18next';
import { ApiError } from '@/services/api';

/** Turns any failure into a translated sentence, falling back to a generic one. */
export function useErrorText() {
  const { t } = useTranslation();
  return (error: unknown): string =>
    t([`errors.${error instanceof ApiError ? error.code : ''}`, 'errors.INTERNAL_ERROR']);
}
