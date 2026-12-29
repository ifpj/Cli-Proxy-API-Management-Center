import { useTranslation } from 'react-i18next';
import { IconChevronLeft } from '@/components/ui/icons';
import { connectionCounts, isProviderOption } from '../resourceView';
import type { ProviderBrand, ProviderGroup } from '../types';
import { BrandLogo } from './BrandLogo';
import styles from './ProviderPicker.module.scss';

interface ProviderPickerProps {
  groups: ProviderGroup[];
  /** `page` lays the catalogue out wide for first-run onboarding. */
  variant?: 'sheet' | 'page';
  onPick: (brand: ProviderBrand) => void;
}

export function ProviderPicker({ groups, variant = 'sheet', onPick }: ProviderPickerProps) {
  const { t } = useTranslation();
  const options = groups.filter(isProviderOption);
  const official = options.filter((group) => group.id !== 'openaiCompatibility');
  const custom = options.filter((group) => group.id === 'openaiCompatibility');
  const name = (brand: ProviderBrand) => t(`providersPage.providerNames.${brand}`);
  const tile = (group: ProviderGroup) => {
    const brand = group.id;
    const count = connectionCounts(group).total;
    return (
      <li key={brand}>
        <button type="button" className={styles.tile} onClick={() => onPick(brand)}>
          <BrandLogo brand={brand} size={28} />
          <span className={styles.tileName}>{name(brand)}</span>
          {count > 0 && (
            <span className={styles.connected}>
              {t('providersPage.picker.connected', { count })}
            </span>
          )}
          <IconChevronLeft size={14} className={styles.tileChevron} aria-hidden="true" />
        </button>
      </li>
    );
  };

  return (
    <div className={`${styles.picker} ${variant === 'page' ? styles.pickerPage : ''}`}>
      {official.length > 0 ? (
        <section className={styles.section}>
          <h3 className={styles.heading}>{t('providersPage.picker.official')}</h3>
          <ul className={styles.tiles}>{official.map(tile)}</ul>
        </section>
      ) : null}

      {custom.length > 0 ? (
        <section className={styles.section}>
          <h3 className={styles.heading}>{t('providersPage.picker.custom')}</h3>
          <ul className={styles.tiles}>{custom.map(tile)}</ul>
        </section>
      ) : null}
    </div>
  );
}
