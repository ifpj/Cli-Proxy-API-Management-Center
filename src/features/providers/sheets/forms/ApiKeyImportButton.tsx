import { useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/ui/Modal';
import { IconEye, IconEyeOff, IconUpload } from '@/components/ui/icons';
import { useNotificationStore } from '@/stores';
import { planApiKeyImport } from '../../apiKeyImport';
import type { ApiKeyEntryInput } from '../../types';
import styles from './sharedForm.module.scss';

interface ApiKeyImportButtonProps {
  entries: ApiKeyEntryInput[];
  disabled: boolean;
  onImport: (next: ApiKeyEntryInput[]) => void;
}

export function ApiKeyImportButton({ entries, disabled, onImport }: ApiKeyImportButtonProps) {
  const { t } = useTranslation();
  const showNotification = useNotificationStore((state) => state.showNotification);
  const fieldId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const plan = useMemo(
    () => (text === null ? null : planApiKeyImport(entries, text)),
    [entries, text]
  );
  const canImport = !disabled && plan && plan.addedCount > 0;

  const close = () => {
    setText(null);
    setVisible(false);
  };

  const apply = () => {
    if (!plan || !canImport) return;
    onImport(plan.entries);
    close();
    showNotification(
      t('providersPage.form.bulkImport.added', {
        added: plan.addedCount,
        skipped: plan.existingCount + plan.duplicateCount,
      }),
      'success'
    );
  };

  return (
    <>
      <button
        type="button"
        className={styles.connectivityBtn}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => setText('')}
      >
        <IconUpload size={13} />
        <span>{t('providersPage.form.bulkImport.button')}</span>
      </button>
      <Modal
        open={text !== null}
        title={t('providersPage.form.bulkImport.title')}
        onClose={close}
        initialFocusRef={inputRef}
        footer={
          <>
            <button
              type="button"
              className={styles.footerBtn + ' ' + styles.footerBtnGhost}
              onClick={close}
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className={styles.footerBtn + ' ' + styles.footerBtnPrimary}
              disabled={!canImport}
              onClick={apply}
            >
              {t('providersPage.form.bulkImport.confirm')}
            </button>
          </>
        }
      >
        <div className={styles.field}>
          <div className={styles.entriesToolbar + ' ' + styles.entriesToolbarSplit}>
            <label htmlFor={fieldId} className={styles.label}>
              {t('providersPage.form.apiKeyEntriesSection')}
            </label>
            <button
              type="button"
              className={styles.connectivityBtnGhost}
              aria-controls={fieldId}
              onClick={() => setVisible((value) => !value)}
            >
              {visible ? <IconEyeOff size={14} /> : <IconEye size={14} />}
              {t(visible ? 'providersPage.form.hideApiKey' : 'providersPage.form.showApiKey')}
            </button>
          </div>
          <textarea
            ref={inputRef}
            id={fieldId}
            className={[styles.textarea, styles.importInput, !visible && styles.importMasked]
              .filter(Boolean)
              .join(' ')}
            rows={6}
            value={text ?? ''}
            onChange={(event) => setText(event.target.value)}
            disabled={disabled || text === null}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            data-1p-ignore="true"
            data-lpignore="true"
            data-bwignore="true"
            placeholder={t('providersPage.form.bulkImport.placeholder')}
            aria-describedby={fieldId + '-hint'}
          />
          <p id={fieldId + '-hint'} className={styles.sectionDesc}>
            {t('providersPage.form.bulkImport.hint')}
          </p>
          <p role="status" className={styles.importSummary}>
            {t('providersPage.form.bulkImport.summary', {
              added: plan?.addedCount ?? 0,
              existing: plan?.existingCount ?? 0,
              duplicates: plan?.duplicateCount ?? 0,
            })}
          </p>
        </div>
      </Modal>
    </>
  );
}
