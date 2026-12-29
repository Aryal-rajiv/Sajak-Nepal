import { PROVINCES, districtLabel } from '@sajag/shared';
import { useTranslation } from 'react-i18next';

/** All 77 districts grouped by province, for use inside a select. */
export function DistrictOptions({ placeholder }: { placeholder?: string }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <option value="">{placeholder ?? t('common.select')}</option>
      {PROVINCES.map((province) => (
        <optgroup key={province.name} label={i18n.language === 'ne' ? province.ne : province.name}>
          {province.districts.map(([name]) => (
            <option key={name} value={name}>
              {districtLabel(name, i18n.language)}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}
