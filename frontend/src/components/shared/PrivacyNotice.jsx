import React from 'react';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';

const PrivacyNotice = () => {
  const { t } = useTranslation();

  return (
    <aside className="flex items-start gap-2.5 rounded-xl border border-line bg-surface p-4" role="note">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
      <div className="min-w-0">
        <p className="mb-2 text-sm leading-relaxed text-slate-700">{t('profile.note')}</p>
        <details>
          <summary className="tap-target cursor-pointer text-xs font-semibold text-slate-600 underline underline-offset-2 hover:text-ink">
            {t('profile.privacyDetails')}
          </summary>
          <p className="mb-0 mt-2 text-xs leading-relaxed text-slate-600">
            {t('profile.noteDetails')}
          </p>
        </details>
      </div>
    </aside>
  );
};

export default PrivacyNotice;
