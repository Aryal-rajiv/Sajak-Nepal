import { useTranslation } from 'react-i18next';

/** Always Nepal time, wherever the reader is, so everyone discusses the same moment. */
export function useFormatDate() {
  const { i18n } = useTranslation();
  const format = new Intl.DateTimeFormat(i18n.language === 'ne' ? 'ne-NP' : 'en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kathmandu',
  });
  return (value: string) => format.format(new Date(value));
}
