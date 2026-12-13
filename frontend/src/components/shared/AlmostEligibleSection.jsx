import React from 'react';
import { useTranslation } from 'react-i18next';
import { genderLabel } from '../../constants/genders';

const money = (amount) => Number(amount).toLocaleString('en-IN');

const reasonText = (reason, t, language) => {
  switch (reason?.rule) {
    case 'income':
      return t('almostEligible.income', { cap: money(reason.cap) });
    case 'land':
      return t('almostEligible.land');
    case 'state':
      return t('almostEligible.state', { states: (reason.states || []).join(', ') });
    case 'age':
      if (reason.min != null && reason.max != null) {
        return t('almostEligible.ageRange', { min: reason.min, max: reason.max });
      }
      if (reason.min != null) return t('almostEligible.ageMin', { min: reason.min });
      if (reason.max != null) return t('almostEligible.ageMax', { max: reason.max });
      return '';
    case 'gender':
      return t('almostEligible.gender', {
        genders: (reason.genders || [])
          .map((value) => genderLabel(value, language))
          .join(', '),
      });
    case 'disability':
      return t('almostEligible.disability');
    default:
      return '';
  }
};

const AlmostEligibleSection = ({ schemes = [] }) => {
  const { t, i18n } = useTranslation();
  if (!schemes.length) return null;

  const items = schemes
    .map((scheme) => ({ ...scheme, reasonText: reasonText(scheme.reason, t, i18n.language) }))
    .filter((scheme) => scheme.name && scheme.reasonText);
  if (!items.length) return null;

  return (
    <section
      className="container max-w-3xl pt-3 no-print"
      aria-labelledby="almost-eligible-title"
    >
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4">
        <h2 id="almost-eligible-title" className="font-display text-base font-bold text-ink mb-1">
          {t('almostEligible.title')}
        </h2>
        <p className="text-xs leading-relaxed text-slate-600 mb-3">
          {t('almostEligible.note')}
        </p>
        <ul className="space-y-2">
          {items.map((scheme) => (
            <li
              key={scheme.scheme_id}
              className="rounded-lg border border-amber-100 bg-white px-3 py-2"
            >
              <h3 className="text-sm font-semibold text-ink mb-0.5">{scheme.name}</h3>
              <p className="text-xs text-slate-600 mb-0">{scheme.reasonText}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default AlmostEligibleSection;
